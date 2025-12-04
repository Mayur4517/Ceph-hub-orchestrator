#!/bin/bash
#
# overview-ceph-cluster.sh
#
# Gathers a full monitoring report from a specified cluster using the Ceph REST API.
# Outputs a single, combined JSON object.
#

# --- Exit on error ---
set -e
set -o pipefail

# --- Constants ---
readonly HUB_INVENTORY_FILE="/root/.ceph-hub-inventory"
readonly CREDENTIALS_FILE="/root/.ceph-hub-credentials"
readonly API_COMMON="/usr/local/bin/ceph-api-common.sh"

# --- Helper Function ---
log_error_json() {
    echo "{\"error\": \"$1\"}"
    exit 0
}

# --- Main Function ---
main() {
    local cluster_name=$1

    if [ -z "$cluster_name" ]; then
        log_error_json "No cluster name provided. Usage: $0 <cluster-name>"
    fi
    if ! command -v jq &> /dev/null; then
        log_error_json "jq is not installed on hub node."
    fi

    # --- [1] Find Manager IP ---
    local mgr_ip_list
    mgr_ip_list=$(grep "^${cluster_name}=" "$HUB_INVENTORY_FILE" | cut -d'=' -f2)
    if [ -z "$mgr_ip_list" ]; then
        log_error_json "Cluster '$cluster_name' not found in inventory."
    fi
    
    # Use the first IP for SSH access
    local ssh_ip
    ssh_ip=$(echo "$mgr_ip_list" | cut -d',' -f1)

    # --- [1.5] Discover Dashboard IP ---
    # The dashboard might be floating or on a different node than the inventory IP.
    # We query the cluster to find the actual dashboard URL.
    local dashboard_url
    local mgr_ip
    
    # We use the SSH key path from environment or default
    local ssh_key="${SSH_KEY_PATH:-/root/.ssh/id_rsa}"
    local ssh_user="${ADMIN_USER:-root}"
    
    # Fetch 'ceph mgr services' output
    local services_json
    services_json=$(ssh -n -i "$ssh_key" -o BatchMode=yes -o ConnectTimeout=5 "$ssh_user@$ssh_ip" "cephadm shell -- ceph mgr services" 2>/dev/null)
    
    if [ -n "$services_json" ]; then
        # Extract dashboard URL (e.g., "https://10.51.241.174:8443/")
        dashboard_url=$(echo "$services_json" | jq -r .dashboard)
    fi

    if [ -n "$dashboard_url" ] && [ "$dashboard_url" != "null" ]; then
        # Extract IP from URL (remove https:// and :port/)
        mgr_ip=$(echo "$dashboard_url" | sed -e 's|^[^/]*//||' -e 's|:.*$||' -e 's|/.*$||')
    else
        mgr_ip="$ssh_ip"
    fi

    # --- [2] Get Credentials ---
    local cred_line
    cred_line=$(grep "^${cluster_name}:" "$CREDENTIALS_FILE" 2>/dev/null || true)
    
    local username="admin"
    local password=""
    
    if [ -n "$cred_line" ]; then
        username=$(echo "$cred_line" | cut -d':' -f2)
        password=$(echo "$cred_line" | cut -d':' -f3)
    else
        # Fallback or error? For now, let's try to use environment variables if set, or fail.
        if [ -n "$HUB_DASHBOARD_USER" ] && [ -n "$HUB_DASHBOARD_PASS" ]; then
            username="$HUB_DASHBOARD_USER"
            password="$HUB_DASHBOARD_PASS"
        else
             # Try default admin/admin if nothing else (risky but maybe useful for dev)
             # But better to return error to prompt user to set credentials
             log_error_json "No credentials found for '$cluster_name'. Use 'ceph-hub set-credential' to configure."
        fi
    fi

    # --- [3] Authenticate ---
    source "$API_COMMON"
    local token
    token=$(get_auth_token "$cluster_name" "$mgr_ip" "$username" "$password")
    
    if [ $? -ne 0 ]; then
        log_error_json "Authentication failed for '$cluster_name'. Check credentials or connectivity."
    fi

    # --- [4] Fetch Data (Parallel) ---
    # We use background jobs to fetch data in parallel
    
    local summary_json
    local pools_json
    local osd_json
    local hosts_json
    local services_json
    local images_json
    local health_json
    local fs_json
    local rgw_json

    # Define temporary files for output
    local tmp_dir=$(mktemp -d)
    trap "rm -rf $tmp_dir" EXIT

    # SSH options for faster connection
    local ssh_opts="-n -i $ssh_key -o BatchMode=yes -o ConnectTimeout=3 -o StrictHostKeyChecking=no -o ControlMaster=auto -o ControlPath=/tmp/ssh-%r@%h:%p -o ControlPersist=60s"

    api_request "$cluster_name" "$mgr_ip" "/api/summary" "$token" > "$tmp_dir/summary.json" &
    api_request "$cluster_name" "$mgr_ip" "/api/pool" "$token" > "$tmp_dir/pools.json" &
    api_request "$cluster_name" "$mgr_ip" "/api/osd" "$token" > "$tmp_dir/osd.json" &
    api_request "$cluster_name" "$mgr_ip" "/api/host" "$token" > "$tmp_dir/hosts.json" &
    api_request "$cluster_name" "$mgr_ip" "/api/service" "$token" > "$tmp_dir/services.json" &
    api_request "$cluster_name" "$mgr_ip" "/api/block/image" "$token" > "$tmp_dir/images.json" &
    api_request "$cluster_name" "$mgr_ip" "/api/health/full" "$token" > "$tmp_dir/health.json" &
    api_request "$cluster_name" "$mgr_ip" "/api/fs" "$token" > "$tmp_dir/fs.json" &
    api_request "$cluster_name" "$mgr_ip" "/api/rgw/daemon" "$token" > "$tmp_dir/rgw.json" &
    
    # Fetch device inventory via SSH with connection multiplexing for speed
    ssh $ssh_opts "$ssh_user@$ssh_ip" \
        "cephadm shell --timeout 5 -- ceph orch device ls --format json 2>/dev/null || echo 'null'" > "$tmp_dir/devices.json" &

    wait

    # Helper function to sanitize API responses
    # Converts error objects (401/403/404) to safe empty structures
    sanitize_api_response() {
        local data="$1"
        local expected_type="$2"  # "array" or "object"
        
        # Check if response is an error (has "status" and "detail" fields)
        if echo "$data" | jq -e '.status and .detail' >/dev/null 2>&1; then
            # Return safe empty structure based on expected type
            if [ "$expected_type" = "array" ]; then
                echo "[]"
            else
                echo "null"
            fi
        else
            # Return original data if not an error
            echo "$data"
        fi
    }

    # Read results and handle empty/failed responses + sanitize auth errors
    summary_json=$(cat "$tmp_dir/summary.json" 2>/dev/null || echo "null")
    [ -z "$summary_json" ] && summary_json="null"
    summary_json=$(sanitize_api_response "$summary_json" "object")
    
    pools_json=$(cat "$tmp_dir/pools.json" 2>/dev/null || echo "[]")
    [ -z "$pools_json" ] && pools_json="[]"
    pools_json=$(sanitize_api_response "$pools_json" "array")
    
    osd_json=$(cat "$tmp_dir/osd.json" 2>/dev/null || echo "[]")
    [ -z "$osd_json" ] && osd_json="[]"
    osd_json=$(sanitize_api_response "$osd_json" "array")
    
    hosts_json=$(cat "$tmp_dir/hosts.json" 2>/dev/null || echo "[]")
    [ -z "$hosts_json" ] && hosts_json="[]"
    hosts_json=$(sanitize_api_response "$hosts_json" "array")
    
    services_json=$(cat "$tmp_dir/services.json" 2>/dev/null || echo "[]")
    [ -z "$services_json" ] && services_json="[]"
    services_json=$(sanitize_api_response "$services_json" "array")
    
    images_json=$(cat "$tmp_dir/images.json" 2>/dev/null || echo "[]")
    [ -z "$images_json" ] && images_json="[]"
    images_json=$(sanitize_api_response "$images_json" "array")
    
    health_json=$(cat "$tmp_dir/health.json" 2>/dev/null || echo "{}")
    [ -z "$health_json" ] && health_json="{}"
    health_json=$(sanitize_api_response "$health_json" "object")
    
    fs_json=$(cat "$tmp_dir/fs.json" 2>/dev/null || echo "[]")
    [ -z "$fs_json" ] && fs_json="[]"
    fs_json=$(sanitize_api_response "$fs_json" "array")
    
    rgw_json=$(cat "$tmp_dir/rgw.json" 2>/dev/null || echo "[]")
    [ -z "$rgw_json" ] && rgw_json="[]"
    rgw_json=$(sanitize_api_response "$rgw_json" "array")
    
    devices_json=$(cat "$tmp_dir/devices.json" 2>/dev/null || echo "null")
    [ -z "$devices_json" ] && devices_json="null"

    # --- [5] Construct JSON ---
    # Use slurpfile to avoid "Argument list too long" errors with large JSON
    jq -n \
       --arg name "$cluster_name" \
       --slurpfile summary "$tmp_dir/summary.json" \
       --slurpfile pools "$tmp_dir/pools.json" \
       --slurpfile osds "$tmp_dir/osd.json" \
       --slurpfile hosts "$tmp_dir/hosts.json" \
       --slurpfile services "$tmp_dir/services.json" \
       --slurpfile images "$tmp_dir/images.json" \
       --slurpfile health "$tmp_dir/health.json" \
       --slurpfile fs "$tmp_dir/fs.json" \
       --slurpfile rgw "$tmp_dir/rgw.json" \
       --slurpfile devices "$tmp_dir/devices.json" \
       '{
         "cluster_name": $name,
         "summary": $summary[0],
         "pools": $pools[0],
         "osds": $osds[0],
         "hosts": $hosts[0],
         "services": $services[0],
         "images": $images[0],
         "health": $health[0],
         "fs": $fs[0],
         "rgw": $rgw[0],
         "devices": $devices[0]
       }'
}

# --- Run the main function ---
main "$@"