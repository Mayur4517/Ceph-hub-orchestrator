# Installation Guide

This guide covers the system requirements and step-by-step instructions for deploying Ceph Hub.

## Prerequisites

Before starting, ensure you have a dedicated management node (the "Hub" node) that meets the following requirements.

### Hardware Requirements

| Component | Minimum | Recommended |
|---|---|---|
| **CPU** | 2 Cores | 4 Cores |
| **RAM** | 4 GB | 8 GB+ |
| **Storage** | 20 GB | 50 GB|

### Operating System

*   Ubuntu 22.04 and above

### Network Access

The Hub node requires:
*   **SSH access** (port 22) to all target Ceph nodes.
*   **Internet access** to download dependencies (npm, pip, etc.).
*   An HTTPS reverse proxy for browser access. Restrict backend port 4000 to the proxy and the monitoring network.

---

## Automated Installation

The easiest way to install Ceph Hub is using the provided setup script.

### 1. Clone the Repository

```bash
cd /root
git clone https://github.com/Mayur4517/Ceph-hub-orchestrator.git ceph-hub
cd ceph-hub
```

### 2. Run Setup Script

The `setup.sh` script automates dependency installation, builds the frontend, and configures the system services.

```bash
chmod +x setup.sh
./setup.sh
```

!!! success "What the script does"
    *   Installs Node.js (v24+), Python 3, and system tools.
    *   Generates SSH keys for cluster management.
    *   Installs backend and frontend NPM packages.
    *   Builds the React frontend for production.
    *   Configures the systemd service for the backend.
    *   Installs CLI tools to `/usr/local/bin`.

---

## Configuration

After installation, verify the configuration files.

### Backend Environment

Setup writes service credentials under `/etc/ceph-hub` with root-only access.
The backend loads `backend.env` through systemd. The generated initial administrator password is in `service.env`. Existing database accounts retain their passwords on upgrades.
Use `NODE_EXTRA_CA_CERTS` in the backend service environment for a private cluster CA.

The admin sign-in page is at `/`. The client console, login and signup pages are at
`/client/`, `/client/login` and `/client/signup`. Both applications use API v1.
The backend serves `/api/v1` and the existing `/api` routes. Check database
readiness at `/api/v1/health/ready`. Prometheus and Grafana publish host ports
9095 and 3000 on loopback.

Client provisioning requires the site's Ceph helper scripts in
`/root/ceph_configuration_scripts` on the management host (override with `CEPH_SCRIPTS_DIR`). Verify that the
service account can access those scripts and the cluster inventory before enabling provisioning.

## Troubleshooting

### "Backend not starting"
Check the logs for errors:
```bash
tail -f /var/log/ceph-hub/backend.log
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
