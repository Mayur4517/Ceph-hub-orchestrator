# ⚡ Quick Reference Card

## 🎯 What Did I Change?

### Changed Dashboard/UI Files? (.jsx, .css)
```bash
cd /root/ceph-hub-all/combined-app && npm run build
# Then: Ctrl+Shift+R in browser
```

### Changed Backend/API Files? (.js in backend/)
```bash
pkill -f "node index.js" && \
cd /root/ceph-hub-all/packages/ceph-hub-backend && \
nohup node index.js > /tmp/backend.log 2>&1 &
# Then: Refresh browser
```

### Changed Both?
```bash
# Step 1: Build frontend
cd /root/ceph-hub-all/combined-app && npm run build

# Step 2: Restart backend  
pkill -f "node index.js" && \
cd /root/ceph-hub-all/packages/ceph-hub-backend && \
nohup node index.js > /tmp/backend.log 2>&1 &

# Step 3: Hard refresh browser (Ctrl+Shift+R)
```

---

## 📁 File Locations Quick Map

| What | Where | Need to Build? |
|------|-------|----------------|
| Dashboard code | `combined-app/src/pages/MultiClusterDashboard.jsx` | ✅ Yes |
| Widget logic | `combined-app/src/components/*.jsx` | ✅ Yes |
| Styles | `combined-app/src/**/*.css` | ✅ Yes |
| Data validator | `combined-app/src/utils/clusterDataValidator.js` | ✅ Yes |
| Backend APIs | `packages/ceph-hub-backend/index.js` | ❌ No (just restart) |
| Ceph client | `packages/ceph-hub-backend/ceph-client.js` | ❌ No (just restart) |

---

## 🔍 Verify Your Changes

```bash
# Check frontend build time
stat -c "%y" /root/ceph-hub-all/combined-app/dist/assets/*.js | tail -1

# Check backend is running
lsof -ti:4000 && echo "✅ Backend running" || echo "❌ Backend stopped"

# Test API
curl -s http://localhost:4000/api/overview-all | jq 'length'
```

---

## 🎯 One-Liner for Everything

```bash
cd /root/ceph-hub-all/combined-app && npm run build && pkill -f "node index.js" && cd /root/ceph-hub-all/packages/ceph-hub-backend && nohup node index.js > /tmp/backend.log 2>&1 & && sleep 2 && echo "✅ Ready! Refresh: http://10.51.241.118:4000 (Ctrl+Shift+R)"
```

---

## ❓ Why All This?

**Frontend (React):**
- Browser can't run JSX
- Must compile to JavaScript
- Takes 4-5 seconds

**Backend (Node.js):**
- Code cached in memory
- Must restart to load changes
- Takes 2-3 seconds

**Browser:**
- Caches old files
- Must hard refresh
- Takes <1 second

**Total: ~7 seconds** for complete workflow

