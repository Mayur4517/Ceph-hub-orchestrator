#!/bin/bash
#
# import-ceph-cluster.sh
#
# Imports an existing cluster into management.
# This version now *always* runs setup-host to ensure packages are installed.

set -e
set -o pipefail

# --- Constants ---
readonly ADMIN_USER="root"
readonly HUB_INVENTORY_FILE="/root/.ceph-hub-inventory"
readonly SETUP_HOST_SCRIPT="/usr/local/bin/setup-ceph-host.sh"

# --- Helper Functions ---
log_step() { echo "--- [$1] $2 ---"; }
log_info() { echo "$1"; }
log_error() { echo "Error: $1" >&2; exit 1; }

main() {
    local cluster_name=$1
    shift
    local hosts=("$@")
    if [ -z "$cluster_name" ] || [ ${#hosts[@]} -eq 0 ]; then
      log_error "Missing arguments. Usage: $0 <cluster-name> <mgr-ip1> [mgr-ip2] ..."
    fi

    log_step "1/3" "Checking for existing cluster name"
    if grep -q "^${cluster_name}=" "$HUB_INVENTORY_FILE"; then
        log_error "Cluster name '$cluster_name' already exists in inventory."
    fi

    # --- [2/3] THIS IS THE FIX ---
    # Always run setup-host on *all* imported nodes
    log_step "2/3" "Preparing all manager nodes"
    for host in "${hosts[@]}"; do
        log_info "--- Preparing host: $host ---"
        "$SETUP_HOST_SCRIPT" "$host"
        log_info "Host $host is ready."
    done
    # --- END FIX ---

    log_step "3/3" "Adding '$cluster_name' to inventory"
    local all_hosts_csv
    all_hosts_csv=$(IFS=,; echo "${hosts[*]}")
    echo "${cluster_name}=${all_hosts_csv}" >> "$HUB_INVENTORY_FILE"

    # Auto-configure dashboard credentials to prevent auth errors
    log_step "BONUS" "Configuring dashboard credentials"
    local first_host="${hosts[0]}"
    
    # Use password from environment variable if provided, otherwise let auto-configure generate one
    local password_arg=""
    if [ -n "$HUB_PASSWORD" ]; then
        log_info "Using provided dashboard password"
        password_arg="$HUB_PASSWORD"
        if FORCE_UPDATE=true /usr/local/bin/auto-configure-cluster-credentials.sh "$cluster_name" "$first_host" "admin" "$password_arg" 2>&1; then
            log_info "✓ Dashboard credentials configured successfully with provided password"
        else
            log_info "⚠ Warning: Could not auto-configure credentials with provided password"
            log_info "   Use: ceph-hub set-credential $cluster_name admin <password>"
        fi
    else
        log_info "No password provided, auto-generating dashboard password"
        if FORCE_UPDATE=true /usr/local/bin/auto-configure-cluster-credentials.sh "$cluster_name" "$first_host" "admin" 2>&1; then
            log_info "✓ Dashboard credentials configured successfully"
        else
            log_info "⚠ Warning: Could not auto-configure credentials. You may need to set them manually."
            log_info "   Use: ceph-hub set-credential $cluster_name admin <password>"
        fi
    fi

    echo "✅ Success! Cluster '$cluster_name' imported."
    echo "You can now manage it with: ceph-hub $cluster_name ceph -s"
    
    exit 0
}

main "$@"