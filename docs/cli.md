# CLI Reference

The `ceph-hub` command-line interface provides complete control over your Ceph clusters from a single command. All commands are installed to `/usr/local/bin/` during setup.

## Synopsis

```bash
ceph-hub [GLOBAL-OPTIONS] <COMMAND> [ARGS...]
ceph-hub [GLOBAL-OPTIONS] <cluster-name> <ceph-command...>
```

## Global Options

These flags can be used with any command:

| Flag | Description | Used By |
|:-----|:------------|:--------|
| `--password <pass>` | Password for SSH host setup | `setup-host`, `create`, `add-host`, `import-cluster` |
| `--dashboard-user <user>` | Dashboard admin username (default: admin) | `create`, `create-from-spec` |
| `--dashboard-pass <pass>` | Dashboard admin password (default: auto-generated) | `create`, `create-from-spec` |
| `--version <version>` | Ceph version to install (e.g., 19.2.3, 18.2.7) | `create`, `create-from-spec` |
| `--image <image>` | Container image (e.g., quay.io/ceph/ceph:v19.2.3) | `create`, `create-from-spec` |

---

## Commands

### Cluster Lifecycle

#### `create`

Create a new Ceph cluster from scratch.

**Syntax:**
```bash
ceph-hub create <cluster-name> <host1-ip> [host2-ip] [host3-ip] ...
```

**Examples:**
```bash
# Create single-node cluster
ceph-hub create dev-cluster 10.0.0.10

# Create 3-node cluster
ceph-hub create prod-cluster 10.0.0.10 10.0.0.11 10.0.0.12

# Create with specific version
ceph-hub --version 18.2.7 create stable-cluster 10.0.0.10 10.0.0.11

# Create with custom credentials
ceph-hub --dashboard-user admin --dashboard-pass secret123 \
         create secure-cluster 10.0.0.10 10.0.0.11 10.0.0.12

# Create with password-based SSH (insecure)
ceph-hub --password "mypass" create quick-cluster 10.0.0.10
```

**What it does:**
1. Sets up SSH keys on all hosts
2. Bootstraps Ceph on first host
3. Adds remaining hosts to cluster
4. Applies services (monitors, managers, OSDs)
5. Configures dashboard with credentials
6. Registers cluster in Hub inventory

---

#### `create-from-spec`

Create a cluster from a YAML specification file.

**Syntax:**
```bash
ceph-hub create-from-spec <cluster-name> <spec-path> [extra-args...]
```

**Examples:**
```bash
# Create from spec file
ceph-hub create-from-spec infra-cluster /path/to/cluster-spec.yaml

# Create with custom credentials
ceph-hub --dashboard-user operator --dashboard-pass pass123 \
         create-from-spec production /etc/ceph-hub/prod-spec.yaml

# Create with specific Ceph version
ceph-hub --version 19.2.3 create-from-spec test-cluster ./test-spec.yaml
```

**Spec file format:**
```yaml
service_type: host
addr: 10.0.0.10
hostname: node1
---
service_type: host
addr: 10.0.0.11
hostname: node2
---
service_type: mon
placement:
  hosts:
    - node1
    - node2
```

---

#### `import-cluster`

Import an existing running Ceph cluster into Hub management.

**Syntax:**
```bash
ceph-hub import-cluster <cluster-name> <mgr-ip1> [mgr-ip2] ...
```

**Examples:**
```bash
# Import single-manager cluster
ceph-hub import-cluster legacy-cluster 10.0.0.50

# Import with multiple manager IPs (for failover)
ceph-hub import-cluster ha-cluster 10.0.0.50 10.0.0.51 10.0.0.52

# Import with SSH password
ceph-hub --password "pass" import-cluster remote-cluster 192.168.1.100
```

**What it does:**
1. Connects to specified manager nodes
2. Retrieves cluster configuration
3. Stores connection details in inventory
4. Sets up monitoring for the cluster

---

#### `delete`

Completely remove a cluster and clean up resources.

**Syntax:**
```bash
ceph-hub delete <cluster-name>
```

**Examples:**
```bash
# Delete cluster (prompts for confirmation)
ceph-hub delete old-cluster

# Delete will remove:
# - All Ceph services from nodes
# - Containers and packages
# - Configuration files
# - Hub inventory entry
# - Hub credentials
```

**⚠️ Warning:** This is destructive! Data on OSDs remains intact unless you manually run `deep-clean-disks.sh`.

---

### Host Management

#### `setup-host`

Prepare a new host for Ceph deployment (SSH keys, dependencies).

**Syntax:**
```bash
ceph-hub setup-host <host-ip-or-name> [password]
```

**Examples:**
```bash
# Setup host (will prompt for password)
ceph-hub setup-host 10.0.0.20

# Setup with inline password (insecure)
ceph-hub --password "mypass" setup-host 10.0.0.20

# Setup host by hostname
ceph-hub setup-host node5.example.com
```

**What it does:**
1. Copies SSH public key to host
2. Installs dependencies (curl, wget, lvm2, podman)
3. Configures network and firewall
4. Prepares system for Ceph

---

#### `add-host`

Add a new host to an existing cluster.

**Syntax:**
```bash
ceph-hub add-host <cluster-name> <new-host-ip>
```

**Examples:**
```bash
# Add host to cluster
ceph-hub add-host prod-cluster 10.0.0.25

# Add with password-based SSH
ceph-hub --password "pass" add-host prod-cluster 10.0.0.25
```

**What it does:**
1. Runs `setup-host` on new node
2. Adds node to cluster orchestrator
3. Applies role labels
4. Makes node available for service deployment

---

#### `rm-host`

Remove a host from a cluster.

**Syntax:**
```bash
ceph-hub rm-host <cluster-name> <host-name> [--offline] [--force]
```

**Flags:**
- `--offline`: Skip drain operations (for unreachable hosts)
- `--force`: Force removal even if host is offline

**Examples:**
```bash
# Remove host gracefully (drains data first)
ceph-hub rm-host prod-cluster node5

# Remove offline host
ceph-hub rm-host prod-cluster failed-node --offline

# Force removal
ceph-hub rm-host prod-cluster stuck-node --force

# Remove offline host with force
ceph-hub rm-host prod-cluster dead-node --offline --force
```

---

#### `apply-service`

Deploy specific services to a host.

**Syntax:**
```bash
ceph-hub apply-service <cluster-name> <host-name> <service1> [service2] ...
```

**Available services:** `mon`, `mgr`, `osd`, `mds`, `rgw`, `nfs`

**Examples:**
```bash
# Add monitor to host
ceph-hub apply-service prod-cluster node4 mon

# Add monitor and manager
ceph-hub apply-service prod-cluster node4 mon mgr

# Add OSD service
ceph-hub apply-service prod-cluster node5 osd

# Add RGW (object gateway)
ceph-hub apply-service prod-cluster node6 rgw
```

---

### Credentials Management

#### `set-credential`

Store or update dashboard credentials for a cluster.

**Syntax:**
```bash
ceph-hub set-credential <cluster-name> <username> <password>
```

**Examples:**
```bash
# Store credentials for cluster
ceph-hub set-credential prod-cluster admin secret123

# Update password
ceph-hub set-credential prod-cluster admin newpassword

# Set credentials for imported cluster
ceph-hub set-credential legacy-cluster operator mypass
```

**Note:** Required for Hub to access cluster dashboards and APIs.

---

### Monitoring & Status

#### `list`

Show formatted status of all managed clusters.

**Syntax:**
```bash
ceph-hub list
```

**Example output:**
```
CLUSTER NAME       MANAGER IPS              STATUS
prod-cluster       10.0.0.10,10.0.0.11     HEALTHY
dev-cluster        10.0.0.20               WARNING
test-cluster       10.0.0.30,10.0.0.31     HEALTHY
```

---

#### `list-simple`

Show simple list of cluster names (for scripts).

**Syntax:**
```bash
ceph-hub list-simple
```

**Example output:**
```
prod-cluster
dev-cluster
test-cluster
```

**Use case:** Perfect for scripting and automation.

---

#### `overview`

Get detailed JSON status for a single cluster.

**Syntax:**
```bash
ceph-hub overview <cluster-name>
```

**Examples:**
```bash
# Get cluster overview
ceph-hub overview prod-cluster

# Parse with jq
ceph-hub overview prod-cluster | jq '.health.status'

# Get capacity info
ceph-hub overview prod-cluster | jq '.df'
```

**Output:** JSON with health, capacity, OSD status, pools, etc.

---

#### `overview-all`

Get combined JSON status for ALL clusters (from 30s cache).

**Syntax:**
```bash
ceph-hub overview-all
```

**Examples:**
```bash
# Get all clusters status
ceph-hub overview-all

# Count clusters
ceph-hub overview-all | jq 'length'

# Get all cluster names
ceph-hub overview-all | jq '.[].cluster_name'

# Find unhealthy clusters
ceph-hub overview-all | jq '.[] | select(.health.status != "HEALTH_OK")'
```

**Note:** Data is cached and updates every 30 seconds via systemd timer.

---

### Direct Ceph Commands

Run any Ceph command directly on a managed cluster.

**Syntax:**
```bash
ceph-hub <cluster-name> <ceph-command...>
```

**Examples:**
```bash
# Check cluster health
ceph-hub prod-cluster ceph -s

# List OSDs
ceph-hub prod-cluster ceph osd tree

# Get detailed status
ceph-hub prod-cluster ceph health detail

# List pools
ceph-hub prod-cluster ceph osd pool ls

# Get
 mon status
ceph-hub prod-cluster ceph mon stat

# Check OSD usage
ceph-hub prod-cluster ceph osd df

# Get cluster configuration
ceph-hub prod-cluster ceph config dump

# Run rados commands
ceph-hub prod-cluster rados df

# Get PG stats
ceph-hub prod-cluster ceph pg stat

# RBD commands
ceph-hub prod-cluster rbd ls
ceph-hub prod-cluster rbd create mypool/myimage --size 10G

# Check services
ceph-hub prod-cluster ceph orch ps

# Get JSON output (quiet mode)
ceph-hub prod-cluster ceph -s json
```

---

## Helper Scripts

These scripts are also available in `/usr/local/bin/` for advanced use:

| Script | Description |
|:-------|:------------|
| `create-cluster-image.sh` | Save cluster config as template |
| `deploy-from-image.sh` | Deploy cluster from template |
| `list-cluster-images.sh` | List available templates |
| `delete-cluster-image.sh` | Remove cluster template |
| `deep-clean-disks.sh` | ⚠️ Wipe all Ceph data from disks |
| `overview-ceph-cluster.sh` | Get single cluster overview |
| `overview-all-clusters.sh` | Get all clusters overview |
| `update-ceph-hub-cache.sh` | Manually refresh cache |
| `auto-configure-cluster-credentials.sh` | Auto-configure dashboard credentials |

---

## Common Workflows

### Create a 3-Node Production Cluster

```bash
# 1. Setup hosts
ceph-hub setup-host 10.0.0.10
ceph-hub setup-host 10.0.0.11
ceph-hub setup-host 10.0.0.12

# 2. Create cluster
ceph-hub --dashboard-user admin --dashboard-pass secure123 \
         --version 19.2.3 \
         create prod-cluster 10.0.0.10 10.0.0.11 10.0.0.12

# 3. Verify
ceph-hub list
ceph-hub prod-cluster ceph -s
```

### Add Node to Existing Cluster

```bash
# 1. Setup new host
ceph-hub setup-host 10.0.0.13

# 2. Add to cluster
ceph-hub add-host prod-cluster 10.0.0.13

# 3. Deploy services
ceph-hub apply-service prod-cluster node4 mon mgr osd

# 4. Verify
ceph-hub prod-cluster ceph osd tree
```

### Import External Cluster

```bash
# 1. Import cluster
ceph-hub import-cluster legacy-cluster 192.168.1.100

# 2. Set credentials
ceph-hub set-credential legacy-cluster admin password123

# 3. Verify monitoring
ceph-hub overview legacy-cluster
```

### Monitor All Clusters

```bash
# Real-time status
watch -n 5 'ceph-hub list'

# Get JSON metrics
ceph-hub overview-all | jq '.'

# Check specific cluster health
ceph-hub overview prod-cluster | jq '.health'
```

---

## Environment Variables

These are exported by global flags:

| Variable | Set By | Used By |
|:---------|:-------|:--------|
| `HUB_PASSWORD` | `--password` | SSH operations |
| `HUB_DASHBOARD_USER` | `--dashboard-user` | Cluster creation |
| `HUB_DASHBOARD_PASS` | `--dashboard-pass` | Cluster creation |
| `HUB_CEPH_VERSION` | `--version` | Cluster creation |
| `HUB_CEPH_IMAGE` | `--image` | Cluster creation |

---

## Configuration Files

| File | Purpose |
|:-----|:--------|
| `/root/.ceph-hub-inventory` | List of managed clusters and their manager IPs |
| `/root/.ceph-hub-credentials` | Stored dashboard credentials (chmod 600) |
| `/root/.ssh/id_rsa` | SSH key used for cluster access |

---

## Exit Codes

| Code | Meaning |
|:-----|:--------|
| `0` | Success |
| `1` | Error (missing arguments, connection failure, etc.) |

---

## Tips

1. **Always setup hosts first** before creating clusters
2. **Use `--version`** to pin Ceph version for production
3. **Store credentials** immediately after importing clusters
4. **Use `overview-all`** for fast monitoring (cached data)
5. **Avoid `--password` flag** in production (use SSH keys)
6. **Run `list` regularly** to check cluster health
7. **Use JSON output** with `jq` for automation

---

## Getting Help

```bash
# Show main help
ceph-hub --help
ceph-hub -h

# Show help for any command
ceph-hub create --help
```
