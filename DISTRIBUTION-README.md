# Ceph Hub - Clean Distribution Package

## 📦 Package Contents

This is a clean distribution of Ceph Hub with all source code and configuration files, excluding build artifacts and dependencies.

### ✅ Included:
- All source code (backend, frontend, scripts)
- Configuration files
- Documentation
- Setup scripts
- Docker configurations
- Database schemas

### ❌ Excluded (for smaller size):
- `node_modules/` - Install with `npm install`
- `dist/` and `build/` - Generated during build
- `.git/` - Version control history
- `.venv/` - Python virtual environment
- Log files and cache
- IDE configuration files

## 🚀 Quick Start

After extracting this zip:

```bash
# 1. Extract
unzip ceph-hub-clean.zip
cd ceph-hub/

# 2. Run automated setup
sudo ./setup.sh

# 3. Or manual setup:
# Install frontend dependencies
cd client-frontend && npm install && npm run build && cd ..
cd frontend && npm install && npm run build && cd ..

# Install backend dependencies
cd backend && npm install && cd ..

# Start services
./deploy.sh start
```

## 📋 Requirements

- Ubuntu/Debian Linux
- Node.js 18+
- Docker & Docker Compose
- PostgreSQL 14+
- Redis

## 📚 Documentation

After setup, access documentation at:
- http://your-ip:8000

Or build manually:
```bash
./deploy-docs.sh
```

## 🔗 Repository

- GitHub: https://github.com/Mayur4517/Final_ceph-hub

## 📄 License

See LICENSE file for details.

---

**Note**: This is a distribution package. For development, clone the full repository with git history.
