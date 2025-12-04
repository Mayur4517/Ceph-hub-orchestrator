#!/bin/bash
#
# apply-ceph-services.sh
# Applies Ceph services to specific hosts using ceph orch commands

# --- DO NOT 'set -e' ---
# We want to loop through all services and report individual
# failures, not have the script exit on the first one.

# --- Constants ---
readonly ADMIN_USER="root"
readonly INVENTORY_FILE="/root/.ceph-hub-inventory"
readonly SSH_KEY_PATH="/root/.ssh/id_rsa"
readonly SSH_OPTS="-n -i $SSH_KEY_PATH -o BatchMode=yes -o StrictHostKeyChecking=no -o ConnectTimeout=5"

# --- Helper functions ---
log_info() { echo "[INFO] $1"; }
log_error() { echo "[ERROR] $1" >&2; } # Don't exit here

# --- HA Function to find a working node ---
find_active_mgr() {
    local cluster_name=$1
    local mgr_ip_list
    # --- THIS IS THE FIX for your inventory parsing ---
    mgr_ip_list=$(grep "^${cluster_name}=" "$INVENTORY_FILE" | cut -d'=' -f2)
    
    if [ -z "$mgr_ip_list" ]; then
        log_error "Cluster '$cluster_name' not found in $INVENTORY_FILE"
        exit 1
    fi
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
    exit 1
}

# --- Usage ---
if [ $# -lt 3 ]; then
    echo "Usage: $0 <cluster-name> <hostname> <service1> [service2] [service3] ..."
    echo ""
    echo "Available services: mon, mgr, osd, mds, rgw, prometheus, alertmanager,"
    echo "                  grafana, crash, node-exporter, iscsi"
    echo ""
    echo "Example: $0 mycluster host1 mon mgr osd"
    exit 1
fi

CLUSTER_NAME="$1"
HOSTNAME="$2"
shift 2
SERVICES=("$@")

# Get bootstrap host for the cluster
log_info "Finding active manager for $CLUSTER_NAME..."
ACTIVE_MGR=$(find_active_mgr "$CLUSTER_NAME")
if [ -z "$ACTIVE_MGR" ]; then
    exit 1 # find_active_mgr already printed the error
fi
log_info "Using $ACTIVE_MGR as active manager."

log_info "Applying services to host '$HOSTNAME' in cluster '$CLUSTER_NAME'"
log_info "Services: ${SERVICES[*]}"

# Apply each service
for service in "${SERVICES[@]}"; do
    log_info "--- Applying service: $service ---"
    
    # This is the base command for 'cephadm shell'
    base_cmd="ssh $SSH_OPTS $ADMIN_USER@$ACTIVE_MGR cephadm shell --"
    run_cmd=""
    
    #
    # --- THIS IS THE FIX for your service logic ---
    # We use the standard, correct placement syntax for all services.
    #
    case "$service" in
        mon)
            run_cmd="$base_cmd ceph orch apply mon --placement=\"$HOSTNAME\""
            ;;
        mgr)
            run_cmd="$base_cmd ceph orch apply mgr --placement=\"$HOSTNAME\""
            ;;
        osd)
            log_info "Applying OSD with all available devices on $HOSTNAME"
            run_cmd="$base_cmd ceph orch apply osd --all-available-devices --placement=\"$HOSTNAME\""
            ;;
        mds)
            log_info "Applying MDS service on $HOSTNAME (using cephfs as default)"
            run_cmd="$base_cmd ceph orch apply mds cephfs --placement=\"$HOSTNAME\""
            ;;
        rgw)
            log_info "Applying RGW service on $HOSTNAME (using default.default)"
            run_cmd="$base_cmd ceph orch apply rgw default.default --placement=\"$HOSTNAME\""
            ;;
        prometheus)
            run_cmd="$base_cmd ceph orch apply prometheus --placement=\"$HOSTNAME\""
            ;;
        alertmanager)
            run_cmd="$base_cmd ceph orch apply alertmanager --placement=\"$HOSTNAME\""
            ;;
        grafana)
            run_cmd="$base_cmd ceph orch apply grafana --placement=\"$HOSTNAME\""
            ;;
        crash)
            run_cmd="$base_cmd ceph orch apply crash --placement=\"$HOSTNAME\""
            ;;
        node-exporter|node_exporter)
            run_cmd="$base_cmd ceph orch apply node-exporter --placement=\"$HOSTNAME\""
            ;;
        iscsi)
            log_info "Applying iSCSI gateway on $HOSTNAME"
            run_cmd="$base_cmd ceph orch apply iscsi iscsi-gw --placement=\"$HOSTNAME\""
            ;;
        *)
            log_error "Unknown service: $service. Skipping."
            continue # Go to the next service in the loop
            ;;
    esac
    
    # Execute the command
    eval $run_cmd
    
    if [ $? -eq 0 ]; then
        log_info "✓ Service '$service' applied successfully"
    else
        log_error "✗ Failed to apply service '$service'"
    fi
done

log_info "All services applied to $HOSTNAME"
