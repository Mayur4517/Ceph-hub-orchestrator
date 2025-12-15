#!/bin/bash
#
# add-ceph-host.sh
#
# Adds a new host to an existing cluster.
# This version now *always* runs setup-host to ensure
# packages are installed on the new node.

# --- THIS IS A FIX ---
# 'set -e' ensures the script will stop immediately if any command fails.
set -e
set -o pipefail
# ---------------------

# --- Constants ---
readonly ADMIN_USER="root"
readonly HUB_INVENTORY_FILE="/root/.ceph-hub-inventory"
readonly SETUP_HOST_SCRIPT="/usr/local/bin/setup-ceph-host.sh"
readonly SSH_KEY_PATH="/root/.ssh/id_rsa"
readonly SSH_OPTS="-n -i $SSH_KEY_PATH -o BatchMode=yes -o StrictHostKeyChecking=no -o ConnectTimeout=5"

# --- Helper Functions ---
log_step() { echo "--- [$1] $2 ---"; }
log_info() { echo "$1"; }
log_error() { echo "Error: $1" >&2; exit 1; }

find_active_mgr() {
    # ... (This helper function is unchanged)
    local cluster_name=$1
    local mgr_ip_list
    mgr_ip_list=$(grep "^${cluster_name}=" "$HUB_INVENTORY_FILE" | cut -d'=' -f2)
    if [ -z "$mgr_ip_list" ]; then log_error "Cluster '$cluster_name' not found in $HUB_INVENTORY_FILE"; fi
    local OLD_IFS=$IFS
    IFS=','
    local mgr_nodes=($mgr_ip_list)
    IFS=$OLD_IFS
    for node in "${mgr_nodes[@]}"; do
        if ssh $SSH_OPTS "$ADMIN_USER@$node" "echo 'SSH OK'" >/dev/null 2>/dev/null; then
            echo "$node"
            return 0
        fi
    done
    log_error "No manager nodes reachable for $cluster_name."
}

# --- Main Function ---
main() {
    local cluster_name=$1
    local new_host_address=$2

    if [ -z "$cluster_name" ] || [ -z "$new_host_address" ]; then
      log_error "Missing arguments. Usage: $0 <cluster-name> <new-host-ip-or-name>"
    fi

    # --- [1/7] Find Active Manager ---
    log_step "1/7" "Finding manager node for $cluster_name"
    local active_mgr
    active_mgr=$(find_active_mgr "$cluster_name")
    log_info "Using $active_mgr as active manager."

    # --- [2/7] Prepare new host ---
    log_step "2/7" "Preparing new host: $new_host_address"
    
    # Check if SSH key is already set up
    if ssh -o BatchMode=yes -o ConnectTimeout=5 "$ADMIN_USER@$new_host_address" "echo connected" &>/dev/null; then
        log_info "SSH key already configured for $new_host_address"
    else
        log_info "Setting up SSH access to $new_host_address"
        "$SETUP_HOST_SCRIPT" "$new_host_address"
    fi
    
    log_info "New host is ready."

    # --- [3/7] Fetch Host Details ---
    log_step "3/7" "Fetching IP and Hostname from new host"
    local new_host_ip
    new_host_ip=$(ssh "$ADMIN_USER@$new_host_address" "hostname -I | cut -d' ' -f1")
    local new_host_name
    new_host_name=$(ssh "$ADMIN_USER@$new_host_address" "hostname")
    if [ -z "$new_host_ip" ] || [ -z "$new_host_name" ]; then
        log_error "Could not get IP/Hostname from $new_host_address."
    fi
    log_info "New host is: $new_host_ip $new_host_name"

    # --- [4/7] Update Manager's /etc/hosts ---
    log_step "4/7" "Adding new host to $active_mgr's /etc/hosts"
    local hosts_entry="$new_host_ip $new_host_name"
    if ssh "$ADMIN_USER@$active_mgr" "grep -q -F \" $new_host_name\" /etc/hosts"; then
        log_info "Hostname $new_host_name already in $active_mgr's /etc/hosts."
    else
        ssh "$ADMIN_USER@$active_mgr" "echo \"$hosts_entry\" >> /etc/hosts"
        log_info "Added entry to $active_mgr's /etc/hosts."
    fi

    # --- [5/7] Fetch Cluster Key ---
    log_step "5/7" "Fetching $cluster_name's public key from $active_mgr"
    local cluster_pub_key
    cluster_pub_key=$(ssh "$ADMIN_USER@$active_mgr" "cat /etc/ceph/ceph.pub")
    if [ -z "$cluster_pub_key" ]; then
        log_error "Could not fetch /etc/ceph/ceph.pub from $active_mgr."
    fi

    # --- [6/7] Add Cluster Key to New Host ---
    log_step "6/7" "Adding cluster key to $new_host_address's authorized_keys"
    if ssh "$ADMIN_USER@$new_host_address" "grep -q -F \"$cluster_pub_key\" /root/.ssh/authorized_keys"; then
        log_info "Key already exists on $new_host_name. Skipping."
    else
        ssh "$ADMIN_USER@$new_host_address" "echo \"$cluster_pub_key\" >> /root/.ssh/authorized_keys"
        log_info "Key successfully added."
    fi

    # --- [7/7] Adopt Host ---
    log_step "7/7" "Telling $cluster_name to adopt host $new_host_name"
    ssh "$ADMIN_USER@$active_mgr" "cephadm shell -- ceph orch host add $new_host_name"
    # 'set -e' will cause the script to fail here if cephadm fails.

    echo "✅ Success! Host $new_host_name is being added to $cluster_name."
    
    exit 0
}

# --- Run the main function ---
main "$@"