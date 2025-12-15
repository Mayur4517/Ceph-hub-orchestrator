#!/bin/bash
#
# create-from-spec.sh
#
# Creates a full cluster from a spec file.
# Now reads $HUB_DASHBOARD_USER and $HUB_DASHBOARD_PASS
# from the environment.

set -e
set -o pipefail

# --- Constants ---
readonly ADMIN_USER="root"
readonly HUB_INVENTORY_FILE="/root/.ceph-hub-inventory"
readonly HUB_SSH_KEY_PATH="/root/.ssh/id_rsa" 
readonly SETUP_HOST_SCRIPT="/usr/local/bin/setup-ceph-host.sh" 

# --- Helper Functions ---
log_step() {
    echo "--- [$1] $2 ---"
}

log_info() {
    echo "$1"
}

log_error() {
    echo "Error: $1" >&2
    exit 1
}

# --- Cleanup Function ---
cleanup() {
    if [ -n "$TEMP_KEY_PATH" ]; then
        log_info "Cleaning up local temp keys..."
        rm -f "${TEMP_KEY_PATH}" "${TEMP_KEY_PATH}.pub"
    fi
}
trap cleanup EXIT

# --- Main Function ---
main() {
    local cluster_name=$1
    local spec_file_path=$2 # Path on the HUB node

    if [ -z "$cluster_name" ] || [ -z "$spec_file_path" ]; then
      log_error "Usage: $0 <cluster-name> <path-to-spec-file> [extra-bootstrap-args...]"
    fi

    if [ ! -f "$spec_file_path" ]; then
        log_error "Spec file not found at $spec_file_path on the hub node."
    fi

    shift 2 # Remove $1 and $2
    local extra_args="$@" # All remaining user-provided args

    # --- [1/7] Parse Hosts ---
    log_step "1/7" "Parsing host list from $spec_file_path"
    local hosts=()
    local addrs=()
    
    # Parse hosts from YAML - handle format: "- hostname: node-1" and "addr: 10.51.x.x"
    while IFS= read -r line; do
        # Extract hostname from "hostname: value" format
        if [[ "$line" =~ hostname:[[:space:]]*([a-zA-Z0-9][a-zA-Z0-9._-]*) ]]; then
            hosts+=("${BASH_REMATCH[1]}")
        fi
    done < "$spec_file_path"
    
    # Remove duplicates
    hosts=($(printf '%s\n' "${hosts[@]}" | sort -u))

    if [ ${#hosts[@]} -eq 0 ]; then
        log_error "Could not parse any hosts from the spec file."
    fi
    log_info "Found ${#hosts[@]} hosts: ${hosts[*]}"
    
    # Get corresponding IP addresses for each host
    while IFS= read -r line; do
        if [[ "$line" =~ addr:[[:space:]]*([0-9.]+) ]]; then
            addrs+=("${BASH_REMATCH[1]}")
        fi
    done < "$spec_file_path"
    
    # Remove duplicates from addrs
    addrs=($(printf '%s\n' "${addrs[@]}" | sort -u))
    
    # Use first host and addr as bootstrap node
    local bootstrap_node_name=${hosts[0]}
    local bootstrap_node_addr=${addrs[0]}

    # --- [1.5/7] Ensure all hosts are setup ---
    log_step "1.5/7" "Checking if hosts are setup..."
    for addr in "${addrs[@]}"; do
        if ssh -o BatchMode=yes -o ConnectTimeout=5 -i "$HUB_SSH_KEY_PATH" "$ADMIN_USER@$addr" "echo connected" &>/dev/null; then
            log_info "Host $addr is already setup (SSH accessible)."
        else
            log_info "Host $addr is NOT setup. Running setup script..."
            "$SETUP_HOST_SCRIPT" "$addr"
        fi
    done

    # --- [2/7] Generate Cluster SSH Key ---
    log_step "2/7" "Generating new SSH keypair for $cluster_name (on hub)"
    # Export for cleanup trap
    export TEMP_KEY_PATH="/tmp/${cluster_name}_key"
    ssh-keygen -t rsa -b 4096 -f "$TEMP_KEY_PATH" -N ""
    local pub_key_content
    pub_key_content=$(cat "${TEMP_KEY_PATH}.pub")

    # --- [3/7] Distribute Key ---
    log_step "3/7" "Distributing cluster public key to all hosts"
    for addr in "${addrs[@]}"; do
        log_info "Adding key to $addr..."
        ssh -i "$HUB_SSH_KEY_PATH" "$ADMIN_USER@$addr" "echo \"$pub_key_content\" >> /root/.ssh/authorized_keys"
    done
    log_info "All cluster keys distributed."

    # --- [4.a/7] Build Bootstrap Extra Args ---
    local bootstrap_extra_args=""
    if [ -n "$HUB_DASHBOARD_USER" ]; then
        log_info "Setting initial dashboard user."
        bootstrap_extra_args="$bootstrap_extra_args --initial-dashboard-user \"$HUB_DASHBOARD_USER\""
    fi
    if [ -n "$HUB_DASHBOARD_PASS" ]; then
        log_info "Setting initial dashboard password."
        bootstrap_extra_args="$bootstrap_extra_args --initial-dashboard-password \"$HUB_DASHBOARD_PASS\""
    fi

    # --- [4.b/7] Copy Files to Bootstrap Node ---
    log_step "4/7" "Copying required files to $bootstrap_node_name ($bootstrap_node_addr)"
    scp -i "$HUB_SSH_KEY_PATH" "$spec_file_path" "$ADMIN_USER@$bootstrap_node_addr:/tmp/spec.yml"
    scp -i "$HUB_SSH_KEY_PATH" "$key_path" "$ADMIN_USER@$bootstrap_node_addr:/tmp/cluster.key"
    scp -i "$HUB_SSH_KEY_PATH" "${key_path}.pub" "$ADMIN_USER@$bootstrap_node_addr:/tmp/cluster.pub"
    log_info "Files copied."

    # --- [5/7] Bootstrap Cluster ---
    log_step "5/7" "Bootstrapping cluster on $bootstrap_node_name ($bootstrap_node_addr)"
    local bootstrap_ip="$bootstrap_node_addr"

    # This command is run remotely. We build it as a string first.
    local remote_cmd="
        set -e; \
        chmod 600 /tmp/cluster.key; \
        cephadm bootstrap --apply-spec /tmp/spec.yml \
                          --mon-ip $bootstrap_ip \
                          --ssh-private-key /tmp/cluster.key \
                          --ssh-public-key /tmp/cluster.pub \
                          --allow-fqdn-hostname \
                          --allow-overwrite \
                          $bootstrap_extra_args \
                          $extra_args; \
        BOOTSTRAP_RESULT=\$?; \
        echo 'Cleaning up remote keys...'; \
        rm -f /tmp/cluster.key /tmp/cluster.pub /tmp/spec.yml; \
        exit \$BOOTSTRAP_RESULT
    "
    ssh -i "$HUB_SSH_KEY_PATH" "$ADMIN_USER@$bootstrap_node_addr" "$remote_cmd"
    
    # --- [5.5/7] Disable password change on first login & Enable user ---
    log_info "Disabling 'change password on first login' requirement..."
    if ssh -i "$HUB_SSH_KEY_PATH" "$ADMIN_USER@$bootstrap_node_addr" "cephadm shell -- ceph dashboard set-pwd-policy-enabled false" 2>&1; then
        log_info "✓ Password policy disabled successfully"
    else
        log_info "⚠ Warning: Could not disable password policy. You may need to change password on first login."
    fi
    
    log_info "Ensuring dashboard user is enabled..."
    if ssh -i "$HUB_SSH_KEY_PATH" "$ADMIN_USER@$bootstrap_node_addr" "cephadm shell -- ceph dashboard ac-user-enable admin" 2>&1; then
        log_info "✓ Dashboard user enabled successfully"
    else
        log_info "⚠ Warning: Could not enable dashboard user"
    fi

    # --- [6/7] Update Hub Inventory ---
    log_step "6/7" "Updating Hub inventory with all host addresses"
    local all_addrs_csv
    all_addrs_csv=$(IFS=,; echo "${addrs[*]}")
    echo "${cluster_name}=${all_addrs_csv}" >> "$HUB_INVENTORY_FILE"

    echo "✅ Success! Cluster '$cluster_name' created from spec file."
    
    exit 0
}

# --- Run the main function ---
main "$@"
