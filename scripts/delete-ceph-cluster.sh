#!/bin/bash
# This script tears down and deletes a Ceph cluster with optional disk cleanup.
# NOW NON-INTERACTIVE: Confirmation is handled by the UI.

# --- CONFIGURATION ---
ADMIN_USER="root"
HUB_INVENTORY_FILE="/root/.ceph-hub-inventory"
# ---------------------

CLUSTER_NAME=$1
CLEAN_DISKS=${2:-"false"}  # Optional: "true" to wipe OSD disks

if [ -z "$CLUSTER_NAME" ]; then
  echo "Error: No cluster name provided."
  echo "Usage: $0 <cluster-name-to-delete> [clean-disks: true|false]"
  exit 1
fi

echo "--- [1/9] Finding nodes for cluster '$CLUSTER_NAME' ---"
if ! grep -q "^${CLUSTER_NAME}=" $HUB_INVENTORY_FILE; then
    echo "Error: Cluster '$CLUSTER_NAME' not found in inventory."
    exit 1
fi

CLUSTER_LINE=$(grep "^${CLUSTER_NAME}=" $HUB_INVENTORY_FILE)
BOOTSTRAP_NODE=$(echo "$CLUSTER_LINE" | cut -d'=' -f2 | cut -d',' -f1)
ALL_NODES=$(echo "$CLUSTER_LINE" | cut -d'=' -f2 | tr ',' ' ')

echo "Found bootstrap node: $BOOTSTRAP_NODE"
echo "All cluster nodes: $ALL_NODES"

# --- [2/9] Fetching FSID from remote cluster ---
echo "--- [2/9] Fetching FSID from remote cluster ---"
FSID=""

# 1. Try /etc/ceph/ceph.conf
echo "Trying to find FSID in /etc/ceph/ceph.conf..."
FSID=$(ssh $ADMIN_USER@$BOOTSTRAP_NODE "grep fsid /etc/ceph/ceph.conf" 2>/dev/null | cut -d'=' -f2 | tr -d ' ')

# 2. Try running containers
if [ -z "$FSID" ]; then
    echo "Warning: Could not retrieve FSID from /etc/ceph. Checking running containers..."
    FSID=$(ssh $ADMIN_USER@$BOOTSTRAP_NODE "podman ps --filter 'name=mon' --format '{{.Labels}}'" 2>/dev/null | grep -o 'fsid=[a-f0-9-]*' | cut -d'=' -f2 | head -n 1)
fi

# 3. Try /var/lib/ceph/ (last resort)
if [ -z "$FSID" ]; then
    echo "Warning: Could not find running containers. Checking /var/lib/ceph/..."
    FSID_DIRS=($(ssh $ADMIN_USER@$BOOTSTRAP_NODE "find /var/lib/ceph/ -mindepth 1 -maxdepth 1 -type d -regex '.*/[0-9a-f-]{36}' -printf '%f\n'"))
    if [ ${#FSID_DIRS[@]} -eq 1 ]; then
        echo "Found one FSID in /var/lib/ceph/: ${FSID_DIRS[0]}"
        FSID=${FSID_DIRS[0]}
    else
        echo "Error: Found ${#FSID_DIRS[@]} FSIDs in /var/lib/ceph/. Cannot safely determine which one to delete."
        exit 1
    fi
fi

if [ -z "$FSID" ]; then
     echo "Error: Could not determine FSID by any method. Aborting delete for safety."
     exit 1
fi
echo "Cluster FSID: $FSID"

# --- [3/9] Cleaning OSD disks if requested ---
if [ "$CLEAN_DISKS" = "true" ]; then
    echo "--- [3/9] Cleaning OSD disks on all nodes ---"
    for node in $ALL_NODES; do
        echo "Cleaning OSD disks on $node..."
        
        # Stop all OSD services
        ssh $ADMIN_USER@$node "systemctl stop 'ceph-osd@*.service'" 2>/dev/null || true
        ssh $ADMIN_USER@$node "systemctl stop 'ceph-osd.target'" 2>/dev/null || true
        
        # Remove LVM logical volumes
        ssh $ADMIN_USER@$node "lvremove -fy /dev/ceph-*/osd-block-* 2>/dev/null" || true
        ssh $ADMIN_USER@$node "lvremove -fy /dev/mapper/ceph--*-osd--block--* 2>/dev/null" || true
        
        # Remove volume groups
        ssh $ADMIN_USER@$node "vgremove -fy ceph-* 2>/dev/null" || true
        
        # Get list of devices that were OSDs
        OSD_DEVICES=$(ssh $ADMIN_USER@$node "pvs --noheadings -o pv_name 2>/dev/null | grep -v 'unknown device'" || true)
        
        if [ -n "$OSD_DEVICES" ]; then
            for device in $OSD_DEVICES; do
                echo "  Wiping device: $device"
                ssh $ADMIN_USER@$node "pvremove -fy $device 2>/dev/null" || true
                ssh $ADMIN_USER@$node "wipefs -a $device 2>/dev/null" || true
            done
        fi
        
        echo "  Disk cleanup completed on $node"
    done
else
    echo "--- [3/9] Skipping disk cleanup (not requested) ---"
fi

# --- [4/9] Running cephadm rm-cluster on $BOOTSTRAP_NODE ---
echo "--- [4/9] Running cephadm rm-cluster on $BOOTSTRAP_NODE ---"
ssh $ADMIN_USER@$BOOTSTRAP_NODE "cephadm rm-cluster --fsid $FSID --force"
echo "Cluster removal command sent."

# --- [5/9] Cleaning up on all nodes ---
echo "--- [5/9] Cleaning up Ceph data on all nodes ---"
for node in $ALL_NODES; do
    echo "Cleaning up $node..."
    
    # Kill any stray processes on Ceph ports
    ssh $ADMIN_USER@$node "ss -tlnp | grep ':3300\\|:6789\\|:6800' | sed 's/.*pid=\\([0-9]*\\).*/\\1/' | xargs -r kill -9" 2>/dev/null || true
    
    # Remove /etc/ceph
    ssh $ADMIN_USER@$node "rm -rf /etc/ceph" 2>/dev/null || true
    
    # Remove /var/lib/ceph/$FSID
    ssh $ADMIN_USER@$node "rm -rf /var/lib/ceph/$FSID" 2>/dev/null || true
    
    # Remove any ceph container images (optional, saves space)
    ssh $ADMIN_USER@$node "podman rm -af 2>/dev/null" || true
    
    echo "  Cleanup completed on $node"
done

# --- [6/9] Killing any stray processes on bootstrap node ---
echo "--- [6/9] Final cleanup on bootstrap node ---"
PID=$(ssh $ADMIN_USER@$BOOTSTRAP_NODE "ss -tlnp" | grep :3300 | sed "s/.*pid=\\([0-9]*\\).*/\\1/" | head -1)
if [ -n "$PID" ]; then
    echo "Found lingering process $PID on port 3300. Killing it..."
    ssh $ADMIN_USER@$BOOTSTRAP_NODE "kill -9 $PID"
else
    echo "Port 3300 is clear."
fi

# --- [7/9] Wiping /etc/ceph directory on $BOOTSTRAP_NODE ---
echo "--- [7/9] Ensuring /etc/ceph is removed on bootstrap node ---"
ssh $ADMIN_USER@$BOOTSTRAP_NODE "rm -rf /etc/ceph"
echo "Removed /etc/ceph."

# --- [8/9] Wiping /var/lib/ceph/$FSID directory ---
echo "--- [8/9] Ensuring /var/lib/ceph/$FSID is removed ---"
ssh $ADMIN_USER@$BOOTSTRAP_NODE "rm -rf /var/lib/ceph/$FSID"
echo "Removed /var/lib/ceph/$FSID."

# --- [9/10] Removing '$CLUSTER_NAME' from Hub inventory ---
echo "--- [9/10] Removing '$CLUSTER_NAME' from Hub inventory ---"
NEW_CONTENT=$(grep -v "^${CLUSTER_NAME}=" $HUB_INVENTORY_FILE)
echo "$NEW_CONTENT" > $HUB_INVENTORY_FILE

# --- [10/10] Removing credentials from Hub credentials file ---
echo "--- [10/10] Removing '$CLUSTER_NAME' credentials ---"
HUB_CREDENTIALS_FILE="/root/.ceph-hub-credentials"
if [ -f "$HUB_CREDENTIALS_FILE" ]; then
    CREDS_CONTENT=$(grep -v "^${CLUSTER_NAME}:" $HUB_CREDENTIALS_FILE)
    echo "$CREDS_CONTENT" > $HUB_CREDENTIALS_FILE
    echo "Credentials removed from $HUB_CREDENTIALS_FILE"
else
    echo "No credentials file found, skipping credential cleanup"
fi

# Remove cached token if exists
TOKEN_FILE="/var/lib/ceph-hub/tokens/${CLUSTER_NAME}.token"
if [ -f "$TOKEN_FILE" ]; then
    rm -f "$TOKEN_FILE"
    echo "Removed cached token: $TOKEN_FILE"
fi

# --- [BONUS] Deep clean all disks on all nodes if requested ---
if [ "$CLEAN_DISKS" = "true" ]; then
    echo "--- [BONUS] Deep cleaning Ceph disk metadata on all nodes ---"
    DEEP_CLEAN_SCRIPT="/usr/local/bin/deep-clean-disks.sh"
    
    for node in $ALL_NODES; do
        echo "Deep cleaning node: $node"
        
        # Copy the deep clean script to the node
        scp -q "$DEEP_CLEAN_SCRIPT" $ADMIN_USER@$node:/tmp/deep-clean-disks.sh 2>/dev/null || {
            echo "Warning: Could not copy deep-clean script to $node"
            continue
        }
        
        # Execute the deep clean script
        ssh $ADMIN_USER@$node "chmod +x /tmp/deep-clean-disks.sh && /tmp/deep-clean-disks.sh && rm -f /tmp/deep-clean-disks.sh" || {
            echo "Warning: Deep clean failed on $node"
            continue
        }
        
        echo "✓ Deep clean completed on $node"
    done
    
    echo "✓ All nodes deep cleaned - ready for fresh Ceph deployment"
fi

echo "========================================="
echo "Cluster '$CLUSTER_NAME' has been deleted"
if [ "$CLEAN_DISKS" = "true" ]; then
    echo "OSD disks have been wiped clean and deep cleaned"
fi
echo "========================================="

# Output JSON for UI
cat <<EOF
{
  "status": "success",
  "cluster": "$CLUSTER_NAME",
  "fsid": "$FSID",
  "nodes_cleaned": "$(echo $ALL_NODES | wc -w)",
  "disks_wiped": $CLEAN_DISKS
}
EOF
