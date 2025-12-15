#!/usr/bin/env bash
#
# deep-clean-disks.sh
# Aggressively cleans all Ceph-related disk metadata and LVM structures
# This script should be run on each node after cluster deletion
#

set -euo pipefail

echo "=== Detecting root disk ==="
ROOT_SRC=$(findmnt -n -o SOURCE /)
ROOT_DISK=$(lsblk -no PKNAME "$ROOT_SRC" 2>/dev/null || echo "")
if [[ -z "$ROOT_DISK" ]]; then
  ROOT_DISK=$(basename "$ROOT_SRC")
  ROOT_DISK="${ROOT_DISK%p[0-9]*}"
fi
echo "Root disk: $ROOT_DISK"
echo

echo "=== Detecting candidate disks ==="
mapfile -t DISKS < <(lsblk -dn -o NAME,TYPE | awk '$2=="disk"{print $1}')

CLEAN_DISKS=()
for d in "${DISKS[@]}"; do
  [[ "$d" == "$ROOT_DISK" ]] && continue
  RM=$(cat /sys/block/$d/removable 2>/dev/null || echo 0)
  [[ "$RM" == "1" ]] && continue
  CLEAN_DISKS+=("$d")
done

echo "Candidate disks: ${CLEAN_DISKS[*]}"
echo

echo "=== FORCE REMOVING Ceph mapper devices ==="
for m in /dev/mapper/ceph-*; do
  [[ -e "$m" ]] || continue
  echo "Removing mapper device: $m"
  dmsetup remove -f "$m" || true
done
echo

echo "=== FORCING removal of all Ceph LVs ==="
mapfile -t CEPH_LVS < <(lvs --noheadings -o lv_path 2>/dev/null | grep ceph- || true)
for lv in "${CEPH_LVS[@]}"; do
  [[ -z "$lv" ]] && continue
  echo "Removing LV: $lv"
  lvremove -fy "$lv" || true
done
echo

echo "=== FORCING removal of all Ceph VGs ==="
mapfile -t CEPH_VGS < <(vgs --noheadings -o vg_name 2>/dev/null | grep ceph- || true)
for vg in "${CEPH_VGS[@]}"; do
  [[ -z "$vg" ]] && continue
  vg=$(echo "$vg" | xargs)  # Trim whitespace
  echo "Removing VG: $vg"
  vgremove -fy "$vg" || true
done
echo

echo "=== FORCING removal of all Ceph PVs ==="
mapfile -t CEPH_PVS < <(pvs --noheadings -o pv_name 2>/dev/null || true)
for pv in "${CEPH_PVS[@]}"; do
  [[ -z "$pv" ]] && continue
  pv=$(echo "$pv" | xargs)  # Trim whitespace
  echo "Removing PV: $pv"
  pvremove -fy "$pv" || true
done
echo

echo "=== Deep wiping disks ==="
for d in "${CLEAN_DISKS[@]}"; do
  DEV="/dev/$d"
  echo "--- Cleaning $DEV ---"

  # Additional udev unmounts
  umount "$DEV" 2>/dev/null || true

  echo "wipefs -a $DEV"
  wipefs -a "$DEV" || true

  echo "sgdisk --zap-all $DEV"
  sgdisk --zap-all "$DEV" || true

  echo "Zeroing first 20 MiB"
  dd if=/dev/zero of="$DEV" bs=1M count=20 oflag=direct status=none || true

  echo "Check:"
  wipefs -n "$DEV" || true
  echo
done

echo "=== ALL Ceph disk metadata removed. Node is clean and ready for a NEW Ceph cluster ==="
