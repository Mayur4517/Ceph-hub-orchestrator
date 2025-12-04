# 🚀 Ceph Hub Deployment Guide

## Quick Start

### Using the Deploy Script (Recommended)

```bash
# Full deployment (build frontend + restart backend)
/root/ceph-hub/deploy.sh deploy

# Quick restart (no rebuild)
/root/ceph-hub/deploy.sh restart

# Check status
/root/ceph-hub/deploy.sh status

# View logs
/root/ceph-hub/deploy.sh logs
```

## Available Commands

| Command | Description |
|---------|-------------|
| `./deploy.sh deploy` | Full deployment: build frontend + restart backend |
| `./deploy.sh restart` | Restart backend without rebuilding frontend |
| `./deploy.sh start` | Start backend only |
| `./deploy.sh stop` | Stop backend |
| `./deploy.sh build` | Build frontend only |
| `./deploy.sh status` | Check application status |
| `./deploy.sh logs` | Follow backend logs |

## Manual Deployment

### 1. Build Frontend
```bash
cd /root/ceph-hub/frontend
npm run build
```

### 2. Restart Backend
```bash
pkill -f "node index.js"
cd /root/ceph-hub/backend
nohup node index.js > /tmp/backend.log 2>&1 &
```

### 3. Check Status
```bash
pgrep -f "node.*index.js" && echo "Running" || echo "Stopped"
curl -s http://localhost:4000/api/clusters
```

## Systemd Service (Production)

### Install Service
```bash
sudo cp /root/ceph-hub/ceph-hub.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable ceph-hub
sudo systemctl start ceph-hub
```

### Manage Service
```bash
# Start
sudo systemctl start ceph-hub

# Stop
sudo systemctl stop ceph-hub

# Restart
sudo systemctl restart ceph-hub

# Status
sudo systemctl status ceph-hub

# View logs
sudo journalctl -u ceph-hub -f
```

## Access Application

- **Web Dashboard**: http://YOUR_IP:4000
- **API Endpoint**: http://YOUR_IP:4000/api/clusters
- **Terminal WebSocket**: ws://YOUR_IP:4000/terminal/socket.io

## Troubleshooting

### Backend won't start
```bash
# Check logs
tail -50 /tmp/backend.log

# Check if port is in use
ss -tln | grep :4000

# Kill any stuck processes
pkill -9 -f "node.*index.js"
```

### Frontend not loading
```bash
# Rebuild frontend
cd /root/ceph-hub/frontend
npm run build

# Check if dist folder exists
ls -la /root/ceph-hub/frontend/dist/
```

### Permission issues
```bash
# Fix ownership
chown -R root:root /root/ceph-hub

# Make scripts executable
chmod +x /root/ceph-hub/deploy.sh
chmod +x /root/ceph-hub/scripts/*
```

## File Locations

- **Backend**: `/root/ceph-hub/backend/`
- **Frontend**: `/root/ceph-hub/frontend/`
- **Scripts**: `/root/ceph-hub/scripts/`
- **Logs**: `/tmp/backend.log`
- **PID File**: `/tmp/ceph-hub-backend.pid`
- **Deploy Script**: `/root/ceph-hub/deploy.sh`
- **Service File**: `/root/ceph-hub/ceph-hub.service`

## Development Workflow

### Frontend Changes
```bash
cd /root/ceph-hub/frontend
npm run build
# No restart needed, just refresh browser (Ctrl+Shift+R)
```

### Backend Changes
```bash
/root/ceph-hub/deploy.sh restart
```

### Both Changes
```bash
/root/ceph-hub/deploy.sh deploy
```
