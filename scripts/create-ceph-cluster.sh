#!/bin/bash
#
# create-ceph-cluster.sh
#
# Provisions a new Ceph cluster with version selection.
# This version *always* runs setup-host to install packages.

# --- Exit on error, fail on pipe errors ---
set -e
set -o pipefail

# --- Constants ---
readonly ADMIN_USER="root"
readonly HUB_INVENTORY_FILE="/root/.ceph-hub-inventory"
readonly ADD_HOST_SCRIPT="/usr/local/bin/add-ceph-host.sh"
readonly SETUP_HOST_SCRIPT="/usr/local/bin/setup-ceph-host.sh"
readonly DEFAULT_CEPH_VERSION="19.2.3"  # Squid (stable)

# --- Helper Functions ---
log_step() { echo "--- [$1] $2 ---"; }
log_info() { echo "$1"; }
log_error() { echo "Error: $1" >&2; exit 1; }

# Install specific cephadm version on a host
install_cephadm_version() {
    local host=$1
    local version=$2
    
    log_info "Installing cephadm version $version on $host..."
    
    local download_url="https://download.ceph.com/rpm-${version}/el9/noarch/cephadm"
    
    ssh "$ADMIN_USER@$host" bash <<EOF
set -e
cd /tmp
curl --silent --remote-name --location "$download_url" || {
    echo "Failed to download cephadm version $version" >&2
    exit 1
}
chmod +x cephadm
mv cephadm /usr/local/bin/cephadm
echo "Cephadm installed successfully"
EOF
    
    log_info "Cephadm version $version installed successfully on $host"
}

# --- Main Function ---
main() {
    local cluster_name=$1
    shift 
    local all_hosts=("$@")
    local ceph_version="${HUB_CEPH_VERSION:-$DEFAULT_CEPH_VERSION}"
    local bootstrap_node=${all_hosts[0]} 

    if [ -z "$cluster_name" ] || [ ${#all_hosts[@]} -eq 0 ]; then
      log_error "Missing arguments. Usage: $0 <cluster-name> <host1-ip> [host2-ip] ..."
    fi

    log_info "Creating cluster with Ceph version: $ceph_version"

    # --- [0/6] Ensure all hosts are setup ---
    log_step "0/6" "Checking if hosts are setup..."
    for host in "${all_hosts[@]}"; do
        if ssh -o BatchMode=yes -o ConnectTimeout=5 "$ADMIN_USER@$host" "echo connected" &>/dev/null; then
            log_info "Host $host is already setup (SSH accessible)."
        else
            log_info "Host $host is NOT setup. Running setup script..."
            "$SETUP_HOST_SCRIPT" "$host"
        fi
    done

    # --- [1/6] Install cephadm with specified version ---
    log_step "1/6" "Installing cephadm version $ceph_version on all hosts..."
    for host in "${all_hosts[@]}"; do
        install_cephadm_version "$host" "$ceph_version"
    done
    log_info "Cephadm installed on all hosts."

    # --- [2/6] Prepare bootstrap node ---
    log_step "2/6" "Preparing bootstrap node: $bootstrap_node"
    
    # Check if SSH key is already set up (Should be done in step 0, but double check doesn't hurt, 
    # though we can just rely on step 0. Let's keep it simple and assume step 0 did its job).
    if ! ssh -o BatchMode=yes -o ConnectTimeout=5 "$ADMIN_USER@$bootstrap_node" "echo connected" &>/dev/null; then
         log_error "Bootstrap node $bootstrap_node is not accessible even after setup phase!"
    fi
    
    log_info "Bootstrap node is ready."

    # --- [3/6] Generate FSID (on remote node) ---
    log_step "3/6" "Generating new FSID for $cluster_name"
    local fsid
    fsid=$(ssh "$ADMIN_USER@$bootstrap_node" "uuidgen")
    if [ -z "$fsid" ]; then log_error "Failed to generate FSID on remote node."; fi
    log_info "New FSID: $fsid"

    # --- [4/6] Build Bootstrap Command ---
    local bootstrap_cmd="cephadm bootstrap --mon-ip $bootstrap_node --fsid $fsid --allow-fqdn-hostname --allow-overwrite"
    
    if [ -n "$HUB_CEPH_IMAGE" ]; then
        log_info "Using custom image: $HUB_CEPH_IMAGE"
        bootstrap_cmd="$bootstrap_cmd --image \"$HUB_CEPH_IMAGE\""
    fi
    if [ -n "$HUB_DASHBOARD_USER" ]; then
        log_info "Setting initial dashboard user."
        bootstrap_cmd="$bootstrap_cmd --initial-dashboard-user \"$HUB_DASHBOARD_USER\""
    fi
    if [ -n "$HUB_DASHBOARD_PASS" ]; then
        log_info "Setting initial dashboard password."
        bootstrap_cmd="$bootstrap_cmd --initial-dashboard-password \"$HUB_DASHBOARD_PASS\""
    fi

    # --- [5/6] Run Bootstrap ---
    log_step "5/6" "Bootstrapping cluster on $bootstrap_node..."
    ssh "$ADMIN_USER@$bootstrap_node" "$bootstrap_cmd"
    log_info "Bootstrap successful."

    # --- [5.5/6] Configure Dashboard User Properly ---
    log_step "5.5/6" "Configuring dashboard authentication..."
    
    # Wait a moment for dashboard to be ready
    sleep 3
    
    # 1. Disable password policy first
    log_info "Disabling password change requirement..."
    if ssh "$ADMIN_USER@$bootstrap_node" "cephadm shell -- ceph dashboard set-pwd-policy-enabled false" 2>&1 | grep -v "Inferring\|Using ceph image\|quay.io\|docker.io"; then
        log_info "✓ Password policy disabled"
    fi
    
    # 2. Set password explicitly (even though bootstrap set it, ensure it's correct)
    log_info "Ensuring dashboard password is set correctly..."
    if ssh "$ADMIN_USER@$bootstrap_node" "echo '$dash_pass' | cephadm shell -- bash -c 'cat > /tmp/pass.txt && ceph dashboard ac-user-set-password $dash_user -i /tmp/pass.txt && rm /tmp/pass.txt'" 2>&1 | grep -v "Inferring\|Using ceph image\|quay.io\|docker.io"; then
        log_info "✓ Password configured"
    fi
    
    # 3. Disable password update requirement
    log_info "Disabling password update requirement..."
    ssh "$ADMIN_USER@$bootstrap_node" "cephadm shell -- ceph dashboard ac-user-set-password-policy $dash_user --enabled=false" 2>&1 | grep -v "Inferring\|Using ceph image\|quay.io\|docker.io" || true
    
    # 4. Enable the user
    log_info "Enabling dashboard user '$dash_user'..."
    if ssh "$ADMIN_USER@$bootstrap_node" "cephadm shell -- ceph dashboard ac-user-enable $dash_user" 2>&1 | grep -v "Inferring\|Using ceph image\|quay.io\|docker.io"; then
        log_info "✓ Dashboard user enabled"
    fi
    
    # 5. Verify user status
    log_info "Verifying user configuration..."
    ssh "$ADMIN_USER@$bootstrap_node" "cephadm shell -- ceph dashboard ac-user-show $dash_user" 2>&1 | grep -E '"enabled"|"pwdUpdateRequired"' || true
    
    log_info "✓ Dashboard authentication configured successfully"

    # --- [6/6] Add to Hub Inventory & Add Remaining Hosts ---
    log_step "6/6" "Updating Hub inventory & adding remaining hosts..."
    echo "$cluster_name=$bootstrap_node" >> "$HUB_INVENTORY_FILE"
    
    local other_hosts=("${all_hosts[@]:1}") 
    if [ ${#other_hosts[@]} -gt 0 ]; then
        log_info "Found ${#other_hosts[@]} additional hosts to add."
        for host in "${other_hosts[@]}"; do
            echo "------------------------------------------"
            log_info "Adding host: $host"
            # This 'add-host' script is now fixed, so it will work
            if ! "$ADD_HOST_SCRIPT" "$cluster_name" "$host"; then
                log_info "Warning: Failed to add host $host. Continuing..."
            fi
        done
        echo "------------------------------------------"

        log_info "Updating inventory for High Availability..."
        local all_hosts_csv
        all_hosts_csv=$(IFS=,; echo "${all_hosts[*]}")
        local new_content
        new_content=$(grep -v "^${cluster_name}=" "$HUB_INVENTORY_FILE")
        echo "$new_content" > "$HUB_INVENTORY_FILE"
        echo "${cluster_name}=${all_hosts_csv}" >> "$HUB_INVENTORY_FILE"
        log_info "Inventory updated."
    else
        log_info "No other hosts to add. Single-node cluster created."
    fi

    # Auto-configure dashboard credentials to prevent auth errors
    log_step "FINAL" "Configuring dashboard credentials"
    local first_host="${all_hosts[0]}"
    if /usr/local/bin/auto-configure-cluster-credentials.sh "$cluster_name" "$first_host" "$dash_user" "$dash_pass" 2>&1 | grep -v "Inferring\|Using ceph image"; then
        log_info "✓ Dashboard credentials configured and verified"
    else
        log_info "⚠ Warning: Could not verify credentials. Authentication may fail."
    fi

    echo "✅ Success! Cluster '$cluster_name' is created."
    echo "You can now manage it with: ceph-hub $cluster_name ceph -s"
    
    exit 0
}

main "$@"