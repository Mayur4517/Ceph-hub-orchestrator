#!/bin/bash
# Virsh VM Attach Script
# Attaches an RBD image to a KVM/QEMU VM using virsh

set -e

POOL="$1"
IMAGE="$2"
VM_NAME="$3"
MON_HOST="$4"
CEPH_USER="${5:-admin}"

# Validate inputs
if [ -z "$POOL" ] || [ -z "$IMAGE" ] || [ -z "$VM_NAME" ] || [ -z "$MON_HOST" ]; then
    echo '{"status":"error","message":"Missing required parameters: pool, image, vm_name, mon_host"}'
    exit 1
fi

# Check if virsh is installed
if ! command -v virsh &> /dev/null; then
    echo '{"status":"error","message":"virsh not installed. Install with: apt install libvirt-clients"}'
    exit 1
fi

# Check if VM exists
if ! virsh dominfo "$VM_NAME" &> /dev/null; then
    echo "{\"status\":\"error\",\"message\":\"VM '$VM_NAME' not found\"}"
    exit 1
fi

# Find next available vd* device
USED_DEVICES=$(virsh domblklist "$VM_NAME" 2>/dev/null | grep -oE 'vd[a-z]' || true)
NEXT_DEVICE="vdb"

for letter in {b..z}; do
    CANDIDATE="vd$letter"
    if ! echo "$USED_DEVICES" | grep -q "$CANDIDATE"; then
        NEXT_DEVICE="$CANDIDATE"
        break
    fi
done

# Create disk XML configuration
DISK_XML="/tmp/disk_${VM_NAME}_${NEXT_DEVICE}.xml"

cat > "$DISK_XML" <<EOF
<disk type='network' device='disk'>
  <driver name='qemu' type='raw' cache='writeback'/>
  <auth username='$CEPH_USER'>
    <secret type='ceph' uuid='$(uuidgen)'/>
  </auth>
  <source protocol='rbd' name='$POOL/$IMAGE'>
    <host name='$MON_HOST' port='6789'/>
  </source>
  <target dev='$NEXT_DEVICE' bus='virtio'/>
</disk>
EOF

echo "[INFO] Attaching disk $POOL/$IMAGE to VM $VM_NAME as $NEXT_DEVICE..." >&2

# Attach the disk (persistent)
if ! virsh attach-device "$VM_NAME" "$DISK_XML" --config 2>&1 | tee /tmp/virsh_attach.log; then
    ERROR_MSG=$(cat /tmp/virsh_attach.log)
    rm -f "$DISK_XML"
    echo "{\"status\":\"error\",\"message\":\"Virsh attach failed: $ERROR_MSG\"}"
    exit 1
fi

# If VM is running, also attach to live instance
VM_STATE=$(virsh domstate "$VM_NAME" 2>/dev/null || echo "shut off")
if [ "$VM_STATE" = "running" ]; then
    echo "[INFO] VM is running, attaching to live instance..." >&2
    virsh attach-device "$VM_NAME" "$DISK_XML" --live 2>/dev/null || true
fi

rm -f "$DISK_XML"

echo "{\"status\":\"success\",\"vm\":\"$VM_NAME\",\"device\":\"$NEXT_DEVICE\",\"pool\":\"$POOL\",\"image\":\"$IMAGE\"}"
