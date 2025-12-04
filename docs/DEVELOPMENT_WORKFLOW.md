# 🚀 Development Workflow Guide

## Understanding the Architecture

```
┌─────────────────┐      ┌──────────────────┐      ┌─────────────┐
│   Your Code     │      │  Build Process   │      │   Browser   │
│   (src/)        │ ───> │  (npm run build) │ ───> │  Sees This  │
└─────────────────┘      └──────────────────┘      └─────────────┘
     .jsx files            Vite bundles into         dist/ files
     .css files            optimized JS/CSS          served by backend
```

---

## 🎯 SCENARIO 1: Frontend Changes (Dashboard, UI, Components)

### Files You Modify:
- `/root/ceph-hub-all/combined-app/src/**/*.jsx`
- `/root/ceph-hub-all/combined-app/src/**/*.css`
- `/root/ceph-hub-all/combined-app/src/**/*.js`

### Steps Required:

#### Step 1: Build Frontend ⚙️
```bash
cd /root/ceph-hub-all/combined-app
npm run build
```

**Why?**
- React JSX cannot run directly in browsers
- Vite bundles all your code into optimized JavaScript
- Compiles JSX → JavaScript
- Minifies code for performance
- Creates `dist/` folder with production files

**Output:**
```
dist/
├── index.html           (Entry point)
├── assets/
│   ├── index-ABC123.js  (All your React code bundled)
│   └── index-XYZ789.css (All your styles)
```

**Time:** ~4-5 seconds

#### Step 2: Backend Serves the New Files ✅
**Already Done!** Backend automatically serves from `dist/` folder.

No restart needed if you only changed frontend.

#### Step 3: View in Browser 🌐
```bash
# Just refresh browser at:
http://10.51.241.118:4000
```

**Important:** Hard refresh to clear cache:
- **Chrome/Firefox**: Ctrl + Shift + R
- **Mac**: Cmd + Shift + R

---

## 🎯 SCENARIO 2: Backend Changes (APIs, Server Logic)

### Files You Modify:
- `/root/ceph-hub-all/packages/ceph-hub-backend/index.js`
- `/root/ceph-hub-all/packages/ceph-hub-backend/ceph-client.js`
- `/root/ceph-hub-all/packages/ceph-hub-backend/*.js`

### Steps Required:

#### Step 1: Restart Backend 🔄
```bash
# Kill current backend
pkill -f "node index.js"

# Start new backend
cd /root/ceph-hub-all/packages/ceph-hub-backend
nohup node index.js > /tmp/backend.log 2>&1 &

# Verify it's running
lsof -ti:4000
```

**Why?**
- Node.js loads code into memory when it starts
- Changes to `.js` files don't auto-reload
- Must restart to load new code

**No Build Needed:** Node.js runs JavaScript directly.

**Time:** ~2-3 seconds

#### Step 2: View in Browser 🌐
```bash
# Refresh browser
http://10.51.241.118:4000
```

---

## 🎯 SCENARIO 3: Both Frontend + Backend Changes

### Steps Required:

#### Step 1: Build Frontend First ⚙️
```bash
cd /root/ceph-hub-all/combined-app
npm run build
```

#### Step 2: Restart Backend 🔄
```bash
pkill -f "node index.js"
cd /root/ceph-hub-all/packages/ceph-hub-backend
nohup node index.js > /tmp/backend.log 2>&1 &
```

#### Step 3: Hard Refresh Browser 🌐
```bash
Ctrl + Shift + R
```

---

## 🚀 Quick Command Cheatsheet

### Frontend Only Changes:
```bash
cd /root/ceph-hub-all/combined-app && npm run build
# Then refresh browser
```

### Backend Only Changes:
```bash
pkill -f "node index.js" && \
cd /root/ceph-hub-all/packages/ceph-hub-backend && \
nohup node index.js > /tmp/backend.log 2>&1 &
# Then refresh browser
```

### Both Changes (Complete Rebuild):
```bash
# Build frontend
cd /root/ceph-hub-all/combined-app && npm run build && \

# Restart backend
pkill -f "node index.js" && \
cd /root/ceph-hub-all/packages/ceph-hub-backend && \
nohup node index.js > /tmp/backend.log 2>&1 &

# Verify
echo "Backend PID: $(lsof -ti:4000)"
```

---

## ❓ Why So Many Steps?

### 1. **Why Build Frontend?**
**Problem:** Browsers can't run JSX or modern ES6+ directly
**Solution:** Vite converts it to browser-compatible JavaScript

**Example:**
```jsx
// Your code (JSX):
<Box sx={{ color: 'primary.main' }}>Hello</Box>

// After build (JavaScript):
React.createElement(Box, { sx: { color: 'primary.main' } }, "Hello")
```

### 2. **Why Restart Backend?**
**Problem:** Node.js caches code in memory
**Solution:** Kill process and start fresh to load new code

**Alternative (Not Setup Yet):** Use `nodemon` for auto-restart
```bash
npm install -g nodemon
nodemon index.js  # Auto-restarts on file changes
```

### 3. **Why Hard Refresh Browser?**
**Problem:** Browser caches old JavaScript files
**Solution:** Ctrl+Shift+R forces re-download

---

## 🔍 Debugging Tips

### Check if Frontend Built:
```bash
ls -lh /root/ceph-hub-all/combined-app/dist/assets/*.js
# Should show recent timestamp
```

### Check if Backend Running:
```bash
lsof -ti:4000  # Shows PID if running
tail -f /tmp/backend.log  # Watch logs live
```

### Test API Directly:
```bash
curl http://localhost:4000/api/overview-all | jq .
```

### Check Browser Console:
Press F12 → Console tab → Look for errors

---

## 🎓 Understanding the Flow

```
┌────────────────────────────────────────────────────────────┐
│  1. You edit: MultiClusterDashboard.jsx                   │
│                                                             │
│  2. Run: npm run build                                     │
│     → Vite reads src/                                      │
│     → Compiles JSX to JS                                   │
│     → Bundles all imports                                  │
│     → Outputs to dist/                                     │
│                                                             │
│  3. Backend serves dist/index.html                         │
│     → Browser loads index.html                             │
│     → index.html includes <script src="assets/index-*.js"> │
│     → Browser downloads and runs your code                 │
│                                                             │
│  4. Your changes appear in browser! 🎉                     │
└────────────────────────────────────────────────────────────┘
```

---

## 💡 Pro Tips

### 1. **Watch Mode (Coming Soon)**
```bash
# Frontend auto-rebuild on save
cd /root/ceph-hub-all/combined-app
npm run dev  # Starts dev server with hot reload
```

### 2. **Check Build Size**
```bash
cd /root/ceph-hub-all/combined-app
npm run build | grep "dist/"
# Look for: dist/assets/index-*.js size
```

### 3. **Verify Your Changes Applied**
```bash
# Check build timestamp
stat -c "%y" /root/ceph-hub-all/combined-app/dist/assets/*.js | tail -1

# Should be recent (within last few minutes)
```

---

## 📝 Common Mistakes

### ❌ Mistake 1: Editing Files but Not Building
```
Edit dashboard → Refresh browser → No changes
```
**Fix:** Always run `npm run build` after frontend changes

### ❌ Mistake 2: Build but Old Cache
```
npm run build → Refresh browser → Still old version
```
**Fix:** Hard refresh with Ctrl+Shift+R

### ❌ Mistake 3: Backend Changes but No Restart
```
Edit index.js → Refresh browser → Old behavior
```
**Fix:** Kill and restart Node.js process

---

## 🎯 One-Command Workflow

Save this as an alias:
```bash
# Add to ~/.bashrc
alias rebuild-dashboard='cd /root/ceph-hub-all/combined-app && npm run build && pkill -f "node index.js" && cd /root/ceph-hub-all/packages/ceph-hub-backend && nohup node index.js > /tmp/backend.log 2>&1 & && sleep 2 && echo "✅ Done! Refresh browser at http://10.51.241.118:4000"'
```

Then just run:
```bash
rebuild-dashboard
```

---

## 📊 Performance Stats

| Operation | Time | Why Needed |
|-----------|------|------------|
| Frontend Build | 4-5s | JSX → JavaScript conversion |
| Backend Restart | 2-3s | Load new code into memory |
| Browser Refresh | <1s | Download new files |
| **Total** | **~7s** | Complete workflow |

---

**Created:** December 2, 2025  
**Location:** `/root/ceph-hub-all/DEVELOPMENT_WORKFLOW.md`
