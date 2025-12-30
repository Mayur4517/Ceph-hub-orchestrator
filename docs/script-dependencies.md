# Client-Side Script Dependencies

This document outlines the dependencies required for each client-side configuration script in `/root/ceph_configuration_scripts/`.

## Overview

These scripts are executed via SSH on **client machines** (for client operations) or locally on **cluster nodes** (for cluster operations). Ensure the appropriate dependencies are installed on the target systems.

---

## Scripts by Category

### 1. Client Node Operations

These scripts run on client machines (end-user nodes).

#### `client_connect_disk.sh`
**Purpose**: Get NQN and connect to NVMe-oF storage

**Dependencies**:
- `nvme-cli` - NVMe command line tools
- `nvme-tcp` kernel module
- Root/sudo access (for modprobe and systemd service creation)

**Installation**:
```bash
# Ubuntu/Debian
sudo apt update && sudo apt install -y nvme-cli

# RHEL/Rocky/CentOS
sudo dnf install -y nvme-cli
```

#### `hypervisor_detect.sh`
**Purpose**: Detect if node has libvirt and list VMs

**Dependencies**:
- `libvirt` - Virtualization library
- `virsh` - Libvirt CLI tool

**Installation**:
```bash
# Ubuntu/Debian
sudo apt install -y libvirt-daemon-system libvirt-clients

# RHEL/Rocky/CentOS
sudo dnf install -y libvirt libvirt-client
```

#### `hypervisor_attach_rbd.sh`
**Purpose**: Attach RBD to VM using native Ceph protocol

**Dependencies**:
- `libvirt` + `virsh`
- `uuidgen` (usually pre-installed)
- `/etc/ceph/` directory writable

**Installation**: Same as `hypervisor_detect.sh`

#### `cephfs_connect_share.sh`
**Purpose**: Mount CephFS subvolumes on client

**Dependencies**:
- `ceph-fuse` or kernel CephFS support
- Mount point permissions

**Installation**:
```bash
# Ubuntu/Debian
sudo apt install -y ceph-fuse

# RHEL/Rocky/CentOS
sudo dnf install -y ceph-fuse
```

---

### 2. Cluster Node Operations

These scripts run on Ceph cluster nodes.

#### `cluster_create_disk.sh`
**Purpose**: Create RBD image and export via NVMe-oF

**Dependencies**:
- `ceph` CLI (part of Ceph installation)
- `rbd` CLI (part of Ceph installation)
- Active Ceph cluster with NVMe-oF gateway configured

**Verification**:
```bash
ceph --version
rbd --help
ceph nvmeof subsystem ls
```

#### `cluster_create_native_rbd.sh`
**Purpose**: Create RBD image for native access

**Dependencies**:
- `ceph-hub` CLI wrapper (custom script in `/root/ceph-hub/scripts/`)
- Active Ceph cluster

**Verification**:
```bash
which ceph-hub
ceph-hub <cluster> "ceph status"
```

#### `rgw_create_user.sh`
**Purpose**: Create RGW S3 user

**Dependencies**:
- `ceph-hub` CLI
- `jq` - JSON processor
- Active RGW (RADOS Gateway)

**Installation**:
```bash
# Ubuntu/Debian
sudo apt install -y jq

# RHEL/Rocky/CentOS
sudo dnf install -y jq
```

#### `cephfs_create_share.sh`
**Purpose**: Create CephFS subvolume with restricted access

**Dependencies**:
- `ceph` CLI
- CephFS enabled on cluster

**Verification**:
```bash
ceph fs ls
ceph fs volume ls
```

---

## Quick Installation Guide

### For Client Machines (All-in-One)

```bash
#!/bin/bash
# Install all client dependencies

# Ubuntu/Debian
sudo apt update
sudo apt install -y nvme-cli libvirt-daemon-system libvirt-clients ceph-fuse

# RHEL/Rocky/CentOS
sudo dnf install -y nvme-cli libvirt libvirt-client ceph-fuse

# Enable and start libvirt
sudo systemctl enable --now libvirtd
```

### For Cluster Nodes

```bash
#!/bin/bash
# Install cluster script dependencies

# Ubuntu/Debian
sudo apt install -y jq

# RHEL/Rocky/CentOS
sudo dnf install -y jq

# Verify Ceph installation
ceph --version
```

---

## Troubleshooting

### Script Returns: `{"status":"error","message":"nvme-cli not installed"}`
**Solution**: Install `nvme-cli` on the client machine using the commands above.

### Script Returns: `{"status":"error","message":"libvirt not installed"}`
**Solution**: Install libvirt on the hypervisor node.

### Script Returns: `Failed to load nvme-tcp module`
**Solution**: Ensure you're running the script with sudo/root privileges, or the nvme-tcp kernel module is available.

### Script Returns: `ceph-hub: command not found`
**Solution**: Ensure the Ceph Hub CLI wrapper is installed and in the PATH on cluster nodes.

---

## Security Notes

- SSH credentials are stored encrypted in the PostgreSQL database
- Scripts validate inputs before execution
- All scripts use `set -e` to fail fast on errors
- JSON output format ensures consistent error handling
