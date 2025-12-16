# Ceph Hub - Complete Technical Guide

**Version:** 15-Dec-2025  
**Last Updated:** December 15, 2025

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Installation & Setup](#installation--setup)
3. [Development Workflow](#development-workflow)
4. [Features & Components](#features--components)
5. [Troubleshooting](#troubleshooting)
6. [API Reference](#api-reference)
7. [Security & Best Practices](#security--best-practices)

---

## Architecture Overview

### System Architecture

Ceph Hub is a three-layer system:

1. **Frontend (React + Vite)** - Port 5173 (dev), served by backend in production
2. **Backend (Node.js + Express)** - Port 4000
3. **Scripts (Bash)** - Direct cluster operations via SSH and cephadm

### Data Flow

```
Browser → Backend API → CephClient → Ceph Dashboard API (HTTPS:8443)
                     ↓
                  Bash Scripts → SSH → cephadm commands
```

### Key Components

**Backend (`backend/index.js`)**:
- Express REST API server
- SSH orchestration via ssh2
- Ceph Dashboard proxy
- WebSocket terminal (Socket.IO + node-pty)
- JWT authentication
- Token caching system

**Frontend (`frontend/src/`)**:
- Material-UI components with dark/light theme
- Real-time monitoring with recharts
- Multi-cluster dashboard
- Interactive terminal
- Cluster provisioning wizards

**Scripts (`scripts/`)**:
- `ceph-hub` - Main CLI interface
- `create-ceph-cluster.sh` - New cluster deployment
- `delete-ceph-cluster.sh` - Cluster removal with disk cleaning
- `setup-ceph-host.sh` - Host preparation
- `auto-configure-cluster-credentials.sh` - Auth management
- `create-cluster-image.sh` - Reusable templates
- `deploy-from-image.sh` - Deploy from templates
- `deep-clean-disks.sh` - Aggressive disk cleaning

### File Structure

```
ceph-hub/
├── backend/
│   ├── index.js              # Main Express server
│   ├── ceph-client.js        # Ceph API wrapper with token caching
│   ├── package.json
│   └── .env                  # Environment configuration
├── frontend/
│   ├── src/
│   │   ├── components/       # React components
│   │   ├── pages/            # Page components
│   │   ├── utils/            # Utility functions
│   │   └── themes/           # Theme configuration
│   ├── dist/                 # Production build (not in git)
│   └── package.json
├── scripts/                  # Bash orchestration scripts
├── docs/                     # Documentation
├── README.md                 # Installation & usage guide
└── ceph-hub.service         # Systemd service file
```

---

## Installation & Setup

### Prerequisites

- RHEL 9 / Rocky Linux 9 / AlmaLinux 9
- Node.js 18.x or higher
- Root access
- Static IP address
- SSH access to cluster nodes

### Quick Setup

```bash
cd /root
git clone https://github.com/Mayur4517/Ceph-hub-Dashboard.git ceph-hub
cd ceph-hub
git checkout 15-Dec
chmod +x setup.sh
./setup.sh
```

### Manual Setup Steps

#### 1. Install Node.js

```bash
curl -fsSL https://rpm.nodesource.com/setup_18.x | bash -
dnf install -y nodejs jq wget curl openssh-clients python3
```

#### 2. Install Dependencies

```bash
# Backend
cd /root/ceph-hub/backend
npm install

# Frontend
cd /root/ceph-hub/frontend
npm install
npm run build
```

#### 3. Configure Backend

```bash
cat > /root/ceph-hub/backend/.env << 'EOF'
PORT=4000
JWT_SECRET=your-secure-random-jwt-secret-here
NODE_ENV=production
EOF
```

#### 4. Create Directories

```bash
mkdir -p /var/lib/ceph-hub/{cluster-images,data}
mkdir -p /var/log/ceph-hub
mkdir -p /tmp/ceph-hub-tokens
chmod 700 /tmp/ceph-hub-tokens
touch /root/.ceph-hub-{inventory,credentials}
chmod 600 /root/.ceph-hub-{inventory,credentials}
```

#### 5. Install Scripts

```bash
cp scripts/ceph-hub /usr/local/bin/
cp scripts/*.sh /usr/local/bin/
chmod +x /usr/local/bin/{ceph-hub,*.sh}
```

#### 6. Setup Systemd Service

```bash
cp ceph-hub.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now ceph-hub
```

#### 7. Configure Firewall

```bash
firewall-cmd --permanent --add-port=4000/tcp
firewall-cmd --reload
```

---

## Development Workflow

### Frontend Development

```bash
cd /root/ceph-hub/frontend

# Development mode (hot reload)
npm run dev
# Access at http://localhost:5173

# Production build
npm run build
# Output to dist/ directory

# Backend serves frontend from dist/ in production
```

### Backend Development

```bash
cd /root/ceph-hub/backend

# Start with auto-restart
npm run dev  # if nodemon is configured

# Or manually
node index.js

# Background mode
nohup node index.js > /tmp/backend.log 2>&1 &
```

### Code Changes Workflow

1. **Frontend Changes** (JSX, CSS, components):
   ```bash
   cd frontend && npm run build
   # Hard refresh browser: Ctrl+Shift+R
   # Backend restart NOT needed
   ```

2. **Backend Changes** (API, routes):
   ```bash
   pkill -f "node index.js"
   cd backend && node index.js
   ```

3. **Script Changes**:
   ```bash
   # Scripts are directly executable - no build needed
   chmod +x scripts/*.sh
   cp scripts/*.sh /usr/local/bin/
   ```

### Testing

```bash
# Test backend API
curl http://localhost:4000/api/health

# Test cluster operations
ceph-hub list
ceph-hub <cluster-name> ceph -s

# Test script directly
/usr/local/bin/create-ceph-cluster.sh --help
```

---

## Features & Components

### 1. Multi-Cluster Dashboard

**Location**: `frontend/src/pages/MultiClusterDashboard.jsx`

**Features**:
- Real-time cluster health monitoring
- Capacity metrics (used, available, total)
- OSD status (up, down, in, out)
- Performance graphs
- Warning and error alerts

**Data Source**: Polled from `/api/clusters` every 30 seconds

**Validation**: Uses `clusterDataValidator.js` to prevent crashes from offline clusters

### 2. Cluster Provisioning

**Wizard Flow** (`frontend/src/components/provision/`):

1. **Create New Cluster**:
   - Cluster name and version selection
   - Host configuration (IPs and passwords)
   - Service placement (MON, MGR, OSD, RGW, MDS)
   - Network configuration
   - Real-time terminal output

2. **Cluster Images**:
   - Create reusable templates
   - 7-step configuration wizard
   - Deploy from saved images
   - Spec file import support

3. **Spec File Integration**:
   - Upload YAML specification files
   - Drag & drop or paste interface
   - Auto-extract IPs from spec
   - Deploy with pre-filled hosts

### 3. Spec File Support (NEW)

**Implementation**: 
- Frontend: `ImageWizard.jsx` with file upload/paste
- Backend: Saves to `/var/lib/ceph-hub/cluster-images/{name}.yaml`
- Script: `deploy-from-image.sh` reads spec file

**Workflow**:
1. Check "Create from Specification File"
2. Upload .yaml file or paste content
3. Backend extracts node count: `grep -c "service_type: host"`
4. Metadata includes `specFile` field
5. Deploy form pre-populates IPs from spec

**Spec File Format**:
```yaml
---
service_type: host
addr: 10.51.240.100
hostname: node1
labels: [mon, mgr, osd]
---
service_type: mon
placement:
  hosts: [node1, node2, node3]
```

### 4. Deep Disk Cleaning

**Script**: `deep-clean-disks.sh`

**Process**:
1. Detect root disk (never touch it)
2. Remove device-mapper devices
3. Remove all Ceph LVM structures (LVs, VGs, PVs)
4. Wipe filesystem signatures (`wipefs -a`)
5. Zero partition tables (`sgdisk --zap-all`)
6. Zero first 20 MiB of disk

**Integration**:
- UI checkbox: "Deep Clean OSD Disks" in delete modal
- Backend: `DELETE /api/clusters/:name?cleanDisks=true`
- Script: `delete-ceph-cluster.sh` calls `deep-clean-disks.sh`

**Safety**: Multiple checks to avoid root disk destruction

### 5. Authentication Management

**Problem**: Ceph dashboard users get disabled after password change

**Solution**: `auto-configure-cluster-credentials.sh`
- Always enables user after password change
- Uses `--force-password` flag
- Explicitly calls `ac-user-enable`
- Clears `pwdUpdateRequired` flags

**Manual Fix**:
```bash
ceph-hub fix-auth <cluster-name>
# Or directly:
auto-configure-cluster-credentials.sh <cluster-name>
```

### 6. Terminal Integration

**Backend**: `backend/index.js` lines 676-750
- Socket.IO namespace: `/terminal/socket.io`
- Uses `node-pty` for real TTY
- Handles resize events
- Environment setup

**Frontend**: `frontend/src/components/Terminal/`
- Socket.IO client connection
- xterm.js for terminal rendering
- Resizable interface
- Copy/paste support

### 7. Token Caching System

**Location**: `backend/ceph-client.js`

**Strategy**:
- Tokens stored in `/tmp/ceph-hub-tokens/{cluster}.token`
- 7-hour lifetime (Ceph default: 8 hours)
- Auto-refresh before expiry
- Prevents token spam

**Usage**:
```javascript
const client = new CephClient('cluster-name');
const data = await client.getOverview(); // Auto-handles tokens
```

---

## Troubleshooting

### Common Issues

#### 1. Backend Not Starting

```bash
# Check logs
journalctl -u ceph-hub -n 50
tail -f /tmp/backend.log

# Check port
ss -tlnp | grep 4000

# Kill existing process
pkill -f "node index.js"
```

#### 2. Frontend Build Errors

```bash
cd frontend
rm -rf node_modules package-lock.json
npm cache clean --force
npm install
npm run build
```

#### 3. SSH Connection Failed

```bash
# Test connection
ssh root@<node-ip> "echo connected"

# Copy SSH key
ssh-copy-id root@<node-ip>

# Fix permissions
chmod 600 /root/.ssh/id_rsa
chmod 644 /root/.ssh/id_rsa.pub
```

#### 4. Cluster Authentication Issues

**Symptom**: User gets disabled after password change

**Fix**:
```bash
auto-configure-cluster-credentials.sh <cluster-name>
```

#### 5. Deployment Fails - "Image spec file not found"

**Cause**: Old image created before spec file feature

**Solution**: Delete old image and recreate with spec file checkbox

#### 6. Deploy Script Error: "Image requires null nodes"

**Cause**: `load_image()` function output mixed with log messages

**Fix**: Already patched in `deploy-from-image.sh` - log_info redirected to stderr

---

## API Reference

### Backend Endpoints

#### Cluster Management

```
GET    /api/clusters                    # List all clusters
GET    /api/clusters/:name              # Get cluster details
POST   /api/clusters                    # Create new cluster
DELETE /api/clusters/:name?cleanDisks   # Delete cluster
GET    /api/clusters/:name/health       # Cluster health
GET    /api/clusters/:name/status       # Cluster status
```

#### Cluster Images

```
GET    /api/images                      # List all images
POST   /api/images                      # Create image (with spec file support)
DELETE /api/images/:name                # Delete image
POST   /api/images/:name/deploy         # Deploy from image
```

#### Monitoring

```
GET    /api/clusters/:name/osd          # OSD status
GET    /api/clusters/:name/pools        # Pool information
GET    /api/clusters/:name/services     # Service status
```

#### Authentication

```
POST   /api/clusters/:name/fix-auth     # Fix authentication
POST   /api/clusters/:name/change-password  # Change password
```

### CephClient Methods

```javascript
const client = new CephClient('cluster-name');

// Overview
await client.getOverview()

// Health
await client.getHealth()

// OSDs
await client.getOsds()
await client.getOsdDetails(osdId)

// Pools
await client.getPools()

// Services
await client.getServices()
```

---

## Security & Best Practices

### Security Checklist

1. **Change JWT_SECRET** in `backend/.env`
2. **Secure credential files**:
   ```bash
   chmod 600 /root/.ceph-hub-{inventory,credentials}
   chmod 700 /tmp/ceph-hub-tokens
   ```
3. **Use strong passwords** for Ceph dashboard
4. **Firewall rules**: Only allow port 4000 from trusted networks
5. **SSH keys**: Protect with passphrase in production
6. **Regular backups**: 
   - `/root/.ceph-hub-inventory`
   - `/root/.ceph-hub-credentials`
   - `/var/lib/ceph-hub/cluster-images/`

### Best Practices

#### Script Development

1. **Always use absolute paths**
2. **Check return codes**: `if [ $? -ne 0 ]; then`
3. **Log everything**: Use `log_info` and `log_error`
4. **Handle cleanup**: Use `trap` for cleanup on exit
5. **Validate inputs**: Check all parameters

#### Frontend Development

1. **Validate all external data**: Use `clusterDataValidator.js`
2. **Handle errors gracefully**: Try-catch with user-friendly messages
3. **Loading states**: Always show loading indicators
4. **Theme consistency**: Use theme palette colors
5. **Accessibility**: Proper ARIA labels and keyboard navigation

#### Backend Development

1. **Token caching**: Always use CephClient, never request tokens directly
2. **Error handling**: Try-catch on all async operations
3. **Input validation**: Validate all user inputs
4. **Logging**: Log all cluster operations
5. **Rate limiting**: Prevent API abuse

### Performance Optimization

1. **Frontend**:
   - Bundle size monitoring
   - Code splitting for large components
   - Lazy loading for routes
   - Debounce expensive operations

2. **Backend**:
   - Token caching (7-hour lifetime)
   - Connection pooling for SSH
   - Response compression
   - Cache cluster data (30-second intervals)

3. **Scripts**:
   - Parallel operations where safe
   - Minimal SSH connections
   - Efficient jq queries
   - Progress indicators for long operations

---

## Version History

### 15-Dec-2025
- ✅ Spec file integration complete
- ✅ Deep disk cleaning feature
- ✅ Authentication fixes (permanent user enable)
- ✅ UI enhancements (theme support, delete modal)
- ✅ Comprehensive documentation
- ✅ .gitignore for node_modules and dist

### Key Improvements
- Spec file upload/paste in ImageWizard
- Backend saves spec files and extracts node count
- Fixed deploy-from-image.sh stdout/stderr mixing
- Enhanced delete modal with Material-UI
- Complete setup guide in README

---

## Support & Contributing

**Repository**: https://github.com/Mayur4517/Ceph-hub-Dashboard  
**Branch**: 15-Dec  
**Issues**: https://github.com/Mayur4517/Ceph-hub-Dashboard/issues

**For help**:
1. Check this documentation
2. Review README.md
3. Check backend logs: `tail -f /tmp/backend.log`
4. Test with CLI: `ceph-hub --help`
5. Open GitHub issue with details

---

**End of Complete Guide**
