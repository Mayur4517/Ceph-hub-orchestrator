# Ceph Hub - Multi-Cluster Management Platform

A comprehensive web-based management platform for deploying, monitoring, and managing multiple independent Ceph storage clusters from a single unified interface.

## 🌟 Features

- **Multi-Cluster Dashboard**: Monitor multiple Ceph clusters from one central hub
- **Automated Provisioning**: Deploy new Ceph clusters with guided wizards
- **Cluster Images**: Create reusable cluster templates and deploy from specifications
- **Spec File Support**: Import and deploy from YAML specification files
- **Real-time Monitoring**: Live metrics, health status, and performance data
- **Deep Disk Cleaning**: Aggressive disk cleanup for cluster redeployment
- **Authentication Management**: Built-in user management and password controls
- **Terminal Integration**: Interactive terminal for direct cluster operations
- **Theme Support**: Professional dark/light theme UI with Material-UI

## 📋 Prerequisites

### System Requirements
- **OS**: Red Hat Enterprise Linux 9 / Rocky Linux 9 / AlmaLinux 9
- **RAM**: Minimum 4GB (8GB+ recommended for hub node)
- **Storage**: 50GB+ free space
- **Network**: Static IP address, unrestricted network access to cluster nodes
- **User**: Root access required

### Software Requirements
- Node.js 18.x or higher
- npm 9.x or higher
- Git
- SSH access to all cluster nodes
- Python 3.9+
- jq (JSON processor)
- Cephadm (will be downloaded during setup)

## 🚀 Installation Guide

### Step 1: Clone Repository

```bash
cd /root
git clone https://github.com/Mayur4517/Ceph-hub-Dashboard.git ceph-hub
cd ceph-hub
git checkout 15-Dec
```

### Step 2: Run Setup Script

The automated setup script will install all dependencies and configure the system:

```bash
chmod +x setup.sh
./setup.sh
```

The setup script will:
- Install Node.js and npm
- Install system dependencies (jq, wget, etc.)
- Set up SSH keys
- Install backend dependencies
- Install frontend dependencies
- Build the frontend
- Create necessary directories
- Install scripts to `/usr/local/bin`
- Set up systemd service

### Step 3: Manual Setup (if setup.sh fails)

#### 3.1 Install Node.js

```bash
# Install Node.js 18.x
curl -fsSL https://rpm.nodesource.com/setup_18.x | bash -
dnf install -y nodejs

# Verify installation
node --version  # Should show v18.x or higher
npm --version   # Should show v9.x or higher
```

#### 3.2 Install System Dependencies

```bash
dnf install -y jq wget curl openssh-clients python3 python3-pip git
```

#### 3.3 Set Up SSH Keys

```bash
# Generate SSH key if not exists
if [ ! -f /root/.ssh/id_rsa ]; then
    ssh-keygen -t rsa -b 4096 -f /root/.ssh/id_rsa -N ""
fi

# Set proper permissions
chmod 700 /root/.ssh
chmod 600 /root/.ssh/id_rsa
chmod 644 /root/.ssh/id_rsa.pub
```

#### 3.4 Install Backend Dependencies

```bash
cd /root/ceph-hub/backend
npm install
```

**Backend Dependencies:**
- `express` - Web framework
- `cors` - Cross-origin resource sharing
- `ssh2` - SSH client for node operations
- `http-proxy-middleware` - Proxy for Ceph Dashboard
- `socket.io` - Real-time terminal communication
- `node-pty` - Terminal emulation
- `bcryptjs` - Password hashing
- `jsonwebtoken` - Authentication tokens

#### 3.5 Install Frontend Dependencies

```bash
cd /root/ceph-hub/frontend
npm install
```

**Frontend Dependencies:**
- `react` - UI framework
- `react-dom` - React DOM rendering
- `@mui/material` - Material-UI components
- `@mui/icons-material` - Material-UI icons
- `recharts` - Charting library
- `socket.io-client` - WebSocket client
- `react-syntax-highlighter` - Code syntax highlighting
- `axios` - HTTP client

#### 3.6 Build Frontend

```bash
cd /root/ceph-hub/frontend
npm run build
```

This creates production-ready files in `frontend/dist/` directory.

#### 3.7 Create Required Directories

```bash
# Create directories for cluster data
mkdir -p /var/lib/ceph-hub/cluster-images
mkdir -p /var/lib/ceph-hub/data
mkdir -p /var/log/ceph-hub
mkdir -p /tmp/ceph-hub-tokens

# Set permissions
chmod 755 /var/lib/ceph-hub
chmod 755 /var/log/ceph-hub
chmod 700 /tmp/ceph-hub-tokens
```

#### 3.8 Install Scripts

```bash
cd /root/ceph-hub
chmod +x scripts/*

# Install scripts to system path
cp scripts/ceph-hub /usr/local/bin/
cp scripts/*.sh /usr/local/bin/
chmod +x /usr/local/bin/ceph-hub
chmod +x /usr/local/bin/*.sh
```

### Step 4: Configuration

#### 4.1 Backend Configuration

The backend uses environment variables. Create a configuration file:

```bash
cat > /root/ceph-hub/backend/.env << 'EOF'
# Server Configuration
PORT=4000
NODE_ENV=production

# JWT Secret (change this to a random string)
JWT_SECRET=your-secure-random-jwt-secret-change-me

# Ceph Configuration
INVENTORY_FILE=/root/.ceph-hub-inventory
CREDENTIALS_FILE=/root/.ceph-hub-credentials

# Logging
LOG_LEVEL=info
EOF
```

**Important Security Notes:**
- Change `JWT_SECRET` to a unique random string
- Keep `.env` file secure (not committed to git)
- Use strong passwords for Ceph dashboard users

#### 4.2 Initialize Inventory Files

```bash
# Create inventory file (stores cluster names and IPs)
touch /root/.ceph-hub-inventory
chmod 600 /root/.ceph-hub-inventory

# Create credentials file (stores cluster credentials)
touch /root/.ceph-hub-credentials
chmod 600 /root/.ceph-hub-credentials

# Example inventory format:
# cluster-name=ip1,ip2,ip3

# Example credentials format:
# cluster-name:username:password
```

#### 4.3 Firewall Configuration

```bash
# Allow backend port
firewall-cmd --permanent --add-port=4000/tcp

# Allow SSH (if not already open)
firewall-cmd --permanent --add-service=ssh

# Reload firewall
firewall-cmd --reload
```

#### 4.4 SELinux Configuration (if enforcing)

```bash
# Option 1: Set SELinux to permissive (not recommended for production)
setenforce 0
sed -i 's/^SELINUX=enforcing/SELINUX=permissive/' /etc/selinux/config

# Option 2: Create custom SELinux policy (recommended)
# This requires creating a policy module for ceph-hub
```

### Step 5: Set Up Systemd Service

```bash
# Copy service file
cp /root/ceph-hub/ceph-hub.service /etc/systemd/system/

# Reload systemd
systemctl daemon-reload

# Enable service to start on boot
systemctl enable ceph-hub

# Start service
systemctl start ceph-hub

# Check status
systemctl status ceph-hub
```

**Service Management Commands:**
```bash
# Start service
systemctl start ceph-hub

# Stop service
systemctl stop ceph-hub

# Restart service
systemctl restart ceph-hub

# View logs
journalctl -u ceph-hub -f

# View backend logs
tail -f /tmp/backend.log
```

### Step 6: Verify Installation

```bash
# Check if backend is running
curl http://localhost:4000/api/health

# Expected response: {"status":"ok"}

# Check if ceph-hub CLI is available
ceph-hub --help

# Check scripts installation
ls -l /usr/local/bin/*.sh
```

## 📚 Usage Guide

### Accessing the Dashboard

1. Open browser and navigate to: `http://<hub-ip>:4000`
2. Default credentials will be set during first cluster creation
3. Dashboard provides:
   - Multi-cluster overview
   - Individual cluster metrics
   - Provisioning interface
   - Terminal access

### Creating a New Cluster

#### Method 1: Using Web UI

1. Navigate to **Provision → Create New Cluster**
2. Fill in cluster details:
   - Cluster name
   - Ceph version
   - Number of nodes
   - Host IPs and passwords
3. Configure services (MON, MGR, OSD, RGW, MDS)
4. Review and create
5. Monitor progress in real-time terminal

#### Method 2: Using CLI

```bash
# Create a 3-node cluster
ceph-hub create my-cluster 10.0.0.1 10.0.0.2 10.0.0.3

# With custom Ceph version
HUB_CEPH_VERSION=19.2.3 ceph-hub create my-cluster 10.0.0.1 10.0.0.2 10.0.0.3

# Import existing cluster
ceph-hub import existing-cluster 10.0.0.5

# List all clusters
ceph-hub list

# Execute command on cluster
ceph-hub my-cluster ceph -s

# Delete cluster
ceph-hub delete my-cluster
```

### Creating Cluster Images

Cluster images are reusable templates for quick deployment:

1. Navigate to **Provision → Cluster Images**
2. Click **Create New Image**
3. Configure image settings:
   - Basic info (name, description, tags)
   - Cluster configuration (version, nodes, network)
   - Node roles (MON, MGR, OSD placement)
   - Storage strategy
   - Services (RGW, MDS, monitoring)
4. Optionally import from specification file
5. Save image

**Deploying from Image:**
1. Select image from list
2. Click **Deploy**
3. Provide:
   - New cluster name
   - Host IPs and passwords
   - Dashboard credentials
4. Deploy and monitor

### Using Specification Files

Spec files define cluster configuration in YAML format:

```yaml
---
service_type: host
addr: 10.51.240.100
hostname: node1
labels:
  - mon
  - mgr
  - osd
---
service_type: host
addr: 10.51.240.101
hostname: node2
labels:
  - mon
  - osd
---
service_type: host
addr: 10.51.240.102
hostname: node3
labels:
  - mon
  - osd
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
---
service_type: osd
service_id: default_drive_group
placement:
  host_pattern: '*'
data_devices:
  rotational: true
```

**Creating Image from Spec:**
1. Go to **Provision → Cluster Images → Create New Image**
2. Check **"Create from Specification File (YAML)"**
3. Drag & drop spec file or paste content
4. IPs are automatically extracted
5. Complete wizard and save

**Benefits:**
- Reusable configurations
- Version-controlled cluster definitions
- Quick deployment with pre-filled IPs
- Only passwords needed at deployment time

### Deep Disk Cleaning

When deleting clusters, you can perform deep disk cleaning to remove all Ceph metadata:

**Via UI:**
1. Go to **Clusters** tab
2. Click **Delete** on cluster
3. Check **"Deep Clean OSD Disks"**
4. Confirm cluster name
5. Click **Delete Cluster**

**Via CLI:**
```bash
# Delete with deep cleaning
ceph-hub delete my-cluster --clean-disks

# Manual disk cleaning on specific host
ssh root@10.0.0.1 "deep-clean-disks.sh"
```

**What Deep Cleaning Does:**
- Removes all device-mapper devices
- Removes all Ceph LVM volumes, volume groups, and physical volumes
- Wipes filesystem signatures
- Zeros partition tables
- Prepares disks for immediate reuse

**⚠️ Warning:** Deep cleaning is **irreversible** and will destroy all data on the disks!

## 🛠️ Configuration Files

### Backend Configuration (`backend/index.js`)

Key configuration options:

```javascript
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const INVENTORY_FILE = '/root/.ceph-hub-inventory';
const CREDENTIALS_FILE = '/root/.ceph-hub-credentials';
const SCRIPT_DIR = '/root/ceph-hub/scripts';
```

### Frontend Configuration (`frontend/vite.config.js`)

```javascript
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4000',
      '/terminal': 'http://localhost:4000'
    }
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets'
  }
})
```

### Script Locations

All scripts are installed to `/usr/local/bin/`:

- `ceph-hub` - Main CLI interface
- `create-ceph-cluster.sh` - Create new clusters
- `import-ceph-cluster.sh` - Import existing clusters
- `delete-ceph-cluster.sh` - Delete clusters
- `setup-ceph-host.sh` - Prepare hosts for Ceph
- `create-cluster-image.sh` - Create reusable images
- `deploy-from-image.sh` - Deploy from images
- `create-from-spec.sh` - Deploy from spec files
- `deep-clean-disks.sh` - Aggressive disk cleaning
- `auto-configure-cluster-credentials.sh` - Fix authentication
- And more...

## 🔧 Troubleshooting

### Backend Not Starting

```bash
# Check logs
journalctl -u ceph-hub -n 50

# Check if port is in use
ss -tlnp | grep 4000

# Restart service
systemctl restart ceph-hub

# Check backend logs directly
tail -f /tmp/backend.log
```

### Frontend Build Errors

```bash
cd /root/ceph-hub/frontend

# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm cache clean --force
npm install

# Rebuild
npm run build
```

### SSH Connection Issues

```bash
# Test SSH to cluster node
ssh root@<node-ip> "echo connected"

# Copy SSH key manually
ssh-copy-id root@<node-ip>

# Check SSH key permissions
ls -la /root/.ssh/
chmod 600 /root/.ssh/id_rsa
chmod 644 /root/.ssh/id_rsa.pub
```

### Cluster Authentication Issues

```bash
# Fix cluster authentication
ceph-hub fix-auth <cluster-name>

# Or manually
auto-configure-cluster-credentials.sh <cluster-name>
```

### Permission Denied Errors

```bash
# Fix script permissions
chmod +x /usr/local/bin/*.sh
chmod +x /root/ceph-hub/scripts/*

# Fix directory permissions
chmod 755 /var/lib/ceph-hub
chmod 700 /tmp/ceph-hub-tokens
```

### Port Already in Use

```bash
# Find process using port 4000
lsof -i :4000

# Kill the process
kill -9 <PID>

# Or use different port
PORT=4001 systemctl restart ceph-hub
```

## 📖 Architecture Overview

### Components

1. **Backend (Node.js/Express)**
   - REST API server
   - SSH orchestration
   - Ceph Dashboard proxy
   - WebSocket terminal
   - Authentication & authorization

2. **Frontend (React/Vite)**
   - Material-UI based interface
   - Real-time monitoring
   - Interactive terminal
   - Multi-cluster dashboard

3. **Scripts (Bash)**
   - Cluster lifecycle management
   - Host preparation
   - Service deployment
   - Monitoring and health checks

### Data Flow

```
Browser → Backend (port 4000) → Scripts → SSH → Ceph Clusters
                ↓
        Ceph Dashboard API (HTTPS:8443)
                ↓
        Metrics & Status
```

### File Structure

```
ceph-hub/
├── backend/           # Node.js backend
│   ├── index.js      # Main server file
│   ├── ceph-client.js # Ceph API wrapper
│   └── package.json
├── frontend/         # React frontend
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   └── utils/
│   └── package.json
├── scripts/          # Bash scripts
│   ├── ceph-hub      # Main CLI
│   ├── create-ceph-cluster.sh
│   ├── delete-ceph-cluster.sh
│   └── ...
├── docs/             # Documentation
├── services/         # Systemd services
└── README.md
```

## 🔒 Security Considerations

1. **Change Default Credentials**
   - Update JWT_SECRET in backend/.env
   - Use strong Ceph dashboard passwords

2. **Secure File Permissions**
   - Keep inventory and credentials files restricted (600)
   - Protect SSH keys (600 for private, 644 for public)

3. **Network Security**
   - Use firewall rules to restrict access
   - Consider using VPN for remote access
   - Enable HTTPS for production

4. **Regular Updates**
   - Keep Node.js and npm updated
   - Update Ceph to latest stable versions
   - Monitor security advisories

5. **Backup Configuration**
   - Backup /root/.ceph-hub-inventory
   - Backup /root/.ceph-hub-credentials
   - Backup /var/lib/ceph-hub/cluster-images

## 🤝 Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📝 License

This project is licensed under the MIT License.

## 📧 Support

For issues and questions:
- GitHub Issues: https://github.com/Mayur4517/Ceph-hub-Dashboard/issues
- Documentation: `/root/ceph-hub/docs/`

## 🙏 Acknowledgments

- Ceph community for excellent storage software
- Material-UI for beautiful React components
- Node.js and npm ecosystems

---

**Version:** 15-Dec-2025  
**Maintainer:** Mayur4517  
**Repository:** https://github.com/Mayur4517/Ceph-hub-Dashboard
