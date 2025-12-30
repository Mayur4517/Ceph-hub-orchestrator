# 📦 Ceph Hub - Clean Distribution Package

## Package Information

**File**: `ceph-hub-clean.tar.gz`  
**Size**: 27 MB (compressed)  
**Total Files**: 17,913 files  
**Created**: December 26, 2025  

---

## ✅ What's Included

### Source Code
- ✅ Backend (Node.js/Express)
- ✅ Client Frontend (React + Vite)
- ✅ Admin Frontend (React + Vite)
- ✅ All scripts and utilities

### Configuration
- ✅ Docker configurations
- ✅ Systemd service files
- ✅ Database schemas
- ✅ Grafana dashboards
- ✅ Prometheus configs

### Documentation
- ✅ Complete MkDocs documentation
- ✅ Setup guides
- ✅ User access docs
- ✅ Troubleshooting guides
- ✅ Architecture diagrams

### Scripts
- ✅ `setup.sh` - Automated setup
- ✅ `deploy.sh` - Service management
- ✅ `deploy-docs.sh` - Documentation builder
- ✅ All utility scripts in `scripts/`

---

## ❌ What's Excluded (for smaller package size)

- ❌ `node_modules/` - Dependencies (install with `npm install`)
- ❌ `dist/` and `build/` - Build artifacts (generated during build)
- ❌ `.git/` - Git history (clone from GitHub if needed)
- ❌ `.venv/` - Python virtual environment
- ❌ Log files
- ❌ Cache files
- ❌ IDE configuration files

---

## 🚀 Quick Start Guide

### 1. Extract the Package
```bash
tar -xzf ceph-hub-clean.tar.gz
cd ceph-hub/
```

### 2. Automated Setup (Recommended)
```bash
sudo ./setup.sh
```

This will:
- Install all system dependencies
- Configure PostgreSQL and Redis
- Install Node.js dependencies
- Build frontend applications
- Create systemd services
- Configure global commands

### 3. Manual Setup (Alternative)
```bash
# Install frontend dependencies and build
cd client-frontend
npm install
npm run build
cd ..

cd frontend
npm install
npm run build
cd ..

# Install backend dependencies
cd backend
npm install
cd ..

# Start services
./deploy.sh start
```

---

## 📋 System Requirements

### Operating System
- Ubuntu 20.04+ or Debian 11+
- Other Linux distributions supported with adjustments

### Software Dependencies
- Node.js 18.x or later
- Docker 20.10+ and Docker Compose
- PostgreSQL 14+
- Redis 6+
- Python 3.8+ (for documentation)

### Hardware Recommendations
- **Minimum**: 2 CPU cores, 4GB RAM, 20GB disk
- **Recommended**: 4 CPU cores, 8GB RAM, 50GB disk

---

## 🔧 Post-Installation

### Access Points
- **Admin Dashboard**: `http://your-ip:4000/admin`
- **Client Console**: `http://your-ip:4000/client`
- **Documentation**: `http://your-ip:8000`
- **Grafana**: `http://your-ip:3000`
- **Prometheus**: `http://your-ip:9095`

### Default Credentials
See `CREDENTIALS.txt` in the extracted folder for:
- Database credentials
- Admin web login
- Grafana access

### Global Commands (after setup)
- `ceph-hub-deploy status` - Check service status
- `ceph-hub-deploy restart` - Restart backend
- `ceph-hub-docs` - Deploy documentation

---

## 📚 Documentation

### Build Documentation Site
```bash
./deploy-docs.sh
```

Then access at: `http://your-ip:8000`

### Documentation Contents
- Installation guide
- System architecture
- User access management
- Provisioning workflows
- Troubleshooting
- CLI reference

---

## 🔗 Repository & Support

### GitHub Repository
- **Main**: https://github.com/Mayur4517/Final_ceph-hub
- **Mirror**: https://github.com/Mayur4517/Ceph-hub-Dashboard

### Features
- Multi-cluster Ceph management
- User signup with role-based access
- RBD image provisioning
- Grafana metrics integration
- Real-time cluster monitoring
- Automated setup scripts

---

## 🛠️ Troubleshooting

### Common Issues

**1. Port Conflicts**
```bash
# Check if ports are in use
sudo netstat -tulpn | grep -E '4000|3000|9095|8000'
```

**2. Service Not Starting**
```bash
# Check logs
journalctl -u ceph-hub -n 50
tail -f /var/log/ceph-hub/backend.log
```

**3. Database Connection Issues**
```bash
# Verify PostgreSQL
sudo systemctl status postgresql
sudo -u postgres psql -c '\l'
```

---

## 📄 File Structure

```
ceph-hub/
├── backend/              # Node.js backend
├── client-frontend/      # React client UI
├── frontend/             # React admin UI
├── scripts/              # Utility scripts
├── monitoring/           # Grafana + Prometheus
├── docs/                 # MkDocs documentation
├── services/             # Systemd service files
├── setup.sh              # Main setup script
├── deploy.sh             # Deployment manager
├── deploy-docs.sh        # Documentation builder
└── CREDENTIALS.txt       # Default credentials
```

---

## 🔐 Security Notes

1. **Change Default Passwords**: Update all default credentials after installation
2. **Firewall**: Configure firewall rules for production
3. **HTTPS**: Set up SSL/TLS for production deployments
4. **Database**: Secure PostgreSQL with strong passwords
5. **JWT Secret**: Generate new JWT secret for production

---

## 📧 Distribution Notes

**Package Type**: Clean Source Distribution  
**Build Required**: Yes (run `npm install` and `npm run build`)  
**Configuration Required**: Yes (run `setup.sh` or manual setup)  

This package contains only source code and configuration.  
All dependencies and build artifacts are excluded to reduce size.

For a complete deployment-ready package, consider using Docker images or running the setup script.

---

**Happy Deploying!** 🚀
