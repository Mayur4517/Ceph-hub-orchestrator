# Installation Guide

This guide covers the system requirements and step-by-step instructions for deploying Ceph Hub.

## Prerequisites

Before starting, ensure you have a dedicated management node (the "Hub" node) that meets the following requirements.

### Hardware Requirements

| Component | Minimum | Recommended |
|or|---|---|
| **CPU** | 2 Cores | 4 Cores |
| **RAM** | 4 GB | 8 GB+ |
| **Storage** | 20 GB | 50 GB SSD |

### Operating System

*   Red Hat Enterprise Linux 9
*   Rocky Linux 9
*   AlmaLinux 9

### Network Access

The Hub node requires:
*   **SSH access** (port 22) to all target Ceph nodes.
*   **Internet access** to download dependencies (npm, pip, etc.).
*   **Port 4000** open for the web interface.

---

## Automated Installation

The easiest way to install Ceph Hub is using the provided setup script.

### 1. Clone the Repository

```bash
cd /root
git clone https://github.com/Mayur4517/Ceph-hub-Dashboard.git ceph-hub
cd ceph-hub
```

### 2. Run Setup Script

The `setup.sh` script automates dependency installation, builds the frontend, and configures the system services.

```bash
chmod +x setup.sh
./setup.sh
```

!!! success "What the script does"
    *   Installs Node.js (v18+), Python 3, and system tools.
    *   Generates SSH keys for cluster management.
    *   Installs backend and frontend NPM packages.
    *   Builds the React frontend for production.
    *   Configures the systemd service for the backend.
    *   Installs CLI tools to `/usr/local/bin`.

---

## Configuration

After installation, verify the configuration files.

### Backend Environment

The backend configuration is located at `/root/ceph-hub/backend/.env`.

```bash
cat /root/ceph-hub/backend/.env
```

**Key Variables:**
*   `PORT`: The port the server listens on (default: 4000).
*   `JWT_SECRET`: Secret key for session tokens. **Change this for production!**
*   `INVENTORY_FILE`: Path to the cluster inventory (`/root/.ceph-hub-inventory`).

### Firewall Setup

Ensure the firewall allows traffic to the dashboard.

```bash
firewall-cmd --permanent --add-port=4000/tcp
firewall-cmd --reload
```

---

## Service Management

Ceph Hub runs as a systemd service named `ceph-hub`.

| Action | Command |
|---|---|
| **Start** | `systemctl start ceph-hub` |
| **Stop** | `systemctl stop ceph-hub` |
| **Restart** | `systemctl restart ceph-hub` |
| **Check Status** | `systemctl status ceph-hub` |
| **View Logs** | `journalctl -u ceph-hub -f` |

---

## Troubleshooting

### "Backend not starting"
Check the logs for errors:
```bash
tail -f /tmp/backend.log
```

Common issues:
*   **Port In Use**: Check if port 4000 is occupied (`lsof -i :4000`).
*   **Node.js Missing**: Verify node is installed (`node -v`).

### "Frontend is blank"
If the UI doesn't load, ensure the frontend build completed successfully:
```bash
ls -l /root/ceph-hub/frontend/dist/index.html
```
If missing, run the build manually:
```bash
cd /root/ceph-hub/frontend
npm run build
```
