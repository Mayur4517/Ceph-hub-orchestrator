# Ceph Hub Installation Guide

Welcome! This guide will help you install Ceph Hub - a web-based platform for managing multiple Ceph storage clusters from one central location.

---

## What You'll Get

After installation, you'll have:
- ✅ **Web dashboard** to manage all your Ceph clusters
- ✅ **Real-time monitoring** with Grafana visualizations
- ✅ **Automated cluster creation** with just a few clicks
- ✅ **Command-line tools** for power users
- ✅ **Multi-cluster overview** showing all your infrastructure

---

## Prerequisites

### System Requirements

**Operating System**:
- Ubuntu 20.04 / 22.04 LTS
- Debian 11 / 12
- Red Hat Enterprise Linux 9
- Rocky Linux 9 / AlmaLinux 9

**Hardware** (for the Hub server):
- **CPU**: 4 cores minimum (8+ recommended)
- **RAM**: 8GB minimum (16GB+ recommended for managing many clusters)
- **Storage**: 50GB free disk space
- **Network**: Static IP address with access to all cluster nodes

**Access Requirements**:
- Root (sudo) access to the Hub server
- SSH access to all future cluster nodes
- Open network ports (no firewall blocking between Hub and clusters)

**Important**: You only need one Hub server. It will manage all your Ceph clusters remotely.

---

## Quick Start (3 Commands)

If you're experienced with Linux, here's the fastest way to get started:

```bash
# 1. Clone the repository
git clone https://github.com/Mayur4517/Ceph-hub-Dashboard.git ceph-hub
cd ceph-hub

# 2. Run the automated setup (installs everything)
sudo ./setup.sh

# 3. Start the application
sudo ./deploy.sh deploy
```

That's it! The application will be running at `http://your-server-ip:4000`

> **Default Login**: Username: `admin` | Password: `admin123`

---

## Detailed Installation Steps

The `setup.sh` script performs 11 automated installation steps. Here's what happens:

### Step 1: Installing System Tools

**What it does**: Installs basic command-line tools needed by Ceph Hub

**Packages installed**:
- `curl` - Downloads files from the internet
- `wget` - Alternative download tool
- `git` - Version control system
- `jq` - Processes JSON data
- `sshpass` - Automates SSH password entry
- Plus standard system utilities

**Time**: ~2 minutes  
**Why needed**: These tools help scripts communicate with clusters and process data

---

### Step 2: Installing Node.js

**What it does**: Installs the JavaScript runtime that powers the backend server

**What's installed**:
- Node.js version 20.x (latest stable)
- npm (Node Package Manager) version 10.x

**Time**: ~3 minutes  
**Why needed**: The Ceph Hub backend is written in JavaScript and requires Node.js to run

**Verification**:
```bash
node --version  # Should show v20.x.x
npm --version   # Should show 10.x.x
```

---

### Step 3: Installing Docker

**What it does**: Installs Docker for running containerized services

**What's installed**:
- Docker Engine (container runtime)
- Docker Compose (multi-container orchestration)
- Docker CLI tools

**Time**: ~5 minutes  
**Why needed**: Prometheus and Grafana run as Docker containers for easy management

**Services after this step**:
- Docker daemon running and enabled to start on boot

---

### Step 4: Installing PostgreSQL Database

**What it does**: Sets up the database for storing user accounts and cluster information

**What's installed**:
- PostgreSQL 14/15 (depending on your OS)
- Database client tools

**What's created**:
- Database named: `ceph_hub`
- Database user: `postgres` (password: `postgres`)
- Tables for: users, clusters, tenants, credentials
- Initial admin account

**Time**: ~3 minutes  
**Why needed**: Stores configuration, user accounts, and cluster metadata

**Database Schema Created**:
| Table | Purpose |
|:------|:--------|
| `tenants` | User accounts (admin and client users) |
| `clusters` | Registered Ceph clusters |
| `client_nodes` | Nodes used for storage provisioning |
| `rbd_images` | Created RBD volumes |

---

### Step 5: Installing Redis Cache

**What it does**: Sets up fast in-memory caching for dashboard data

**What's installed**:
- Podman (container runtime, lighter than Docker)
- Redis Alpine container

**What's created**:
- Systemd service: `ceph-hub-redis.service`
- Redis running on default port 6379

**Time**: ~2 minutes  
**Why needed**: Caches cluster status so the dashboard loads instantly instead of querying every cluster each time

---

### Step 6: Deploying Prometheus & Grafana

**What it does**: Launches the monitoring stack using Docker Compose

**Containers created**:

**Prometheus** (`ceph-hub-prometheus`):
- **Port**: 9095
- **Purpose**: Collects metrics from all Ceph clusters every 15 seconds
- **Data**: Stored in Docker volume `prometheus_data`

**Grafana** (`ceph-hub-grafana`):
- **Port**: 3000
- **Purpose**: Visualizes metrics in beautiful dashboards
- **Credentials**: admin / admin
- **Data**: Stored in Docker volume `grafana_data`

**Time**: ~4 minutes  
**Why needed**: Provides the multi-cluster dashboard with real-time graphs

**Access after setup**:
- Prometheus UI: `http://localhost:9095`
- Grafana UI: `http://localhost:3000/grafana`

---

### Step 7: Configuring Automatic Updates

**What it does**: Sets up background service to keep dashboard data fresh

**Services created**:
- `ceph-hub-cache.service` - Updates cluster data
- `ceph-hub-cache.timer` - Runs every 30 seconds

**Time**: ~1 minute  
**Why needed**: Dashboard shows up-to-date cluster health without manual refresh

**How it works**: Every 30 seconds, the service:
1. Queries all clusters for status
2. Stores results in Redis cache
3. Dashboard reads from cache (super fast!)

---

### Step 8: Creating Configuration Files

**What it does**: Creates the files Ceph Hub uses to store settings and data

**Files created**:

| File Path | Purpose | Permissions |
|:----------|:--------|:------------|
| `/root/.ceph-hub-inventory` | List of all managed clusters | 600 (owner only) |
| `/root/.ceph-hub-credentials` | Cluster login credentials (encrypted) | 600 (owner only) |
| `/var/log/ceph-hub/` | Application log files | 755 (readable by all) |
| `backend/.env` | Environment variables | 600 (owner only) |

**Environment Variables Created** (in `backend/.env`):
```
PORT=4000             # Web server port
JWT_SECRET=random32   # Security token (randomly generated)
```

**Time**: <1 minute  
**Why needed**: Persistent storage for cluster registry and credentials

---

### Step 9: Installing Backend Dependencies

**What it does**: Downloads and installs all Node.js packages needed by the server

**Key packages installed** (38 total):

**Core Framework**:
- `express` - Web server framework
- `cors` - Cross-origin resource sharing
- `socket.io` - Real-time bidirectional communication

**Database**:
- `pg` (node-postgres) - PostgreSQL database driver
- `redis` - Redis cache client

**Authentication**:
- `bcryptjs` - Password encryption
- `jsonwebtoken` - Secure user sessions

**Utilities**:
- `ssh2` - SSH connections to cluster nodes
- `node-pty` - Terminal emulation
- `http-proxy-middleware` - Dashboard proxy

**Time**: ~5 minutes  
**Location**: `backend/node_modules/` (6000+ files)  
**Why needed**: Backend code depends on these libraries

---

### Step 10: Building Frontend Applications

**What it does**: Compiles the React web interfaces into optimized static files

**Two frontends built**:

**Admin Frontend** (`frontend/`):
- For administrators managing the Hub
- Full cluster management capabilities
- User account management
- **Build output**: `frontend/dist/` (~500 files, 15MB)

**Client Frontend** (`client-frontend/`):
- For tenant users with assigned clusters
- Limited to assigned cluster only
- Storage provisioning interface
- **Build output**: `client-frontend/dist/` (~500 files, 15MB)

**Build process**:
1. Install dependencies (`npm install`)
2. Bundle JavaScript files
3. Optimize images and assets
4. Create production build

**Time**: ~8 minutes (most time-consuming step)  
**Why needed**: Converts React source code into optimized HTML/CSS/JS that browsers can use

---

### Step 11: Installing Backend Service

**What it does**: Configures the Ceph Hub backend to run as a system service

**Systemd service created**: `ceph-hub.service`

**Service configuration**:
```
Service Location: /etc/systemd/system/ceph-hub.service
Auto-starts on: System boot
Restart policy: Always (if it crashes)
Working directory: /root/ceph-hub/backend
Runs as: root
```

**Time**: <1 minute  
**Why needed**: Ensures Ceph Hub runs continuously and survives server reboots

---

## Installation Complete! 🎉

### What Was Installed

**Summary of everything on your system**:

**Software Installed**:
- ✅ Node.js 20.x
- ✅ Docker + Docker Compose
- ✅ PostgreSQL 14/15
- ✅ Redis (via Podman)
- ✅ Prometheus (Docker container)
- ✅ Grafana (Docker container)

**Services Running**:
- ✅ `ceph-hub.service` - Main application backend
- ✅ `ceph-hub-redis.service` - Cache service
- ✅ `ceph-hub-cache.timer` - Auto-update timer
- ✅ Docker containers: `ceph-hub-prometheus`, `ceph-hub-grafana`
- ✅ PostgreSQL database server

**Files Created**:
- 📁 `/root/.ceph-hub-inventory` - Cluster registry
- 📁 `/root/.ceph-hub-credentials` - Encrypted credentials
- 📁 `/var/log/ceph-hub/` - Log directory
- 📁 `/root/ceph-hub/backend/node_modules/` - Backend dependencies
- 📁 `/root/ceph-hub/frontend/dist/` - Compiled admin UI
- 📁 `/root/ceph-hub/client-frontend/dist/` - Compiled client UI
- 📁 Docker volumes: `prometheus_data`, `grafana_data`

**Database Created**:
- Database: `ceph_hub`
- User: `postgres`
- Tables: `tenants`, `clusters`, `client_nodes`, `rbd_images`

**Total Disk Space Used**: ~2GB

---

## Starting the Application

Now that everything is installed, start Ceph Hub:

```bash
cd /root/ceph-hub
sudo ./deploy.sh deploy
```

**What this does**:
1. ✅ Rebuilds frontends (if code changed)
2. ✅ Stops old backend (if running)
3. ✅ Starts new backend server
4. ✅ Verifies it's listening on port 4000

**Expected output**:
```
[INFO] Building frontend...
[SUCCESS] Frontend built successfully
[INFO] Starting backend server...
[SUCCESS] Backend started successfully (PID: 12345)
[SUCCESS] Application is accessible at:
  → http://192.168.1.100:4000
```

---

## Verifying the Installation

### 1. Check All Services

```bash
# Check main application
sudo systemctl status ceph-hub

# Check cache service
sudo systemctl status ceph-hub-redis

# Check cache timer
sudo systemctl status ceph-hub-cache.timer

# Check Docker containers
docker ps | grep ceph-hub
```

**Expected**: All should show as `active (running)` or `active (waiting)` for the timer

### 2. Check Open Ports

```bash
sudo ss -tlnp | grep -E '4000|3000|9095|6379'
```

**Expected output**:
```
*:4000   ... node (backend)
*:3000   ... grafana
*:9095   ... prometheus
*:6379   ... redis
```

### 3. Access the Web UI

Open your web browser and visit:
```
http://your-server-ip:4000
```

**You should see**: The Ceph Hub login page

**Default credentials**:
- Username: `admin`
- Password: `admin123`

### 4. Check Logs

```bash
# Real-time backend logs
sudo ./deploy.sh logs

# Or manually
tail -f /var/log/ceph-hub/backend.log

# System service logs
journalctl -u ceph-hub -f
```

---

## Post-Installation Steps

### 1. Change Default Password

**Important**: Change the default admin password immediately!

1. Log in with `admin` / `admin123`
2. Go to Settings → Account
3. Change password to something secure

### 2. Configure Firewall

Allow access to Ceph Hub from your network:

**Ubuntu/Debian**:
```bash
sudo ufw allow 4000/tcp
sudo ufw reload
```

**RHEL/Rocky/AlmaLinux**:
```bash
sudo firewall-cmd --permanent --add-port=4000/tcp
sudo firewall-cmd --reload
```

### 3. Set Up SSL (Recommended for Production)

For secure HTTPS access, set up a reverse proxy with Nginx or Apache:

```bash
# Install Nginx
sudo apt install nginx  # Ubuntu/Debian
sudo dnf install nginx  # RHEL/Rocky

# Configure Nginx (example config)
sudo nano /etc/nginx/sites-available/ceph-hub

# Add SSL certificate
sudo certbot --nginx -d ceph-hub.yourdomain.com
```

### 4. Create Your First Cluster

Follow the [Provisioning Guide](features/provisioning.md) to create your first Ceph cluster!

**Quick start**:
1. Click **Provision** in the sidebar
2. Click **Create New Cluster**
3. Enter cluster name and node IPs
4. Click **Create** and watch the automated installation!

---

## Management Commands

### Application Control

```bash
# Start the application
sudo ./deploy.sh deploy

# Stop the application
sudo ./deploy.sh stop

# Restart (without rebuilding)
sudo ./deploy.sh restart

# Check status
sudo ./deploy.sh status

# View logs
sudo ./deploy.sh logs
```

### Service Control

```bash
# Using systemd
sudo systemctl start ceph-hub
sudo systemctl stop ceph-hub
sudo systemctl restart ceph-hub
sudo systemctl status ceph-hub

# Enable/disable auto-start on boot
sudo systemctl enable ceph-hub
sudo systemctl disable ceph-hub
```

### Database Management

```bash
# Access database
sudo -u postgres psql ceph_hub

# Backup database
sudo -u postgres pg_dump ceph_hub > ceph_hub_backup.sql

# Restore database
sudo -u postgres psql ceph_hub < ceph_hub_backup.sql
```

---

## Troubleshooting

### Issue: Port 4000 Already in Use

**Symptoms**: Backend fails to start, error mentions "EADDRINUSE"

**Solution**:
```bash
# Find what's using port 4000
sudo lsof -i :4000

# Kill the process (if safe)
sudo kill -9 <PID>

# Or change the port in backend/.env
echo "PORT=4001" >> backend/.env
sudo ./deploy.sh restart
```

---

### Issue: Frontend Build Fails

**Symptoms**: `npm run build` shows errors during setup

**Solution**:
```bash
# Clear npm cache
cd /root/ceph-hub/frontend
rm -rf node_modules package-lock.json
npm cache clean --force

# Reinstall and rebuild
npm install
npm run build
```

---

### Issue: Cannot Access Web UI

**Symptoms**: Browser shows "Can't reach this page"

**Checklist**:
```bash
# 1. Is backend running?
sudo systemctl status ceph-hub

# 2. Is it listening?
sudo ss -tlnp | grep 4000

# 3. Is firewall blocking?
sudo ufw status    # Ubuntu
sudo firewall-cmd --list-all  # RHEL

# 4. Check backend logs
tail -50 /var/log/ceph-hub/backend.log
```

---

### Issue: Grafana Shows "No Data"

**Symptoms**: Dashboard loads but shows "No Data" in panels

**Solution**:
```bash
# Check if Prometheus is running
docker ps | grep prometheus

# Check if Prometheus can reach clusters
curl http://localhost:9095/api/v1/targets

# Restart monitoring stack
cd /root/ceph-hub/monitoring
docker-compose restart
```

---

### Issue: Database Connection Fails

**Symptoms**: Backend logs show "connect ECONNREFUSED" to PostgreSQL

**Soltion**:
```bash
# Start PostgreSQL
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Verify it's running
sudo systemctl status postgresql

# Test connection
sudo -u postgres psql -d ceph_hub -c "SELECT 1;"
``

---

## Getting Help

### Documentation

- **User Guide**: `docs/USER_GUIDE.md`
- **Architecture**: `docs/architecture.md`
- **Features**: `docs/features/`

### Support Channels

- **GitHub Issues**: https://github.com/Mayur4517/Ceph-hub-Dashboard/issues
- **Documentation**: Full docs in `/root/ceph-hub/docs/`

### Useful Commands

```bash
# Quick health check
sudo ./deploy.sh status

# View all logs
journalctl -u ceph-hub -f

# Check Docker containers
docker ps -a | grep ceph-hub

# See disk usage
df -h | grep -E 'ceph|docker'
```

---

## Uninstallation

If you need to remove Ceph Hub completely:

```bash
# Stop all services
sudo systemctl stop ceph-hub ceph-hub-redis ceph-hub-cache.timer
sudo systemctl disable ceph-hub ceph-hub-redis ceph-hub-cache.timer

# Stop Docker containers
cd /root/ceph-hub/monitoring
docker-compose down -v

# Remove systemd services
sudo rm /etc/systemd/system/ceph-hub*
sudo systemctl daemon-reload

# Remove database
sudo -u postgres dropdb ceph_hub

# Remove application files
sudo rm -rf /root/ceph-hub
sudo rm -rf /var/log/ceph-hub
sudo rm -rf /root/.ceph-hub-*

# Optional: Remove installed software
sudo apt remove postgresql redis-server podman docker-ce docker-ce-cli
```

---

## Next Steps

✅ **Installation Complete!**

Now you're ready to:
1. 📚 Read the [User Guide](USER_GUIDE.md) to learn how to use Ceph Hub
2. 🚀 Create your first cluster following the [Provisioning Guide](features/provisioning.md)
3. 📊 Explore the [Multi-Cluster Dashboard](features/multi-cluster.md)
4. 🔧 Understand the [Architecture](architecture.md) for advanced usage

**Welcome to simplified Ceph management!** 🎉
