# Ceph Hub - AI Coding Agent Instructions

## Project Overview
Ceph Hub is a multi-cluster Ceph management platform with a Node.js/Express backend, React/Vite frontend, and 25+ bash scripts for cluster orchestration. It provides a unified dashboard to monitor, provision, and manage multiple independent Ceph storage clusters from a single hub node.

## Architecture

### Three-Layer System
1. **Bash Scripts** (`/root/ceph-hub/scripts/`) - Direct cluster operations via SSH and `cephadm`
2. **Backend API** (`backend/index.js`) - Express server on port 4000, serves frontend + APIs
3. **Frontend** (`frontend/src/`) - React SPA with Material-UI, built to `frontend/dist/`

### Critical Data Flow
```
Browser → Backend API → CephClient → Ceph Dashboard API (HTTPS:8443)
                     ↓
                  Bash Scripts → SSH → cephadm commands
```

**Key**: Backend is a monolith serving both static files AND APIs. No separate frontend server in production.

## State Management (Critical)

### Cluster Registry
- **Inventory**: `/root/.ceph-hub-inventory` - Format: `cluster-name=ip1,ip2,ip3`
- **Credentials**: `/root/.ceph-hub-credentials` - Format: `cluster-name:username:password`
- **Tokens**: `/tmp/ceph-hub-tokens/cluster-name.token` - Cached 7-hour lifetime

**Warning**: These files are ground truth. Always sync after cluster operations.

### CephClient Pattern (`backend/ceph-client.js`)
```javascript
// Token caching is built-in - do NOT request tokens in loops
const client = new CephClient('cluster-name');
const overview = await client.getOverview();
```

## Development Workflows

### Frontend Changes (JSX/CSS)
```bash
cd /root/ceph-hub/frontend && npm run build
# Restart NOT needed - backend serves from dist/
# Hard refresh: Ctrl+Shift+R
```

### Backend Changes
```bash
pkill -f "node index.js"
cd /root/ceph-hub/backend && node index.js
# Or background: nohup node index.js > /tmp/backend.log 2>&1 &
```

### Scripts Changes
Scripts are directly executable - no build. Test with: `/root/ceph-hub/scripts/ceph-hub <command> --help`

## Critical Conventions

### 1. API Version Handling
Ceph Dashboard API requires specific versions per endpoint (see `ceph-api-common.sh`):
- `/api/health`: v1.0
- `/api/service/*`: v2.0
- `/api/osd/*`: v1.1
- `/api/host/*`: v1.3

Always set `Accept: application/vnd.ceph.api.v{X}.{Y}+json`

### 2. SSH Execution Pattern
```bash
# From hub to cluster nodes
ssh root@$MGR_IP "cephadm shell -- ceph orch host add node2"
```
**Never** run `cephadm` commands directly on hub - always SSH to cluster nodes.

### 3. Error Handling
Frontend uses `clusterDataValidator.js` for safety:
```javascript
import { validateClusterData } from '../utils/clusterDataValidator';
const sanitized = data.map(validateClusterData);
```
**Always validate** external data before rendering - prevents crashes from offline clusters.

### 4. Terminal Integration
Backend uses `node-pty` + Socket.IO at `/terminal/socket.io`. Frontend connects via `socket.io-client`:
```javascript
const socket = io({ path: '/terminal/socket.io' });
```

## Script Execution

### Primary CLI: `ceph-hub`
All operations route through `/root/ceph-hub/scripts/ceph-hub`:
```bash
ceph-hub create my-cluster 10.0.0.1 10.0.0.2
ceph-hub import existing-cluster 10.0.0.5
ceph-hub my-cluster ceph -s  # Pass-through to cluster
```

### Backend Script Execution
```javascript
exec(`${SCRIPT_DIR}/create-ceph-cluster.sh ${name} ${hosts.join(' ')}`, 
     { env: { ...process.env, HUB_CEPH_VERSION: version } });
```
**Pattern**: Scripts read env vars for options (HUB_CEPH_VERSION, HUB_DASHBOARD_USER, etc.)

## Common Pitfalls

1. **Token Expiry**: Tokens last 7 hours. CephClient auto-refreshes - don't bypass it.
2. **Inventory Sync**: After any cluster creation/deletion, inventory file must update. Scripts handle this.
3. **Async Operations**: Cluster provisioning takes 5-15 minutes. Use SSE for real-time updates (see `/api/clusters POST` in `backend/index.js`).
4. **Self-Signed Certs**: All HTTPS uses `rejectUnauthorized: false` (development setup).
5. **Version Compatibility**: Cephadm version must match target Ceph version (download from `https://download.ceph.com/rpm-${VERSION}/el9/noarch/cephadm`).

## Key Files Reference

- `backend/ceph-client.js` - API wrapper with token caching
- `backend/index.js:676-750` - Terminal Socket.IO handler
- `frontend/src/pages/MultiClusterDashboard.jsx` - Main monitoring view
- `frontend/src/utils/clusterDataValidator.js` - Data safety layer
- `scripts/ceph-api-common.sh` - Shared API functions for bash scripts
- `scripts/ceph-hub` - CLI entrypoint with full help documentation

## Testing

No automated tests yet. Validation script available:
```bash
/root/ceph-hub/docs/PROVISIONING_TEST_REPORT.md  # 98% pass rate
```

## When Lost
1. Check `/root/.ceph-hub-inventory` for registered clusters
2. Review `docs/DEVELOPMENT_WORKFLOW.md` for detailed workflows
3. Use `ceph-hub --help` for comprehensive command reference
4. Backend logs: `tail -f /tmp/backend.log` (if running in background)
