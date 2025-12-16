# Ceph Hub - User Guide

**Complete Setup and Usage Guide for Multi-Cluster Ceph Management**

## Table of Contents

1. [Introduction](#introduction)
2. [System Requirements](#system-requirements)
3. [Installation & Setup](#installation--setup)
4. [First Time Configuration](#first-time-configuration)
5. [Dashboard Overview](#dashboard-overview)
6. [Managing Clusters](#managing-clusters)
7. [Creating New Clusters](#creating-new-clusters)
8. [Importing Existing Clusters](#importing-existing-clusters)
9. [Cluster Templates (Images)](#cluster-templates-images)
10. [Using the Terminal](#using-the-terminal)
11. [Monitoring & Metrics](#monitoring--metrics)
12. [Troubleshooting](#troubleshooting)
13. [Advanced Usage](#advanced-usage)
14. [CLI Reference](#cli-reference)

---

## 1. Introduction

### What is Ceph Hub?

Ceph Hub is a centralized management platform for multiple Ceph storage clusters. It provides:

- **Unified Dashboard:** Monitor all your Ceph clusters from a single interface
- **Cluster Provisioning:** Create new clusters with automated setup
- **Template System:** Save and reuse cluster configurations
- **Real-time Monitoring:** Live metrics, graphs, and health status
- **Integrated Terminal:** Execute commands across clusters
- **Multi-Cluster View:** Compare performance and capacity across deployments

### Use Cases

- **Multi-Site Operations:** Manage Ceph clusters across different data centers
- **Development/Testing:** Quickly spin up test clusters with predefined configurations
- **Service Providers:** Offer managed Ceph storage with centralized oversight
- **Large Deployments:** Monitor and manage dozens of clusters from one hub

---

## 2. System Requirements

### Hub Node Requirements

**Minimum:**
- CPU: 4 cores
- RAM: 8 GB
- Disk: 50 GB (for OS + application)
- OS: Rocky Linux 9 / AlmaLinux 9 / RHEL 9 / Ubuntu 22.04

**Recommended:**
- CPU: 8+ cores
- RAM: 16 GB
- Disk: 100 GB SSD
- Network: 10 Gbps to Ceph cluster network

### Ceph Cluster Node Requirements

**Each node should have:**
- CPU: 4+ cores
- RAM: 8+ GB
- Disk: At least one empty disk for OSDs
- OS: Rocky Linux 9 / AlmaLinux 9 / RHEL 9
- Network: Accessible from Hub node

### Network Requirements

- Hub node must have SSH access (port 22) to all Ceph nodes
- Hub node must reach Ceph Dashboard (port 8443) on manager nodes
- Firewall rules for:
  - SSH: 22
  - Ceph Dashboard: 8443
  - Ceph Monitor: 3300, 6789
  - Ceph Manager: 6800-7300
  - Ceph OSD: 6800-7300

### Software Requirements

**On Hub Node:**
- Node.js 18+
- npm
- Docker or Podman
- Redis (for caching)
- Git
- curl, jq, sshpass

**On Ceph Nodes:**
- cephadm (installed automatically)
- Docker or Podman
- Python 3.6+

---

## 3. Installation & Setup

### Quick Install (Automated)

```bash
# 1. Clone the repository
cd /root
git clone https://github.com/Mayur4517/Ceph-hub-Dashboard.git ceph-hub
cd ceph-hub

# 2. Run setup script
chmod +x setup.sh
./setup.sh

# 3. Start the application
cd backend
node index.js
```

### Manual Installation

#### Step 1: Install Node.js

```bash
# Rocky Linux / AlmaLinux / RHEL
curl -sL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo dnf install -y nodejs

# Ubuntu
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify
node --version  # Should show v18.x or higher
npm --version
```

#### Step 2: Install Redis

```bash
# Rocky Linux / AlmaLinux / RHEL
sudo dnf install -y redis
sudo systemctl enable --now redis

# Or use Docker/Podman
podman run -d --name ceph-hub-redis \
  -p 6379:6379 \
  --restart=always \
  redis:latest
```

#### Step 3: Install Dependencies

```bash
# Install system packages
sudo dnf install -y git curl jq sshpass docker

# Start Docker/Podman
sudo systemctl enable --now docker

# Or for Podman
sudo systemctl enable --now podman
```

#### Step 4: Clone and Build

```bash
# Clone repository
cd /root
git clone https://github.com/Mayur4517/Ceph-hub-Dashboard.git ceph-hub
cd ceph-hub

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies and build
cd ../frontend
npm install
npm run build

# Verify build
ls -la dist/  # Should show index.html and assets/
```

#### Step 5: Install Scripts

```bash
# Make scripts executable
cd /root/ceph-hub/scripts
chmod +x *.sh ceph-hub

# Create symlinks in /usr/local/bin
for script in *.sh ceph-hub; do
    ln -sf /root/ceph-hub/scripts/$script /usr/local/bin/
done

# Verify
ceph-hub --help
```

#### Step 6: Setup Cache Updater

```bash
# Add cron jobs for cache updates (every 30 seconds)
crontab -e

# Add these lines:
* * * * * /usr/local/bin/update-ceph-hub-cache.sh >> /var/log/ceph-hub-cache.log 2>&1
* * * * * sleep 30; /usr/local/bin/update-ceph-hub-cache.sh >> /var/log/ceph-hub-cache.log 2>&1
```

#### Step 7: Configure Firewall

```bash
# Open port 4000 for backend
sudo firewall-cmd --permanent --add-port=4000/tcp
sudo firewall-cmd --reload

# Or for iptables
sudo iptables -I INPUT -p tcp --dport 4000 -j ACCEPT
sudo service iptables save
```

#### Step 8: Start Backend

```bash
cd /root/ceph-hub/backend

# Run in foreground (for testing)
node index.js

# Or run in background
nohup node index.js > /tmp/ceph-hub-backend.log 2>&1 &

# Check logs
tail -f /tmp/ceph-hub-backend.log
```

### Systemd Service (Production)

Create `/etc/systemd/system/ceph-hub.service`:

```ini
[Unit]
Description=Ceph Hub Backend Service
After=network.target redis.service

[Service]
Type=simple
User=root
WorkingDirectory=/root/ceph-hub/backend
ExecStart=/usr/bin/node index.js
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal
Environment=NODE_ENV=production
Environment=PORT=4000

[Install]
WantedBy=multi-user.target
```

Enable and start:

```bash
sudo systemctl daemon-reload
sudo systemctl enable ceph-hub
sudo systemctl start ceph-hub
sudo systemctl status ceph-hub
```

### Access the Dashboard

Open browser and navigate to:

```
http://<hub-node-ip>:4000
```

---

## 4. First Time Configuration

### Initial Setup Checklist

1. **SSH Keys:** Ensure hub node can SSH to all Ceph nodes
2. **Inventory File:** Located at `/root/.ceph-hub-inventory`
3. **Credentials File:** Located at `/root/.ceph-hub-credentials`
4. **Docker Image:** Pull Ceph image: `docker pull mayur4517/ceph-hub`

### SSH Key Setup

```bash
# Generate SSH key (if not exists)
ssh-keygen -t rsa -b 4096 -N "" -f ~/.ssh/id_rsa

# Copy to Ceph nodes
for node in node1 node2 node3; do
    ssh-copy-id root@$node
done

# Test connectivity
ssh root@node1 "echo SSH works"
```

### Prepare Ceph Nodes

Run this on each Ceph node:

```bash
# Install required packages
sudo dnf install -y docker python3 chrony

# Start services
sudo systemctl enable --now docker chronyd

# Disable SELinux (or configure policies)
sudo setenforce 0
sudo sed -i 's/SELINUX=enforcing/SELINUX=permissive/' /etc/selinux/config

# Configure firewall
sudo firewall-cmd --permanent --add-service=ceph
sudo firewall-cmd --permanent --add-service=ceph-mon
sudo firewall-cmd --reload
```

---

## 5. Dashboard Overview

### Navigation

The dashboard has four main tabs:

1. **Dashboard** - Multi-cluster monitoring view
2. **Clusters** - Individual cluster management
3. **Provision** - Create/import clusters and manage templates
4. **Terminal** - Integrated command-line interface

### Dashboard Tab Features

#### Overview Cards

- **Total Clusters:** Number of registered clusters
- **Online Clusters:** Healthy and reachable clusters
- **Offline Clusters:** Unreachable or error state
- **Total Capacity:** Combined storage across all clusters
- **Used Capacity:** Total used space
- **Total Pools:** Sum of pools across clusters
- **Total Hosts:** Count of all Ceph nodes

#### Time-Series Graphs

- **Capacity Trend:** Storage usage over time
- **Cluster Health:** Status distribution (pie chart)
- **Performance Metrics:** IOPS and throughput
- **Resource Utilization:** CPU, memory, network (if Prometheus enabled)

#### Time Range Selection

Use the dropdown to change graph timeframes:
- 5 minutes
- 15 minutes
- 1 hour (default)
- 6 hours
- 24 hours

#### Auto-Refresh

Dashboard automatically refreshes every 30 seconds. Click the refresh icon for manual update.

---

## 6. Managing Clusters

### Viewing Cluster List

Navigate to **Clusters** tab to see all registered clusters.

#### Cluster Card Information

Each card shows:
- Cluster name
- Health status (color-coded)
- Total capacity
- Used / Available space
- Number of OSDs (up/total)
- Number of pools
- Number of hosts

#### Health Status Colors

- **Green (HEALTH_OK):** Cluster is healthy
- **Yellow (HEALTH_WARN):** Warnings present, but functional
- **Red (HEALTH_ERR):** Critical errors, attention needed
- **Gray:** Cluster unreachable or offline

### Viewing Cluster Details

Click **View Details** on any cluster card to see:

1. **Overview Tab:**
   - Health status and checks
   - Storage statistics
   - PG (Placement Group) summary
   - Performance metrics

2. **Pools Tab:**
   - List of all pools
   - Replication size
   - PG count
   - Usage statistics

3. **OSDs Tab:**
   - OSD status (up/down, in/out)
   - Device information
   - Usage per OSD
   - OSD tree view

4. **Hosts Tab:**
   - Node list
   - Services running on each node
   - System information

5. **Services Tab:**
   - Mon, MGR, OSD, MDS, RGW services
   - Service placement
   - Status

### Cluster Operations

#### Update Credentials

If dashboard password changed:

1. Click **Update Credentials** button
2. Enter new username/password
3. Click **Save**
4. Hub will re-authenticate automatically

#### Delete Cluster

**Warning:** This destroys the cluster completely!

1. Click **Delete Cluster** button
2. Check **Clean Disks** if you want to wipe all data
3. Type cluster name to confirm
4. Click **Confirm Delete**

Deletion process:
- Stops all Ceph services
- Removes Ceph packages
- Optionally wipes disks (if checked)
- Removes from inventory
- Deletes cached credentials

---

## 7. Creating New Clusters

### Using the Creation Wizard

Navigate to **Provision** → **Create New Cluster**

#### Step 1: Basic Configuration

- **Cluster Name:** Unique identifier (lowercase, no spaces)
- **Ceph Version:** Select from dropdown (quincy, reef, squid, etc.)
- **Number of Nodes:** Minimum 1, recommended 3+

#### Step 2: Node Configuration

- **Enter Node IPs:** One per line or comma-separated
  ```
  10.0.0.1
  10.0.0.2
  10.0.0.3
  ```
- **Root Password:** Used for SSH setup (if keys not configured)

#### Step 3: Network Configuration

- **Network Mode:**
  - **Host Network:** Use node's primary network (recommended)
  - **Custom:** Specify public/cluster networks

- **Public Network:** Client-facing network (e.g., 10.0.0.0/24)
- **Cluster Network:** Backend replication network (optional)

#### Step 4: Dashboard Configuration

- **Dashboard User:** Default is `admin`
- **Dashboard Password:** Set a strong password

#### Step 5: Service Selection

**RGW (RADOS Gateway):**
- Enable for S3/Swift object storage
- Set replica count

**MDS (Metadata Server):**
- Enable for CephFS filesystem
- Specify standby count

**Monitoring:**
- Enable Prometheus + Grafana
- Includes node-exporter and alertmanager

#### Step 6: Review and Create

- Review all settings
- Click **Create Cluster**
- Monitor progress in real-time

### Creation Process

Watch live output as the cluster is provisioned:

```
--- [0/6] Checking if hosts are setup...
Host 10.0.0.1 is already setup (SSH accessible).
--- [1/6] Installing cephadm on all hosts...
Cephadm installed on all hosts.
--- [2/6] Preparing bootstrap node: 10.0.0.1
Bootstrap node is ready.
--- [3/6] Generating new FSID for my-cluster
New FSID: 12345678-1234-1234-1234-123456789abc
--- [4/6] Build Bootstrap Command
Setting initial dashboard user.
Setting initial dashboard password.
--- [5/6] Bootstrapping cluster on 10.0.0.1...
Creating directory /etc/ceph for cluster.conf
Verifying podman|docker is present...
```

Process takes 10-15 minutes depending on cluster size.

### Post-Creation

After successful creation:
1. Cluster appears in **Clusters** tab
2. Dashboard credentials are saved
3. Health monitoring begins automatically
4. Access cluster dashboard at `https://<node-ip>:8443`

---

## 8. Importing Existing Clusters

### When to Import

Use import when you have:
- Manually created Ceph cluster
- Cluster created outside Ceph Hub
- Cluster from another management tool
- Existing production cluster to monitor

### Import Wizard

Navigate to **Provision** → **Import Existing Cluster**

#### Step 1: Cluster Information

- **Cluster Name:** Choose a name for identification
- **Manager IPs:** One or more manager node IPs
  ```
  192.168.1.10,192.168.1.11
  ```

#### Step 2: Dashboard Credentials

- **Username:** Ceph Dashboard username (usually `admin`)
- **Password:** Dashboard password

#### Step 3: Validation

Import wizard will:
1. Test connectivity to manager node
2. Verify dashboard accessibility (port 8443)
3. Authenticate with provided credentials
4. Fetch cluster FSID and basic info

#### Step 4: Confirmation

- Review detected cluster details
- Click **Import Cluster**

### Import Process

```bash
# Behind the scenes, import script:
1. Tests HTTPS connection to dashboard
2. Requests authentication token
3. Fetches cluster overview
4. Adds to /root/.ceph-hub-inventory
5. Saves credentials to /root/.ceph-hub-credentials
6. Caches token for future use
```

### Post-Import

Imported cluster is immediately available:
- Appears in cluster list
- Monitoring begins
- All management features enabled
- No changes made to cluster itself

---

## 9. Cluster Templates (Images)

### What are Cluster Images?

Cluster images are reusable templates that store:
- Ceph version
- Node count
- Network configuration
- Service selections (RGW, MDS, monitoring)
- Optional: Complete cluster specification (YAML)

### Creating a Template

Navigate to **Provision** → **Cluster Images** → **Create Image**

#### Option 1: Configuration-Based Template

**Step 1: Image Name**
- Choose descriptive name (e.g., "3-node-reef-with-rgw")

**Step 2: Configuration**
- Ceph Version: reef
- Number of Nodes: 3
- Network Mode: host

**Step 3-7: Services**
- Select desired services
- Configure replicas
- Set placements

**Result:** Lightweight template with configuration only

#### Option 2: Specification File Template

**Step 1: Upload Spec File**
- Check "Create from Specification File (YAML)"
- Drag & drop YAML file OR paste content
- Node count auto-detected from spec

**Spec File Format:**
```yaml
service_type: host
addr: 10.0.0.1
hostname: node1
---
service_type: host
addr: 10.0.0.2
hostname: node2
---
service_type: host
addr: 10.0.0.3
hostname: node3
---
service_type: mon
placement:
  hosts:
    - node1
    - node2
    - node3
---
service_type: mgr
placement:
  hosts:
    - node1
    - node2
---
service_type: osd
service_id: all-available-devices
placement:
  hosts:
    - node1
    - node2
    - node3
spec:
  data_devices:
    all: true
```

**Result:** Complete template with exact placement

### Viewing Templates

Cluster Images page shows all saved templates:
- Template name
- Ceph version
- Node count
- Services included
- Creation date
- Actions (Deploy, Delete)

### Deploying from Template

**Method 1: Without Spec File**

1. Click **Deploy** on template card
2. Enter target cluster name
3. Provide node IPs (must match template node count)
4. Enter root password
5. Click **Deploy**

**Method 2: With Spec File**

1. Click **Deploy** on spec-based template
2. Enter target cluster name
3. Enter root password (IPs read from spec automatically)
4. Click **Deploy**

### Spec File Deployment

When spec file is included:
1. Hub extracts IPs from spec using regex
2. Validates node count matches
3. Deploys cluster exactly as specified
4. All service placements preserved

---

## 10. Using the Terminal

### Accessing Terminal

Navigate to **Terminal** tab to access integrated shell.

### Terminal Features

- **Full Shell:** Bash with all system commands
- **Real-time I/O:** Live command output
- **Persistent Session:** Session persists until disconnected
- **Resize Support:** Automatically adjusts to window size
- **Copy/Paste:** Ctrl+Shift+C/V support

### ceph-hub CLI Commands

The terminal provides `ceph-hub` wrapper for cluster operations:

#### List Clusters
```bash
ceph-hub list
```

Output:
```
Registered Ceph Clusters:
- prod-cluster (IPs: 192.168.1.10, 192.168.1.11, 192.168.1.12)
- dev-cluster (IPs: 10.0.0.1, 10.0.0.2)
- test-cluster (IPs: 10.10.10.1)
```

#### Create Cluster
```bash
ceph-hub create my-cluster 10.0.0.1 10.0.0.2 10.0.0.3
```

With options:
```bash
HUB_DASHBOARD_USER=admin \
HUB_DASHBOARD_PASS=MySecure123 \
HUB_PASSWORD=root_pass \
ceph-hub create my-cluster 10.0.0.1 10.0.0.2
```

#### Import Cluster
```bash
ceph-hub import prod-cluster 192.168.1.10,192.168.1.11
```

Then enter credentials when prompted.

#### Delete Cluster
```bash
# Delete cluster, keep disks
ceph-hub delete my-cluster

# Delete cluster and wipe disks
ceph-hub delete my-cluster --clean-disks
```

#### Pass-Through Commands

Execute Ceph commands on specific cluster:

```bash
# Check cluster status
ceph-hub my-cluster ceph -s

# View OSD tree
ceph-hub my-cluster ceph osd tree

# Check health details
ceph-hub my-cluster ceph health detail

# List pools
ceph-hub my-cluster ceph osd lspools

# Create pool
ceph-hub my-cluster ceph osd pool create mypool 128

# View cluster configuration
ceph-hub my-cluster ceph config dump
```

#### Advanced Operations

```bash
# Add host to cluster
ceph-hub add-host my-cluster 10.0.0.4

# Remove host from cluster
ceph-hub remove-host my-cluster node4

# Apply service to host
ceph-hub apply-service my-cluster osd node3

# View cluster images
ceph-hub list-images

# Create cluster from image
ceph-hub deploy-image my-template new-cluster 10.0.0.5 10.0.0.6
```

---

## 11. Monitoring & Metrics

### Real-Time Monitoring

Dashboard provides live monitoring with:
- 30-second auto-refresh
- Cached data for fast loading
- Historical time-series graphs
- Multi-cluster aggregation

### Available Metrics

#### Storage Metrics
- **Total Capacity:** Combined raw storage
- **Used Space:** Actual data stored
- **Available Space:** Free capacity
- **Usage Percentage:** Utilization ratio

#### Performance Metrics
- **IOPS:** Input/Output operations per second
- **Throughput:** MB/s read + write
- **Latency:** Response time (if Prometheus enabled)

#### Health Metrics
- **Cluster Status:** OK / WARN / ERR
- **OSD Status:** Up/Down, In/Out counts
- **PG States:** Active, clean, degraded, etc.
- **Mon Quorum:** Monitor consensus status

### Prometheus Integration

If monitoring is enabled on cluster:

#### Accessing Prometheus

```
http://<ceph-node>:9095
```

#### Available Exporters

- **Ceph Exporter:** Cluster-level metrics
- **Node Exporter:** Host-level metrics (CPU, RAM, disk, network)
- **Alertmanager:** Alert routing and notifications

#### Grafana Dashboards

```
http://<ceph-node>:3000
Default credentials: admin/admin
```

Pre-installed dashboards:
- Ceph Cluster Overview
- Ceph OSD Performance
- Ceph Pools
- Node Exporter Full

### Alerts and Notifications

#### Health Checks

Dashboard shows active health checks:
- **HEALTH_WARN:** Yellow warnings
- **HEALTH_ERR:** Red errors

Click on health status to see details.

#### Example Warnings
- OSDs near full
- Clock skew detected
- Slow requests
- PGs degraded

#### Example Errors
- OSDs down
- Monitors down
- Data unavailable
- Filesystem corrupt

---

## 12. Troubleshooting

### Common Issues

#### 1. Cannot Connect to Cluster

**Symptoms:**
- Cluster shows "offline" or "unreachable"
- Error: "Failed to fetch overview"

**Solutions:**
```bash
# Test network connectivity
ping <cluster-manager-ip>

# Test dashboard access
curl -k https://<manager-ip>:8443

# Check firewall
sudo firewall-cmd --list-all

# Verify credentials
cat /root/.ceph-hub-credentials | grep cluster-name

# Test authentication manually
curl -k -X POST https://<manager-ip>:8443/api/auth \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"your-pass"}'
```

#### 2. Token Expired Errors

**Symptoms:**
- Error: "Authentication failed"
- 401 Unauthorized responses

**Solutions:**
```bash
# Delete cached token
rm /tmp/ceph-hub-tokens/<cluster-name>.token

# Refresh credentials
ceph-hub update-credentials <cluster-name>

# Or use backend API
curl -X PUT http://localhost:4000/api/clusters/<cluster-name>/credentials \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"new-pass"}'
```

#### 3. Dashboard Not Loading

**Symptoms:**
- Blank page or loading forever
- Console errors in browser

**Solutions:**
```bash
# Check backend is running
ps aux | grep "node index.js"

# Check backend logs
tail -f /tmp/ceph-hub-backend.log

# Verify frontend build
ls -la /root/ceph-hub/frontend/dist/

# Rebuild frontend if needed
cd /root/ceph-hub/frontend
npm run build

# Restart backend
pkill -f "node index.js"
cd /root/ceph-hub/backend
node index.js
```

#### 4. Cluster Creation Fails

**Symptoms:**
- Creation hangs or errors
- "Bootstrap failed" message

**Solutions:**
```bash
# Check SSH connectivity
ssh root@<node-ip> "echo test"

# Verify cephadm
ssh root@<node-ip> "which cephadm"

# Check Docker/Podman
ssh root@<node-ip> "docker ps"  # or podman ps

# View full logs
tail -f /var/log/ceph-hub-create.log

# Manually run creation script
/usr/local/bin/create-ceph-cluster.sh test-cluster 10.0.0.1
```

#### 5. Cache Not Updating

**Symptoms:**
- Dashboard shows stale data
- Metrics not refreshing

**Solutions:**
```bash
# Check Redis
podman ps | grep redis
# or
systemctl status redis

# Test Redis connectivity
podman exec -it ceph-hub-redis redis-cli ping
# Should return: PONG

# Check cache update cron
crontab -l | grep update-ceph-hub-cache

# Manually update cache
/usr/local/bin/update-ceph-hub-cache.sh

# Check cache content
podman exec -it ceph-hub-redis redis-cli GET ceph-hub:cache:all-clusters
```

### Log Locations

```bash
# Backend logs
/tmp/ceph-hub-backend.log

# Cache update logs
/var/log/ceph-hub-cache.log

# Cron logs
/var/log/cron

# System journal (if systemd service)
sudo journalctl -u ceph-hub -f

# Ceph cluster logs (on Ceph nodes)
/var/log/ceph/<fsid>/
```

### Debug Mode

Enable verbose logging:

```bash
# Backend
NODE_ENV=development DEBUG=* node index.js

# Scripts
bash -x /usr/local/bin/create-ceph-cluster.sh my-cluster 10.0.0.1
```

---

## 13. Advanced Usage

### Custom Ceph Versions

Use specific Ceph versions by setting Docker image:

```bash
# Edit script or set environment variable
HUB_CEPH_IMAGE="quay.io/ceph/ceph:v18.2.0" \
ceph-hub create custom-cluster 10.0.0.1
```

### Multi-Network Setup

Configure separate public and cluster networks:

```bash
# In creation wizard, select "Custom" network mode
Public Network: 10.0.0.0/24
Cluster Network: 10.10.0.0/24
```

Or in spec file:
```yaml
service_type: mon
placement:
  hosts:
    - node1
networks:
  - 10.0.0.0/24
---
service_type: osd
spec:
  data_devices:
    all: true
networks:
  public_network: 10.0.0.0/24
  cluster_network: 10.10.0.0/24
```

### Custom Service Placement

Use labels for precise service placement:

```bash
# Label hosts
ceph-hub my-cluster ceph orch host label add node1 mon
ceph-hub my-cluster ceph orch host label add node1 mgr
ceph-hub my-cluster ceph orch host label add node2 rgw

# Deploy with label placement
ceph-hub my-cluster ceph orch apply rgw default --placement="label:rgw count:2"
```

### Backup and Restore

#### Backup Hub Configuration

```bash
# Backup inventory and credentials
tar -czf ceph-hub-backup-$(date +%Y%m%d).tar.gz \
  /root/.ceph-hub-inventory \
  /root/.ceph-hub-credentials \
  /var/lib/ceph-hub/cluster-images/
```

#### Restore Configuration

```bash
# Extract backup
tar -xzf ceph-hub-backup-20251216.tar.gz -C /

# Restart backend
systemctl restart ceph-hub
```

### High Availability Setup

For production, run multiple hub nodes:

```bash
# Node 1: Primary hub
# Node 2: Secondary hub (read-only)

# Use load balancer to distribute traffic
# Share inventory/credentials via NFS or sync script
```

### API Integration

Use REST API programmatically:

```python
import requests

# List clusters
response = requests.get('http://hub:4000/api/clusters')
clusters = response.json()

# Get cluster overview
response = requests.get('http://hub:4000/api/clusters/my-cluster/overview')
overview = response.json()

# Create cluster (streaming)
response = requests.post(
    'http://hub:4000/api/clusters',
    json={
        'name': 'new-cluster',
        'hosts': ['10.0.0.1', '10.0.0.2'],
        'dashboardUser': 'admin',
        'dashboardPass': 'secret',
        'password': 'root-pass'
    },
    stream=True
)

for line in response.iter_lines():
    if line:
        print(line.decode('utf-8'))
```

---

## 14. CLI Reference

### ceph-hub Commands

#### Cluster Management

```bash
# List all clusters
ceph-hub list

# Create new cluster
ceph-hub create <name> <ip1> [ip2] [ip3]...

# Import existing cluster
ceph-hub import <name> <mgr-ip1>[,mgr-ip2]

# Delete cluster
ceph-hub delete <name> [--clean-disks]

# Update credentials
ceph-hub update-credentials <name>
```

#### Host Management

```bash
# Add host to cluster
ceph-hub add-host <cluster> <host-ip>

# Remove host from cluster
ceph-hub remove-host <cluster> <host-name>

# Setup host (SSH keys, packages)
ceph-hub setup-host <host-ip>
```

#### Service Management

```bash
# Apply service to host
ceph-hub apply-service <cluster> <service> <host>

# Services: mon, mgr, osd, mds, rgw, nfs, iscsi
```

#### Template Management

```bash
# List cluster images
ceph-hub list-images

# Create cluster image
ceph-hub create-image <name> --config <json>

# Deploy from image
ceph-hub deploy-image <image-name> <cluster-name> <ip1> [ip2]...

# Delete image
ceph-hub delete-image <image-name>
```

#### Cluster Pass-Through

```bash
# Execute any Ceph command on cluster
ceph-hub <cluster-name> <command>

# Examples:
ceph-hub my-cluster ceph -s
ceph-hub my-cluster ceph health detail
ceph-hub my-cluster ceph osd tree
ceph-hub my-cluster ceph osd pool create mypool 128
ceph-hub my-cluster ceph fs ls
ceph-hub my-cluster radosgw-admin user list
```

#### Utility Commands

```bash
# Get cluster detail (JSON)
ceph-hub get-detail <cluster-name>

# Get hub overview (all clusters)
ceph-hub get-overview

# Sync credentials from dashboard
ceph-hub sync-credentials <cluster-name>

# Fix authentication issues
ceph-hub fix-auth <cluster-name>

# Update cache manually
ceph-hub update-cache
```

### Environment Variables

```bash
# Custom Ceph version
export HUB_CEPH_VERSION=reef
export HUB_CEPH_IMAGE=quay.io/ceph/ceph:v18.2.0

# Dashboard credentials
export HUB_DASHBOARD_USER=admin
export HUB_DASHBOARD_PASS=MyPassword123

# SSH password (alternative to keys)
export HUB_PASSWORD=root_password

# Custom script directory
export SCRIPT_DIR=/custom/path/to/scripts
```

### Exit Codes

- `0` - Success
- `1` - General error
- `2` - Invalid arguments
- `3` - SSH connection failed
- `4` - Authentication failed
- `5` - Cluster operation failed
- `6` - File not found
- `7` - Permission denied

---

## Best Practices

### Security

1. **Use SSH Keys:** Never rely on password authentication in production
2. **Strong Passwords:** Dashboard passwords should be 16+ characters
3. **Firewall Rules:** Restrict access to Hub dashboard and Ceph dashboard
4. **Regular Updates:** Keep Ceph Hub and Ceph clusters updated
5. **Backup Credentials:** Regularly backup inventory and credentials files

### Performance

1. **Dedicated Hub Node:** Don't run hub on Ceph cluster nodes
2. **Fast Network:** Use 10 Gbps or better for cluster network
3. **SSD for Hub:** Use SSD for hub node OS and Redis
4. **Enable Caching:** Ensure Redis and cache updater are running
5. **Limit Clusters:** For 50+ clusters, consider multiple hub nodes

### Monitoring

1. **Enable Prometheus:** Always enable monitoring for production clusters
2. **Set Alerts:** Configure Alertmanager for critical events
3. **Regular Checks:** Review dashboard daily for warnings
4. **Capacity Planning:** Monitor capacity trends to plan expansion
5. **Log Rotation:** Configure log rotation to prevent disk fill

### Cluster Design

1. **Minimum 3 Nodes:** For production with replication
2. **Odd Number of Mons:** 3 or 5 monitors for quorum
3. **Separate Networks:** Use dedicated network for cluster traffic
4. **Balanced OSDs:** Distribute OSDs evenly across hosts
5. **Plan Growth:** Leave room for expansion (hosts and disks)

---

## Quick Reference Card

### Common Tasks

| Task | Command/Action |
|------|----------------|
| View all clusters | Navigate to **Dashboard** or **Clusters** tab |
| Create new cluster | **Provision** → **Create New Cluster** |
| Import existing | **Provision** → **Import Existing Cluster** |
| Delete cluster | **Clusters** → Select cluster → **Delete** |
| Check health | Dashboard overview cards or cluster detail page |
| View metrics | **Dashboard** tab shows real-time graphs |
| Execute command | **Terminal** → `ceph-hub <cluster> <command>` |
| Create template | **Provision** → **Cluster Images** → **Create** |
| Deploy template | **Cluster Images** → Select template → **Deploy** |

### Port Reference

| Service | Port | Protocol | Purpose |
|---------|------|----------|---------|
| Ceph Hub | 4000 | HTTP | Dashboard and API |
| Ceph Dashboard | 8443 | HTTPS | Ceph web interface |
| SSH | 22 | TCP | Node management |
| Ceph Monitor | 3300, 6789 | TCP | Mon communication |
| Ceph Manager | 6800-7300 | TCP | Mgr services |
| Ceph OSD | 6800-7300 | TCP | OSD communication |
| Redis | 6379 | TCP | Cache backend |
| Prometheus | 9095 | HTTP | Metrics collection |
| Grafana | 3000 | HTTP | Visualization |

### File Locations

| File/Directory | Purpose |
|----------------|---------|
| `/root/.ceph-hub-inventory` | Cluster registry |
| `/root/.ceph-hub-credentials` | Authentication data |
| `/tmp/ceph-hub-tokens/` | Cached API tokens |
| `/var/lib/ceph-hub/cluster-images/` | Cluster templates |
| `/root/ceph-hub/backend/` | Backend source code |
| `/root/ceph-hub/frontend/dist/` | Built frontend |
| `/usr/local/bin/ceph-hub` | CLI wrapper |
| `/tmp/ceph-hub-backend.log` | Backend logs |

---

## Support and Resources

### Documentation

- **Technical Documentation:** `/root/ceph-hub/docs/TECHNICAL_DOCUMENTATION.md`
- **User Guide:** This document
- **Ceph Documentation:** https://docs.ceph.com/

### Community

- **GitHub Repository:** https://github.com/Mayur4517/Ceph-hub-Dashboard
- **Issues:** Report bugs and request features on GitHub
- **Discussions:** Community Q&A on GitHub Discussions

### Getting Help

1. Check this guide and technical documentation
2. Review logs for error messages
3. Search GitHub issues for similar problems
4. Create new issue with detailed information:
   - Ceph Hub version
   - Ceph version
   - Operating system
   - Steps to reproduce
   - Error messages and logs

---

**Congratulations!** You now have complete knowledge of Ceph Hub setup and usage. Happy clustering!
