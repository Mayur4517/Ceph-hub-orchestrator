#!/bin/bash
# NVMe/TCP Client Connection Script
# Connects an RBD image to a client machine via NVMe/TCP

set -e

POOL="$1"
IMAGE="$2"
GATEWAY_IP="$3"
GATEWAY_PORT="${4:-4420}"

# Validate inputs
if [ -z "$POOL" ] || [ -z "$IMAGE" ] || [ -z "$GATEWAY_IP" ]; then
    echo '{"status":"error","message":"Missing required parameters: pool, image, gateway_ip"}'
    exit 1
fi

# Check if nvme-cli is installed
if ! command -v nvme &> /dev/null; then
    echo '{"status":"error","message":"nvme-cli not installed. Install with: apt install nvme-cli"}'
    exit 1
fi

# Discover NVMe subsystems
echo "[INFO] Discovering NVMe targets at $GATEWAY_IP:$GATEWAY_PORT..." >&2
if ! nvme discover -t tcp -a "$GATEWAY_IP" -s "$GATEWAY_PORT" &> /tmp/nvme_discover.log; then
    ERROR_MSG=$(cat /tmp/nvme_discover.log)
    echo "{\"status\":\"error\",\"message\":\"NVMe discovery failed: $ERROR_MSG\"}"
    exit 1
fi

# Build NQN for the RBD image
# Format: nqn.2016-06.io.ceph:ceph:pool-name.image-name
NQN="nqn.2016-06.io.ceph:ceph:${POOL}.${IMAGE}"

echo "[INFO] Connecting to NVMe subsystem: $NQN..." >&2

# Connect to NVMe subsystem
if ! nvme connect -t tcp -a "$GATEWAY_IP" -s "$GATEWAY_PORT" -n "$NQN" 2>&1 | tee /tmp/nvme_connect.log; then
    ERROR_MSG=$(cat /tmp/nvme_connect.log)
    echo "{\"status\":\"error\",\"message\":\"NVMe connect failed: $ERROR_MSG\"}"
    exit 1
fi

# Wait for device to appear
sleep 2

# Find the device path
DEVICE=$(nvme list 2>/dev/null | grep -i "$POOL.*$IMAGE" | awk '{print $1}' | head -1)

if [ -z "$DEVICE" ]; then
    # Fallback: check recent nvme devices
    DEVICE=$(ls -t /dev/nvme* 2>/dev/null | grep -E 'nvme[0-9]+n[0-9]+$' | head -1)
fi

if [ -z "$DEVICE" ]; then
    echo '{"status":"error","message":"Device not found after connection. Check nvme list output."}'
    exit 1
fi

# Verify device exists
if [ ! -b "$DEVICE" ]; then
    echo "{\"status\":\"error\",\"message\":\"Device $DEVICE is not a block device\"}"
    exit 1
fi

# Get device size
DEVICE_SIZE=$(lsblk -b -n -o SIZE "$DEVICE" 2>/dev/null || echo "0")

echo "{\"status\":\"success\",\"device_path\":\"$DEVICE\",\"nqn\":\"$NQN\",\"size_bytes\":$DEVICE_SIZE}"
