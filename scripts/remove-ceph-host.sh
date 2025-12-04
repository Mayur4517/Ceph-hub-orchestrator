#!/bin/bash
#
# remove-ceph-host.sh
#
# Safely drains, zaps disks, removes a host from a cluster,
# and cleans up the manager's /etc/hosts file.
#
# Usage:
#   remove-ceph-host.sh <cluster-name> <host-name-to-remove> [--offline] [--force]
#
# Options:
#   --offline    Skip drain and use offline removal (for unreachable hosts)
#   --force      Force removal even if host is offline

set -e
set -o pipefail

# --- Constants ---
readonly ADMIN_USER="root"
readonly HUB_INVENTORY_FILE="/root/.ceph-hub-inventory"
readonly SSH_KEY_PATH="/root/.ssh/id_rsa"
readonly SSH_OPTS="-n -i $SSH_KEY_PATH -o BatchMode=yes -o StrictHostKeyChecking=no -o ConnectTimeout=5"

# --- Helper Functions ---
log_step() { echo "--- [$1] $2 ---"; }
log_info() { echo "$1"; }
log_error() { echo "Error: $1" >&2; exit 1; }

find_active_mgr() {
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
    local host_name_to_remove=$2
    local offline_mode=false
    local force_mode=false

    if [ -z "$cluster_name" ] || [ -z "$host_name_to_remove" ]; then
      log_error "Missing arguments. Usage: $0 <cluster-name> <host-name-to-remove> [--offline] [--force]"
    fi

    # Parse optional flags
    shift 2
    while [ $# -gt 0 ]; do
        case "$1" in
            --offline) offline_mode=true ;;
            --force) force_mode=true ;;
            *) log_error "Unknown option: $1" ;;
        esac
        shift
    done

    # --- [1. Find Active Manager] ---
    log_step "1/5" "Finding manager node for $cluster_name"
    local active_mgr
    active_mgr=$(find_active_mgr "$cluster_name")
    log_info "Using $active_mgr as active manager."

    if [ "$offline_mode" = true ]; then
        # --- Offline removal path (skip drain and zap) ---
        log_step "2/5" "SKIPPED: Drain (offline mode)"
        log_info "Host is offline, skipping drain step."

        log_step "3/5" "SKIPPED: Zap disks (offline mode)"
        log_info "Cannot zap disks on offline host."

        log_step "4/5" "Removing $host_name_to_remove from cluster (offline + force)"
        local rm_cmd="cephadm shell -- ceph orch host rm $host_name_to_remove --offline"
        if [ "$force_mode" = true ]; then
            rm_cmd="$rm_cmd --force"
        fi
        ssh $SSH_OPTS "$ADMIN_USER@$active_mgr" "$rm_cmd"
        log_info "Host removed from orchestrator (offline mode)."
    else
        # --- Normal removal path (drain, zap, remove) ---
        log_step "2/5" "Draining all Ceph services from $host_name_to_remove"
        log_info "This may take a while as PGs are migrated..."
        ssh $SSH_OPTS "$ADMIN_USER@$active_mgr" "cephadm shell -- ceph orch host drain $host_name_to_remove"
        log_info "Host drain complete."

        log_step "3/5" "Zapping all available disks on $host_name_to_remove"
        ssh $SSH_OPTS "$ADMIN_USER@$active_mgr" "cephadm shell -- ceph orch device zap $host_name_to_remove --all-available" || {
            log_info "Warning: Disk zap failed (host may be offline). Continuing..."
        }
        log_info "Disks on $host_name_to_remove have been zapped (or skipped if offline)."

        log_step "4/5" "Removing $host_name_to_remove from the cluster"
        ssh $SSH_OPTS "$ADMIN_USER@$active_mgr" "cephadm shell -- ceph orch host rm $host_name_to_remove"
        log_info "Host removed from orchestrator."
    fi

    # --- [5. Clean the manager's /etc/hosts file] ---
    log_step "5/5" "Cleaning $host_name_to_remove from $active_mgr's /etc/hosts file"
    ssh $SSH_OPTS "$ADMIN_USER@$active_mgr" "sed -i -E \"/[ \t]$host_name_to_remove($|[ \t])/d\" /etc/hosts" || {
        log_info "Warning: Could not clean /etc/hosts (host may not be in file)."
    }
    log_info "Cleaned /etc/hosts entry (if present)."

    echo "✅ Success! Host $host_name_to_remove has been removed from cluster $cluster_name."
}

# --- Run the main function ---
main "$@"
