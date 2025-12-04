Port 4000 (Single Server)
    │
    ├─ Request: http://10.51.241.118:4000/api/overview-all
    │  → Backend handles it → Returns JSON data
    │
    ├─ Request: http://10.51.241.118:4000/
    │  → Backend serves index.html from /root/ceph-hub/frontend/dist/
    │
    └─ Request: http://10.51.241.118:4000/assets/main.js
       → Backend serves static file from frontend/dist/assets/# Ceph Hub - Multi-Cluster Management Platform

A comprehensive web-based platform for managing multiple Ceph clusters from a single dashboard.

## 🏗️ Project Structure

```
/root/ceph-hub/
├── backend/              # Node.js + Express API server
│   ├── index.js         # Main server (port 4000)
│   ├── ceph-client.js   # Ceph Dashboard API wrapper
│   └── package.json     # Backend dependencies
├── frontend/            # React + Vite dashboard UI
│   ├── dist/           # Production build
│   ├── src/            # Source code
│   └── package.json    # Frontend dependencies
├── scripts/            # Bash scripts for cluster operations
│   ├── ceph-hub        # Main CLI tool
│   ├── create-ceph-cluster.sh
│   ├── overview-all-clusters.sh
│   └── ... (25+ scripts)
└── README.md           # This file

/root/Documentation/     # All documentation (14 files)
├── DEVELOPMENT_WORKFLOW.md
├── QUICK_REFERENCE.md
└── ... (other guides)
```

## 🚀 Quick Start

### Start Backend
```bash
cd /root/ceph-hub/backend
node index.js
# Or in background:
nohup node index.js > /tmp/backend.log 2>&1 &
```

### Access Dashboard
- **URL**: http://10.51.241.118:4000
- **API**: http://localhost:4000/api/overview-all

### Use CLI Tools
```bash
# List clusters
/root/ceph-hub/scripts/list-ceph-clusters.sh

# Get overview
/root/ceph-hub/scripts/overview-all-clusters.sh

# Create cluster
/root/ceph-hub/scripts/create-ceph-cluster.sh <name> <host1> <host2>
```

## 🔧 Development

### Frontend Development
```bash
cd /root/ceph-hub/frontend
npm install
npm run dev          # Development server (port 5173)
npm run build        # Production build to dist/
```

### Backend Development
```bash
cd /root/ceph-hub/backend
npm install
node index.js        # Restart to see changes
```

### After Code Changes
1. **Frontend**: `cd frontend && npm run build`
2. **Backend**: `pkill -f "node index.js" && cd backend && node index.js`
3. **Test**: Visit http://10.51.241.118:4000

See `/root/Documentation/DEVELOPMENT_WORKFLOW.md` for detailed workflow.

## 📚 Documentation

All documentation is in `/root/Documentation/`:
- `DEVELOPMENT_WORKFLOW.md` - Complete development guide
- `QUICK_REFERENCE.md` - Common commands cheatsheet
- `DASHBOARD_MONITORING_SETUP.md` - Setup instructions
- And 11 more guides...

## 🏗️ Architecture

```
User Browser
    ↓
Frontend (React) - Port 4000
    ↓
Backend API (Express) - Port 4000
    ↓ ↓ ↓
Redis Cache ← Ceph Dashboard APIs (cluster1, cluster2, cluster3)
```

## 📁 Configuration Files

- **Inventory**: `/root/.ceph-hub-inventory` (cluster list)
- **Credentials**: `/root/.ceph-hub-credentials` (dashboard passwords)
- **Tokens**: `/tmp/ceph-hub-tokens/` (cached JWT tokens)
- **Backend Log**: `/tmp/backend.log`

## 🛠️ Services

```bash
# Cache updater (runs every 30 seconds)
systemctl status ceph-hub-cache.timer
systemctl status ceph-hub-cache.service

# View logs
journalctl -u ceph-hub-cache.service -f
```

## 🔍 Monitoring

```bash
# Check backend
curl -s http://localhost:4000/api/overview-all | jq 'length'

# Check cache
curl -s http://localhost:4000/api/cache/overview-all | jq '.'

# Check Redis
podman exec ceph-hub-redis redis-cli GET "ceph-hub:cache:all-clusters"
```

## 📊 Current Status

- **Clusters**: 3 active
- **Pools**: 1 total
- **Hosts**: 4 total
- **Backend**: Running on port 4000
- **Cache**: Updating every 30 seconds

## 🆘 Troubleshooting

### Backend not starting
```bash
cd /root/ceph-hub/backend
npm install
node index.js
# Check logs: tail -f /tmp/backend.log
```

### Dashboard showing no data
```bash
# Check backend API
curl http://localhost:4000/api/overview-all

# Check cache service
systemctl status ceph-hub-cache.service

# Restart cache
systemctl restart ceph-hub-cache.service
```

### Token errors
```bash
# Regenerate all tokens
/root/ceph-hub/scripts/ceph-hub-credential-sync.sh
```

## 📝 Notes

- **Default Password**: All clusters use `Admin@123` for dashboard
- **API Version**: Ceph Dashboard API v1.0
- **Node Version**: v20.19.5
- **Redis**: Running in Podman container `ceph-hub-redis`

---

**For detailed development workflow, see**: `/root/Documentation/DEVELOPMENT_WORKFLOW.md`
# Ceph-hub-Dashboard
