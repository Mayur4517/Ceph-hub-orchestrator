# Ceph Hub - Technical Documentation

**Complete Implementation Guide: Architecture, Data Flow, and Internal Workings**

## Table of Contents

1. [System Architecture](#system-architecture)
2. [Authentication & Token Management](#authentication--token-management)
3. [Data Fetching & API Communication](#data-fetching--api-communication)
4. [Caching System](#caching-system)
5. [Real-Time Data & Live Updates](#real-time-data--live-updates)
6. [Frontend Architecture](#frontend-architecture)
7. [Backend Implementation](#backend-implementation)
8. [Script System](#script-system)
9. [Cluster Operations](#cluster-operations)
10. [Terminal Integration](#terminal-integration)
11. [Metrics & Monitoring](#metrics--monitoring)
12. [File & Data Storage](#file--data-storage)

---

## 1. System Architecture

### Overview

Ceph Hub is a three-layer monolithic application:

```
┌─────────────────────────────────────────────────────────────┐
│                       BROWSER (Client)                       │
│              React SPA served from backend                   │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTP/HTTPS + WebSocket
┌──────────────────────▼──────────────────────────────────────┐
│                   BACKEND (Node.js/Express)                  │
│  - Port 4000: Static files + REST API + Socket.IO           │
│  - CephClient: Token management & API wrapper                │
│  - Metrics storage (file-based)                              │
└──────────┬───────────────────────────┬───────────────────────┘
           │                           │
           │ Spawns/Executes           │ HTTPS API Calls
           │                           │
┌──────────▼───────────┐      ┌────────▼─────────────────────┐
│   BASH SCRIPTS       │      │   Ceph Dashboard APIs         │
│  /usr/local/bin/     │      │   (Port 8443 on each cluster) │
│  - SSH to nodes      │      │   - /api/auth                 │
│  - cephadm commands  │      │   - /api/health               │
│  - Docker/Podman     │      │   - /api/osd, /api/pool, etc. │
└──────────────────────┘      └───────────────────────────────┘
```

### Component Interaction

**Request Flow Example: Get Cluster Overview**

1. Browser → GET `/api/clusters/my-cluster/overview`
2. Backend creates `CephClient('my-cluster')`
3. CephClient:
   - Reads inventory file → Gets manager IP
   - Reads credentials file → Gets username/password
   - Checks token cache (`/tmp/ceph-hub-tokens/my-cluster.token`)
   - If no valid token → POST to `https://<mgr-ip>:8443/api/auth`
   - Caches token with 7-hour lifetime
4. CephClient makes parallel API calls to Ceph Dashboard:
   - `/api/summary`, `/api/pool`, `/api/osd`, `/api/host`, `/api/service`, `/api/block/image`, `/api/health/full`, `/api/fs`, `/api/rgw/daemon`
5. Backend normalizes data structure
6. Returns JSON to browser
7. React updates UI with validated data

---

## 2. Authentication & Token Management

### Token Lifecycle

**File:** `backend/ceph-client.js`

#### Token Storage

```javascript
const TOKEN_DIR = '/tmp/ceph-hub-tokens';
// Format: /tmp/ceph-hub-tokens/<cluster-name>.token
// Content: Plain text JWT token from Ceph Dashboard
// Lifetime: 7 hours (25200 seconds)
```

#### Token Retrieval Process

```javascript
async getToken() {
    const tokenPath = path.join(TOKEN_DIR, `${this.clusterName}.token`);
    
    // 1. Check cached token
    try {
        const stats = await fs.stat(tokenPath);
        const now = new Date();
        const age = (now - stats.mtime) / 1000;
        
        if (age < 25200) { // 7 hours
            this.token = (await fs.readFile(tokenPath, 'utf8')).trim();
            return this.token;
        }
    } catch (err) {
        // Token doesn't exist or is expired
    }
    
    // 2. Request new token
    if (!this.mgrIp) await this.loadConfig();
    
    const response = await axios.post(
        `https://${this.mgrIp}:8443/api/auth`,
        { username: this.username, password: this.password },
        {
            httpsAgent: new https.Agent({ rejectUnauthorized: false }),
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/vnd.ceph.api.v1.0+json'
            }
        }
    );
    
    this.token = String(response.data.token).trim();
    
    // 3. Cache token to disk
    await fs.writeFile(tokenPath, this.token, 'utf8');
    
    return this.token;
}
```

#### Auto-Refresh on 401

When a token expires mid-operation:

```javascript
async request(method, endpoint, data = null) {
    if (!this.token) await this.getToken();
    
    try {
        // Make request with token
        const response = await axios({
            method,
            url: `https://${this.mgrIp}:8443${endpoint}`,
            headers: {
                'Authorization': `Bearer ${this.token}`,
                'Accept': `application/vnd.ceph.api.v${apiVersion}+json`
            }
        });
        return response.data;
    } catch (err) {
        if (err.response?.status === 401) {
            // Token expired - delete cache and retry
            await fs.unlink(tokenPath);
            this.token = null;
            await this.getToken();
            
            // Retry request with fresh token
            const response = await axios(/* same config */);
            return response.data;
        }
        throw err;
    }
}
```

### Credential Management

**Files:**
- `/root/.ceph-hub-inventory` - Cluster registry with IPs
- `/root/.ceph-hub-credentials` - Username/password pairs

**Inventory Format:**
```
cluster-name=ip1,ip2,ip3
my-cluster=10.0.0.1,10.0.0.2,10.0.0.3
prod-cluster=192.168.1.10,192.168.1.11
```

**Credentials Format:**
```
cluster-name:username:password
my-cluster:admin:MySecurePass123
prod-cluster:admin:AnotherPass456
```

**Loading Logic:**
```javascript
async loadConfig() {
    // 1. Read inventory
    const inventory = await fs.readFile(INVENTORY_FILE, 'utf8');
    const clusterLine = inventory.split('\n')
        .find(line => line.startsWith(`${this.clusterName}=`));
    
    const ips = clusterLine.split('=')[1];
    this.mgrIp = ips.split(',')[0]; // Use first IP as manager
    
    // 2. Read credentials
    const credentials = await fs.readFile(CREDENTIALS_FILE, 'utf8');
    const credLine = credentials.split('\n')
        .find(line => line.startsWith(`${this.clusterName}:`));
    
    const parts = credLine.split(':');
    this.username = parts[1];
    this.password = parts[2]; // May contain ':', so join rest
}
```

### API Version Management

Ceph Dashboard requires specific API versions per endpoint:

```javascript
getApiVersionForEndpoint(endpoint) {
    if (endpoint.includes('/service')) return '2.0';
    if (endpoint.includes('/block/image')) return '2.0';
    if (endpoint.includes('/osd')) return '1.1';
    if (endpoint.includes('/host')) return '1.3';
    return '1.0'; // Default
}
```

**Script Implementation:** `scripts/ceph-api-common.sh`

```bash
api_request() {
    local endpoint=$1
    local token=$2
    local api_version="v1.0"
    
    case "$endpoint" in
        */service*) api_version="v2.0" ;;
        */block/image*) api_version="v2.0" ;;
        */osd*) api_version="v1.1" ;;
        */host*) api_version="v1.3" ;;
    esac
    
    curl -s -k \
        -H "Authorization: Bearer $token" \
        -H "Accept: application/vnd.ceph.api.${api_version}+json" \
        "https://${mgr_ip}:8443${endpoint}"
}
```

---

## 3. Data Fetching & API Communication

### Backend CephClient Implementation

**File:** `backend/ceph-client.js`

#### Parallel Data Fetching

```javascript
async getOverview() {
    if (!this.mgrIp) await this.loadConfig();
    
    const endpoints = {
        summary: '/api/summary',
        pools: '/api/pool',
        osds: '/api/osd',
        hosts: '/api/host',
        services: '/api/service',
        images: '/api/block/image',
        health: '/api/health/full',
        fs: '/api/fs',
        rgw: '/api/rgw/daemon'
    };
    
    const defaultValues = {
        summary: {},
        pools: [],
        osds: [],
        hosts: [],
        services: [],
        images: [],
        health: {},
        fs: {},
        rgw: {}
    };
    
    // Parallel fetch with error handling
    const promises = Object.entries(endpoints).map(async ([key, url]) => {
        try {
            const data = await this.request('GET', url);
            return [key, data];
        } catch (err) {
            console.error(`Failed to fetch ${key}:`, err.message);
            return [key, defaultValues[key]]; // Safe fallback
        }
    });
    
    const results = await Promise.all(promises);
    const data = Object.fromEntries(results);
    
    // Normalize data structure for frontend
    return this.normalizeData(data);
}
```

#### Data Normalization

```javascript
normalizeData(data) {
    data.summary = data.summary || {};
    
    // Ensure OSD stats exist
    if (!data.summary.osd_stats) {
        const osdCount = Array.isArray(data.osds) ? data.osds.length : 0;
        data.summary.osd_stats = {
            num_osds: osdCount,
            num_up_osds: osdCount,
            num_in_osds: osdCount
        };
    }
    
    // Normalize storage statistics
    data.health = data.health || {};
    data.health.df = data.health.df || {};
    const dfStats = data.health.df.stats || {};
    
    data.health.df.stats = {
        total_bytes: dfStats.total_bytes || dfStats.total || 0,
        total_used_bytes: dfStats.total_used_bytes || dfStats.used || 0,
        total_avail_bytes: dfStats.total_avail_bytes || dfStats.avail || 0,
        ...dfStats
    };
    
    return {
        cluster_name: this.clusterName,
        ...data
    };
}
```

### Backend API Endpoints

**File:** `backend/index.js`

#### Single Cluster Overview

```javascript
app.get('/api/clusters/:name/overview', async (req, res) => {
    const { name } = req.params;
    try {
        const client = new CephClient(name);
        const overview = await client.getOverview();
        res.json(overview);
    } catch (err) {
        console.error(`Error fetching overview for ${name}:`, err);
        res.status(500).json({ error: err.message });
    }
});
```

#### Multi-Cluster Overview (Direct)

```javascript
app.get('/api/overview-all', async (req, res) => {
    const clusters = await getInventory(); // Read from inventory file
    
    const promises = clusters.map(async (cluster) => {
        try {
            const client = new CephClient(cluster.name);
            return await client.getOverview();
        } catch (err) {
            console.error(`Failed for ${cluster.name}:`, err.message);
            return {
                cluster_name: cluster.name,
                error: err.message,
                status: 'unreachable'
            };
        }
    });
    
    const results = await Promise.all(promises);
    res.json(results);
});
```

---

## 4. Caching System

### Redis-Based Caching

**Architecture:**
```
┌──────────────────┐
│  Cron Job        │  Every 30 seconds
│  update-cache.sh │──────┐
└──────────────────┘      │
                          ▼
                 ┌────────────────────┐
                 │   Redis Container  │
                 │  ceph-hub-redis    │
                 │  Key: ceph-hub:    │
                 │  cache:all-clusters│
                 └────────────────────┘
                          │
                          │ Read
                          ▼
              ┌───────────────────────┐
              │  Backend API          │
              │  /api/cache/overview- │
              │  all                  │
              └───────────────────────┘
                          │
                          ▼
                   ┌─────────────┐
                   │  Frontend   │
                   └─────────────┘
```

### Cache Update Script

**File:** `scripts/update-ceph-hub-cache.sh`

```bash
#!/bin/bash
REDIS_CONTAINER="ceph-hub-redis"
REDIS_KEY="ceph-hub:cache:all-clusters"
BACKEND_URL="http://localhost:4000/api/overview-all"

# 1. Fetch fresh data from backend
DATA=$(curl -s --connect-timeout 10 "$BACKEND_URL" 2>/dev/null)

if [ $? -eq 0 ] && [ -n "$DATA" ]; then
    # 2. Write to Redis
    echo "$DATA" | podman exec -i "$REDIS_CONTAINER" \
        redis-cli -x SET "$REDIS_KEY" >/dev/null 2>&1
    
    if [ $? -eq 0 ]; then
        echo "[$(date '+%Y-%m-%d %H:%M:%S')] Cache updated"
        exit 0
    else
        echo "[$(date '+%Y-%m-%d %H:%M:%S')] Redis write failed" >&2
        exit 1
    fi
else
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] Backend fetch failed" >&2
    exit 1
fi
```

### Cache Read Endpoint

**File:** `backend/index.js`

```javascript
app.get('/api/cache/overview-all', async (req, res) => {
    const REDIS_KEY = 'ceph-hub:cache:all-clusters';
    const REDIS_CONTAINER = 'ceph-hub-redis';
    
    try {
        // Execute redis-cli in container
        const cmd = `podman exec -i ${REDIS_CONTAINER} redis-cli GET ${REDIS_KEY}`;
        
        exec(cmd, { maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
            if (err) {
                console.error('Redis read failed:', stderr);
                return res.status(500).json({
                    error: 'Failed to read cache',
                    detail: stderr
                });
            }
            
            const body = stdout.trim();
            
            // Handle empty cache
            if (!body || body === '(nil)') {
                console.warn('No cache data, returning empty array');
                return res.json([]);
            }
            
            try {
                const data = JSON.parse(body);
                return res.json(data);
            } catch (e) {
                console.warn('Cache not JSON, returning raw');
                return res.json({ raw: body });
            }
        });
    } catch (err) {
        console.error('Cache read error:', err.message);
        res.status(500).json({ error: err.message });
    }
});
```

### Cron Configuration

**Setup:** Run every 30 seconds

```bash
# Add to crontab
* * * * * /usr/local/bin/update-ceph-hub-cache.sh
* * * * * sleep 30; /usr/local/bin/update-ceph-hub-cache.sh
```

### Why Caching?

1. **Reduced API Load:** Prevents hammering Ceph Dashboard APIs
2. **Faster Response:** Redis lookup ~1ms vs API call ~500ms
3. **Resilience:** Returns last known good data if cluster is temporarily unreachable
4. **Scalability:** Supports many concurrent dashboard viewers

---

## 5. Real-Time Data & Live Updates

### Frontend Polling Strategy

**File:** `frontend/src/pages/MultiClusterDashboard.jsx`

#### Auto-Refresh Implementation

```javascript
const [clusters, setClusters] = useState([]);
const [timeSeriesData, setTimeSeriesData] = useState([]);
const fetchInterval = useRef(null);
const isMounted = useRef(true);

useEffect(() => {
    // Initial fetch
    fetchClusters();
    
    // Setup 30-second interval
    fetchInterval.current = setInterval(() => {
        if (isMounted.current) {
            fetchClusters();
        }
    }, 30000);
    
    // Cleanup
    return () => {
        isMounted.current = false;
        clearInterval(fetchInterval.current);
    };
}, []);
```

#### Data Fetching with Validation

```javascript
const fetchClusters = async (showRefreshIndicator = false) => {
    if (showRefreshIndicator) setRefreshing(true);
    
    try {
        // Use cached endpoint for performance
        const response = await fetch('/api/cache/overview-all');
        
        if (!response.ok) throw new Error('Failed to fetch');
        
        const data = await response.json();
        
        // Validate each cluster's data structure
        const sanitized = Array.isArray(data) 
            ? data.map(validateClusterData) 
            : [];
        
        if (isMounted.current) {
            setClusters(sanitized);
            calculateStats(sanitized);
            await updateTimeSeriesData(sanitized);
            
            // Store update timestamp
            localStorage.setItem(
                STORAGE_KEYS.LAST_UPDATE,
                Date.now().toString()
            );
        }
    } catch (err) {
        console.error('Fetch error:', err);
    } finally {
        if (isMounted.current) {
            setLoading(false);
            setRefreshing(false);
        }
    }
};
```

### Data Validation Layer

**File:** `frontend/src/utils/clusterDataValidator.js`

```javascript
export const validateClusterData = (cluster) => {
    return {
        cluster_name: cluster?.cluster_name || 'Unknown',
        status: cluster?.status || 'unknown',
        error: cluster?.error || null,
        
        // Health with safe defaults
        health: {
            health: {
                status: cluster?.health?.health?.status || 'UNKNOWN',
                checks: cluster?.health?.health?.checks || {}
            },
            df: {
                stats: {
                    total_bytes: cluster?.health?.df?.stats?.total_bytes || 0,
                    total_used_bytes: cluster?.health?.df?.stats?.total_used_bytes || 0,
                    total_avail_bytes: cluster?.health?.df?.stats?.total_avail_bytes || 0
                }
            }
        },
        
        // Arrays with safe defaults
        pools: Array.isArray(cluster?.pools) ? cluster.pools : [],
        osds: Array.isArray(cluster?.osds) ? cluster.osds : [],
        hosts: Array.isArray(cluster?.hosts) ? cluster.hosts : [],
        services: Array.isArray(cluster?.services) ? cluster.services : [],
        
        // Summary with safe defaults
        summary: {
            osd_stats: cluster?.summary?.osd_stats || {
                num_osds: 0,
                num_up_osds: 0,
                num_in_osds: 0
            }
        }
    };
};
```

### Time-Series Data Collection

```javascript
const updateTimeSeriesData = async (clusterData) => {
    const now = Date.now();
    const timestamp = new Date().toLocaleTimeString();
    
    // Fetch Prometheus metrics (if available)
    const prometheusMetrics = await fetchPrometheusMetrics();
    
    const newDataPoint = {
        time: timestamp,
        timestamp: now,
    };
    
    clusterData.forEach((cluster) => {
        const clusterName = cluster.cluster_name;
        const promData = prometheusMetrics?.find(m => m.cluster === clusterName);
        
        // Use Prometheus data if available, else Ceph API data
        let capacity, used;
        if (promData?.status === 'success') {
            capacity = promData.metrics.capacity / (1024 ** 4); // TB
            used = promData.metrics.used / (1024 ** 4);
        } else {
            capacity = (cluster.health?.df?.stats?.total_bytes || 0) / (1024 ** 4);
            used = (cluster.health?.df?.stats?.total_used_bytes || 0) / (1024 ** 4);
        }
        
        newDataPoint[`${clusterName}_capacity`] = capacity;
        newDataPoint[`${clusterName}_used`] = used;
        newDataPoint[`${clusterName}_iops`] = calculateIOPS(cluster);
        newDataPoint[`${clusterName}_throughput`] = calculateThroughput(cluster);
    });
    
    setTimeSeriesData(prev => {
        // Filter by time range
        const cutoffTime = now - TIME_RANGES[timeRange];
        const filtered = prev.filter(point => point.timestamp > cutoffTime);
        
        // Add new point
        const updated = [...filtered, newDataPoint];
        
        // Limit data points
        const maxPoints = timeRange === '24h' ? 2880 : 
                         timeRange === '6h' ? 720 : 120;
        
        return updated.slice(-maxPoints);
    });
};
```

### LocalStorage Persistence

```javascript
// Save to localStorage on every update
useEffect(() => {
    if (clusters.length > 0) {
        localStorage.setItem(
            STORAGE_KEYS.CLUSTERS,
            JSON.stringify(clusters)
        );
    }
}, [clusters]);

useEffect(() => {
    if (timeSeriesData.length > 0) {
        localStorage.setItem(
            STORAGE_KEYS.TIMESERIES,
            JSON.stringify(timeSeriesData)
        );
    }
}, [timeSeriesData]);

// Load from localStorage on mount
const [clusters, setClusters] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CLUSTERS);
    return saved ? JSON.parse(saved) : [];
});
```

---

## 6. Frontend Architecture

### Component Hierarchy

```
App.jsx
├── MultiClusterDashboard.jsx (Main monitoring view)
│   ├── useClusterData hook (Polling & state)
│   ├── StatCard components (Metrics display)
│   ├── Recharts (Time-series graphs)
│   └── Material-UI (Layout & styling)
│
├── ClustersView.jsx (Cluster management)
│   ├── ClusterCard (Individual cluster)
│   ├── DeleteConfirmation dialog
│   └── useDeleteCluster hook
│
├── Provision.jsx (Cluster creation)
│   ├── CreateWizard (Step-by-step cluster setup)
│   └── ClusterImages (Template-based deployment)
│       ├── ImageWizard (Template creation)
│       │   ├── Step 1: Name & Spec file upload
│       │   ├── Step 2: Version selection
│       │   ├── Step 3: Network config
│       │   ├── Step 4-7: Service selection
│       │   └── Spec file parser
│       └── ImageCard (Template display)
│
└── Terminal Component
    ├── Socket.IO client
    ├── xterm.js (Terminal emulator)
    └── ceph-hub CLI wrapper
```

### Custom Hooks

#### useClusterData Hook

**File:** `frontend/src/hooks/useClusterData.js`

```javascript
export const useClusters = (pollInterval = 5000) => {
    const [clusters, setClusters] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    
    const fetchClusters = useCallback(async () => {
        try {
            const response = await fetch('/api/cache/overview-all');
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            
            const data = await response.json();
            setClusters(Array.isArray(data) ? data : []);
            setError(null);
        } catch (e) {
            console.error('Fetch failed:', e);
            setError(e.message);
        } finally {
            setIsLoading(false);
        }
    }, []);
    
    useEffect(() => {
        fetchClusters();
        const interval = setInterval(fetchClusters, pollInterval);
        return () => clearInterval(interval);
    }, [fetchClusters, pollInterval]);
    
    return { clusters, isLoading, error, refetch: fetchClusters };
};
```

### State Management Strategy

**No Redux/MobX - Pure React State:**

1. **Component State:** Local UI state (modals, forms)
2. **Hooks:** Shared data fetching logic
3. **Props:** Parent-to-child data flow
4. **LocalStorage:** Persistence across sessions
5. **Context:** Theme (Material-UI)

### Tab System Implementation

Each tab fetches data differently:

#### Dashboard Tab
- **Endpoint:** `/api/cache/overview-all` (Redis-cached)
- **Polling:** 30 seconds
- **Data:** All clusters overview

#### Clusters Tab
- **Endpoint:** `/api/clusters` (Inventory file)
- **On-Demand:** Individual cluster details
- **Data:** Cluster list + detailed stats on click

#### Provision Tab
- **Create:** Streams SSE from `/api/clusters POST`
- **Images:** `/api/images GET/POST/DELETE`
- **Data:** Cluster templates

#### Terminal Tab
- **WebSocket:** `/terminal/socket.io`
- **Real-time:** Bidirectional shell I/O
- **Data:** Command execution streams

---

## 7. Backend Implementation

### Express Server Structure

**File:** `backend/index.js` (1201 lines)

```javascript
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const pty = require('node-pty');
const CephClient = require('./ceph-client');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    path: '/terminal/socket.io',
    cors: { origin: '*', methods: ['GET', 'POST'] }
});

const PORT = 4000;
const INVENTORY_FILE = '/root/.ceph-hub-inventory';
const CREDENTIALS_FILE = '/root/.ceph-hub-credentials';
const SCRIPT_DIR = '/root/ceph-hub/scripts';

app.use(cors());
app.use(express.json());

// Serve frontend static files
app.use(express.static(path.resolve(__dirname, '../frontend/dist')));

// API routes...
```

### Key Backend Endpoints

#### 1. List Clusters
```javascript
app.get('/api/clusters', async (req, res) => {
    const clusters = await getInventory();
    res.json(clusters);
});

async function getInventory() {
    const data = await fs.readFile(INVENTORY_FILE, 'utf8');
    const lines = data.split('\n').filter(line => line.trim());
    return lines.map(line => {
        const [name, ips] = line.split('=');
        return { name, ips: ips.split(',') };
    });
}
```

#### 2. Create Cluster (with SSE streaming)
```javascript
app.post('/api/clusters', async (req, res) => {
    const { name, hosts, dashboardUser, dashboardPass, password } = req.body;
    
    // Setup SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    
    // Build command
    const cmd = `${SCRIPT_DIR}/create-ceph-cluster.sh ${name} ${hosts.join(' ')}`;
    const env = {
        ...process.env,
        HUB_DASHBOARD_USER: dashboardUser,
        HUB_DASHBOARD_PASS: dashboardPass,
        HUB_PASSWORD: password
    };
    
    // Spawn process
    const proc = spawn(cmd, { shell: true, env });
    
    proc.stdout.on('data', (data) => {
        res.write(`data: ${JSON.stringify({ type: 'stdout', data: data.toString() })}\n\n`);
    });
    
    proc.stderr.on('data', (data) => {
        res.write(`data: ${JSON.stringify({ type: 'stderr', data: data.toString() })}\n\n`);
    });
    
    proc.on('close', (code) => {
        res.write(`data: ${JSON.stringify({ type: 'exit', code })}\n\n`);
        res.end();
    });
});
```

#### 3. Import Cluster
```javascript
app.post('/api/clusters/import', async (req, res) => {
    const { name, hosts, username, password } = req.body;
    
    const cmd = `${SCRIPT_DIR}/import-ceph-cluster.sh ${name} ${hosts.join(',')}`;
    const env = {
        ...process.env,
        HUB_DASHBOARD_USER: username,
        HUB_DASHBOARD_PASS: password
    };
    
    exec(cmd, { env }, (error, stdout, stderr) => {
        if (error) {
            return res.status(500).json({
                error: stderr,
                details: stdout
            });
        }
        res.json({
            message: 'Cluster imported successfully',
            output: stdout
        });
    });
});
```

#### 4. Delete Cluster
```javascript
app.delete('/api/clusters/:name', async (req, res) => {
    const { name } = req.params;
    const { cleanDisks } = req.query;
    
    let cmd = `${SCRIPT_DIR}/delete-ceph-cluster.sh ${name}`;
    
    if (cleanDisks === 'true') {
        cmd += ' --clean-disks';
    }
    
    exec(cmd, { timeout: 300000 }, (error, stdout, stderr) => {
        if (error) {
            return res.status(500).json({
                error: 'Deletion failed',
                details: stderr
            });
        }
        
        // Delete cached token
        const tokenPath = `/tmp/ceph-hub-tokens/${name}.token`;
        try {
            fsSync.unlinkSync(tokenPath);
        } catch (e) { /* Ignore */ }
        
        res.json({
            message: `Cluster ${name} deleted successfully`,
            output: stdout
        });
    });
});
```

#### 5. Cluster Images
```javascript
// List images
app.get('/api/images', (req, res) => {
    exec(`${SCRIPT_DIR}/list-cluster-images.sh`, (error, stdout, stderr) => {
        if (error) return res.json([]);
        try {
            const images = JSON.parse(stdout);
            res.json(images);
        } catch (e) {
            res.json([]);
        }
    });
});

// Create image
app.post('/api/images', (req, res) => {
    const { config, specFile } = req.body;
    const configJson = JSON.stringify(config);
    const escapedConfig = configJson.replace(/'/g, "'\\''");
    
    let cmd = `${SCRIPT_DIR}/create-cluster-image.sh --name "${config.name}" --config '${escapedConfig}'`;
    
    // Save spec file if provided
    if (specFile?.content) {
        const specFilePath = `/var/lib/ceph-hub/cluster-images/${config.name}.yaml`;
        fsSync.writeFileSync(specFilePath, specFile.content, 'utf8');
        cmd += ` --spec-file "${specFilePath}"`;
    }
    
    exec(cmd, (error, stdout, stderr) => {
        if (error) {
            return res.status(500).json({ error: stderr });
        }
        res.json({ message: 'Image created', output: stdout });
    });
});

// Deploy from image
app.post('/api/images/:name/deploy', (req, res) => {
    const { name } = req.params;
    const { targetName, nodes, password } = req.body;
    
    const cmd = `${SCRIPT_DIR}/deploy-from-image.sh ${name} ${targetName} ${nodes.join(' ')}`;
    const env = { ...process.env, HUB_PASSWORD: password };
    
    // Stream output via SSE (same pattern as cluster creation)
    // ...
});
```

---

## 8. Script System

### Script Architecture

All scripts are installed in `/usr/local/bin/` and symlinked from `/root/ceph-hub/scripts/`.

### Common API Functions

**File:** `scripts/ceph-api-common.sh`

```bash
#!/bin/bash

TOKEN_DIR="/tmp/ceph-hub-tokens"
mkdir -p "$TOKEN_DIR"

# Get auth token with caching
get_auth_token() {
    local cluster_name=$1
    local mgr_ip=$2
    local username=$3
    local password=$4
    local token_file="${TOKEN_DIR}/${cluster_name}.token"
    
    # Check cached token (< 7 hours old)
    if [ -f "$token_file" ]; then
        local file_age=$(($(date +%s) - $(stat -c %Y "$token_file")))
        if [ "$file_age" -lt 25200 ]; then
            cat "$token_file"
            return 0
        fi
    fi
    
    # Request new token
    local response=$(curl -s -k -X POST \
        "https://${mgr_ip}:8443/api/auth" \
        -H "Content-Type: application/json" \
        -H "Accept: application/vnd.ceph.api.v1.0+json" \
        -d "{\"username\": \"$username\", \"password\": \"$password\"}")
    
    local token=$(echo "$response" | jq -r .token)
    
    if [ "$token" == "null" ] || [ -z "$token" ]; then
        echo "Error: Auth failed for $cluster_name" >&2
        return 1
    fi
    
    echo "$token" > "$token_file"
    echo "$token"
}

# Make API request with version detection
api_request() {
    local cluster_name=$1
    local mgr_ip=$2
    local endpoint=$3
    local token=$4
    
    # Auto-detect API version
    local api_version="v1.0"
    case "$endpoint" in
        */service*) api_version="v2.0" ;;
        */block/image*) api_version="v2.0" ;;
        */osd*) api_version="v1.1" ;;
        */host*) api_version="v1.3" ;;
    esac
    
    curl -s -k \
        -H "Authorization: Bearer $token" \
        -H "Accept: application/vnd.ceph.api.${api_version}+json" \
        "https://${mgr_ip}:8443${endpoint}"
}
```

### Core Scripts

#### 1. create-ceph-cluster.sh

**Purpose:** Provision a new Ceph cluster from scratch

**Steps:**
1. Setup SSH keys on all nodes (`setup-ceph-host.sh`)
2. Install cephadm on all nodes
3. Pull Docker image on all nodes
4. Bootstrap first node with `cephadm bootstrap`
5. Configure dashboard authentication
6. Add remaining hosts to cluster
7. Update inventory and credentials files

**Key Features:**
- Custom Ceph version support via Docker image
- Dashboard user/password configuration
- Automatic host preparation
- Network configuration

**Usage:**
```bash
create-ceph-cluster.sh <cluster-name> <host1-ip> [host2-ip] ...

# With environment variables:
HUB_DASHBOARD_USER=admin \
HUB_DASHBOARD_PASS=MyPass123 \
HUB_PASSWORD=root_password \
create-ceph-cluster.sh my-cluster 10.0.0.1 10.0.0.2
```

#### 2. import-ceph-cluster.sh

**Purpose:** Register an existing Ceph cluster with Hub

**Steps:**
1. Validate cluster reachability
2. Test dashboard authentication
3. Fetch cluster token
4. Add to inventory file
5. Add credentials to credentials file

**Usage:**
```bash
import-ceph-cluster.sh <cluster-name> <mgr-ip1,mgr-ip2>
```

#### 3. delete-ceph-cluster.sh

**Purpose:** Destroy a Ceph cluster completely

**Steps:**
1. Stop all Ceph services on all nodes
2. Remove Ceph packages
3. Optionally wipe disks (`--clean-disks`)
4. Remove from inventory
5. Remove credentials
6. Delete cached token

**Usage:**
```bash
delete-ceph-cluster.sh <cluster-name> [--clean-disks]
```

#### 4. create-cluster-image.sh

**Purpose:** Create a cluster template with configuration

**Steps:**
1. Parse config JSON
2. If spec file provided, extract node count
3. Create metadata JSON
4. Save to `/var/lib/ceph-hub/cluster-images/`

**Metadata Format:**
```json
{
    "name": "my-template",
    "config": {
        "cephVersion": "reef",
        "nodes": 3,
        "networkMode": "host",
        "services": {
            "rgw": { "enabled": true, "replicas": 2 },
            "mds": { "enabled": true },
            "monitoring": { "enabled": false }
        }
    },
    "specFile": "/var/lib/ceph-hub/cluster-images/my-template.yaml",
    "createdAt": "2025-12-16T12:00:00Z"
}
```

#### 5. deploy-from-image.sh

**Purpose:** Deploy a cluster from a template

**Steps:**
1. Load image metadata
2. Read spec file (if exists)
3. Validate node count matches
4. Extract IPs from spec file using regex
5. Create cluster with template configuration

**IP Extraction from Spec:**
```bash
extract_ips_from_spec() {
    local spec_file=$1
    grep -A 10 'service_type: host' "$spec_file" | \
    grep -oP 'addr:\s*\K[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+' | \
    tr '\n' ' '
}
```

#### 6. setup-ceph-host.sh

**Purpose:** Prepare a node for Ceph installation

**Steps:**
1. Test SSH connectivity
2. Setup SSH key-based auth
3. Add to /etc/hosts
4. Install required packages
5. Configure firewall
6. Disable SELinux (if needed)

**Usage:**
```bash
setup-ceph-host.sh <host-ip> [password]
```

#### 7. ceph-hub CLI Wrapper

**File:** `scripts/ceph-hub`

**Purpose:** Unified CLI interface for all operations

**Usage:**
```bash
ceph-hub create <name> <host1> [host2] ...
ceph-hub import <name> <mgr-ip>
ceph-hub delete <name> [--clean-disks]
ceph-hub list
ceph-hub <cluster-name> <ceph-command>  # Pass-through to cluster
```

**Example:**
```bash
# List clusters
ceph-hub list

# Check cluster status
ceph-hub my-cluster ceph -s

# List OSDs
ceph-hub my-cluster ceph osd tree

# Create new cluster
ceph-hub create test-cluster 10.0.0.1 10.0.0.2 10.0.0.3
```

---

## 9. Cluster Operations

### Cluster Creation Flow

```
User fills form → POST /api/clusters → Backend spawns script
                                           ↓
                        create-ceph-cluster.sh starts
                                           ↓
                    ┌──────────────────────┴───────────────────────┐
                    │                                                │
              Setup all hosts                              Bootstrap first node
          (SSH keys, packages)                         (cephadm bootstrap)
                    │                                                │
                    └──────────────────────┬───────────────────────┘
                                           ↓
                                Add remaining hosts
                                (cephadm orch host add)
                                           ↓
                                Configure dashboard
                                (password, user settings)
                                           ↓
                            Update inventory & credentials files
                                           ↓
                                Stream output to frontend
                                     (SSE events)
```

### Spec File Integration

**Frontend Upload:**
```jsx
// ImageWizard.jsx - Step 1
<Checkbox
    checked={useSpecFile}
    onChange={(e) => setUseSpecFile(e.target.checked)}
    label="Create from Specification File (YAML)"
/>

{useSpecFile && (
    <Paper
        onDrop={handleFileDrop}
        onDragOver={handleDragOver}
        sx={{ border: '2px dashed', p: 3, textAlign: 'center' }}
    >
        <CloudUploadIcon sx={{ fontSize: 48, mb: 2 }} />
        <Typography>Drag & drop YAML file here</Typography>
        <input
            ref={fileInputRef}
            type="file"
            accept=".yaml,.yml"
            onChange={handleFileSelect}
            hidden
        />
        <Button onClick={() => fileInputRef.current?.click()}>
            Browse Files
        </Button>
        
        {/* Or paste content */}
        <TextField
            multiline
            rows={10}
            fullWidth
            placeholder="Or paste YAML content here..."
            value={specFileContent}
            onChange={(e) => setSpecFileContent(e.target.value)}
        />
    </Paper>
)}
```

**Backend Processing:**
```javascript
// Save spec file to disk
const specFilePath = `/var/lib/ceph-hub/cluster-images/${config.name}.yaml`;
fsSync.writeFileSync(specFilePath, specFile.content, 'utf8');

// Pass to script
cmd += ` --spec-file "${specFilePath}"`;
```

**Script Parsing:**
```bash
# create-cluster-image.sh
if [ -n "$spec_file" ]; then
    # Count nodes from spec
    node_count=$(grep -c "service_type: host" "$spec_file")
    
    # Add to metadata
    jq --arg sf "$spec_file" '.specFile = $sf' metadata.json > tmp.json
    mv tmp.json metadata.json
fi

# deploy-from-image.sh
extract_ips_from_spec() {
    local spec_file=$1
    
    # Extract IPs using grep and regex
    grep -A 10 'service_type: host' "$spec_file" | \
    grep -oP 'addr:\s*\K[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+' | \
    tr '\n' ' '
}

# Parse spec and deploy
IPS=$(extract_ips_from_spec "$spec_file")
create-ceph-cluster.sh "$target_name" $IPS
```

---

## 10. Terminal Integration

### Architecture

```
Frontend (xterm.js) ←→ Socket.IO ←→ Backend (node-pty) ←→ Shell
```

### Backend Implementation

**File:** `backend/index.js`

```javascript
const pty = require('node-pty');
const { Server } = require('socket.io');

const io = new Server(server, {
    path: '/terminal/socket.io',
    cors: { origin: '*', methods: ['GET', 'POST'] }
});

const terminals = new Map(); // Store active terminal sessions

io.on('connection', (socket) => {
    console.log('Terminal client connected:', socket.id);
    
    socket.on('create-terminal', ({ cols, rows }) => {
        // Spawn pseudo-terminal
        const term = pty.spawn('bash', [], {
            name: 'xterm-color',
            cols: cols || 80,
            rows: rows || 24,
            cwd: process.env.HOME,
            env: process.env
        });
        
        terminals.set(socket.id, term);
        
        // Stream output to client
        term.on('data', (data) => {
            socket.emit('terminal-output', data);
        });
        
        term.on('exit', () => {
            socket.emit('terminal-exit');
            terminals.delete(socket.id);
        });
        
        socket.emit('terminal-ready');
    });
    
    socket.on('terminal-input', (data) => {
        const term = terminals.get(socket.id);
        if (term) term.write(data);
    });
    
    socket.on('terminal-resize', ({ cols, rows }) => {
        const term = terminals.get(socket.id);
        if (term) term.resize(cols, rows);
    });
    
    socket.on('disconnect', () => {
        const term = terminals.get(socket.id);
        if (term) {
            term.kill();
            terminals.delete(socket.id);
        }
    });
});
```

### Frontend Implementation

**File:** `frontend/src/components/Terminal/Terminal.jsx`

```jsx
import { Terminal as XTerm } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import io from 'socket.io-client';

const Terminal = () => {
    const terminalRef = useRef();
    const xtermRef = useRef();
    const socketRef = useRef();
    const fitAddonRef = useRef();
    
    useEffect(() => {
        // Initialize xterm.js
        const term = new XTerm({
            cursorBlink: true,
            fontSize: 14,
            fontFamily: 'Menlo, Monaco, "Courier New", monospace',
            theme: {
                background: '#1e1e1e',
                foreground: '#d4d4d4'
            }
        });
        
        // Add fit addon for responsive sizing
        const fitAddon = new FitAddon();
        term.loadAddon(fitAddon);
        
        // Mount terminal
        term.open(terminalRef.current);
        fitAddon.fit();
        
        xtermRef.current = term;
        fitAddonRef.current = fitAddon;
        
        // Connect to Socket.IO
        const socket = io({
            path: '/terminal/socket.io',
            transports: ['websocket']
        });
        
        socketRef.current = socket;
        
        socket.on('connect', () => {
            console.log('Socket connected');
            
            // Create terminal session
            socket.emit('create-terminal', {
                cols: term.cols,
                rows: term.rows
            });
        });
        
        socket.on('terminal-ready', () => {
            console.log('Terminal ready');
        });
        
        socket.on('terminal-output', (data) => {
            term.write(data);
        });
        
        socket.on('terminal-exit', () => {
            term.write('\r\n[Process exited]\r\n');
        });
        
        // Send input to backend
        term.onData((data) => {
            socket.emit('terminal-input', data);
        });
        
        // Handle resize
        const handleResize = () => {
            fitAddon.fit();
            socket.emit('terminal-resize', {
                cols: term.cols,
                rows: term.rows
            });
        };
        
        window.addEventListener('resize', handleResize);
        
        // Cleanup
        return () => {
            window.removeEventListener('resize', handleResize);
            term.dispose();
            socket.disconnect();
        };
    }, []);
    
    return (
        <Box sx={{ height: '100%', bgcolor: '#1e1e1e' }}>
            <div ref={terminalRef} style={{ height: '100%' }} />
        </Box>
    );
};
```

### ceph-hub CLI Commands

Users can run commands directly in the terminal:

```bash
# List clusters
ceph-hub list

# Create cluster
ceph-hub create my-cluster 10.0.0.1 10.0.0.2 10.0.0.3

# Import cluster
ceph-hub import existing-cluster 10.0.0.5

# Pass-through to specific cluster
ceph-hub my-cluster ceph -s
ceph-hub my-cluster ceph osd tree
ceph-hub my-cluster ceph health detail

# Delete cluster
ceph-hub delete my-cluster --clean-disks
```

---

## 11. Metrics & Monitoring

### Prometheus Integration

**File:** `backend/index.js`

```javascript
app.get('/api/metrics/prometheus/:cluster', async (req, res) => {
    const { cluster } = req.params;
    
    try {
        const client = new CephClient(cluster);
        await client.loadConfig();
        
        // Prometheus is exposed on port 9095 by Ceph Manager
        const prometheusUrl = `http://${client.mgrIp}:9095/metrics`;
        
        const response = await axios.get(prometheusUrl, {
            timeout: 10000
        });
        
        // Parse Prometheus metrics
        const metrics = parsePrometheusMetrics(response.data);
        
        res.json({
            cluster,
            status: 'success',
            metrics
        });
    } catch (err) {
        console.error(`Prometheus fetch failed for ${cluster}:`, err.message);
        res.status(500).json({
            cluster,
            status: 'error',
            error: err.message
        });
    }
});

function parsePrometheusMetrics(text) {
    const lines = text.split('\n');
    const metrics = {};
    
    lines.forEach(line => {
        if (line.startsWith('#') || !line.trim()) return;
        
        const match = line.match(/^(\w+)(?:{([^}]+)})?\s+(\S+)/);
        if (match) {
            const [, name, labels, value] = match;
            
            // Extract key metrics
            if (name === 'ceph_cluster_total_bytes') {
                metrics.capacity = parseFloat(value);
            } else if (name === 'ceph_cluster_total_used_bytes') {
                metrics.used = parseFloat(value);
            } else if (name === 'ceph_osd_up') {
                metrics.osds_up = parseFloat(value);
            } else if (name === 'ceph_pool_rd' || name === 'ceph_pool_wr') {
                // Aggregate pool IOPS
                metrics.iops = (metrics.iops || 0) + parseFloat(value);
            }
        }
    });
    
    return metrics;
}
```

### Multi-Cluster Aggregation

```javascript
app.get('/api/metrics/realtime', async (req, res) => {
    const clusters = await getInventory();
    
    const promises = clusters.map(async (cluster) => {
        try {
            const response = await axios.get(
                `http://localhost:4000/api/metrics/prometheus/${cluster.name}`,
                { timeout: 5000 }
            );
            return response.data;
        } catch (err) {
            return {
                cluster: cluster.name,
                status: 'error',
                error: err.message
            };
        }
    });
    
    const results = await Promise.all(promises);
    res.json(results);
});
```

---

## 12. File & Data Storage

### Directory Structure

```
/root/
├── .ceph-hub-inventory              # Cluster registry
├── .ceph-hub-credentials            # Authentication info
└── ceph-hub/                        # Application root
    ├── backend/                     # Node.js server
    │   ├── data/                    # User accounts
    │   │   ├── users.json
    │   │   └── timeseries.jsonl
    │   ├── index.js
    │   └── ceph-client.js
    ├── frontend/                    # React app
    │   ├── dist/                    # Built static files
    │   └── src/
    └── scripts/                     # Bash orchestration

/tmp/
└── ceph-hub-tokens/                 # Cached API tokens
    ├── cluster1.token
    ├── cluster2.token
    └── ...

/var/lib/ceph-hub/
└── cluster-images/                  # Cluster templates
    ├── template1.json               # Metadata
    ├── template1.yaml               # Spec file
    ├── template2.json
    └── template2.yaml

/usr/local/bin/                      # Installed scripts
├── ceph-hub
├── create-ceph-cluster.sh
├── import-ceph-cluster.sh
└── ...
```

### Data Persistence

1. **Cluster Registry:** File-based (inventory file)
2. **Credentials:** File-based (credentials file)
3. **API Tokens:** File-based with expiry (7 hours)
4. **User Accounts:** JSON file in backend/data/
5. **Metrics:** Redis cache (30-second refresh)
6. **Frontend State:** Browser localStorage
7. **Cluster Templates:** JSON + YAML files

---

## Summary

This technical documentation provides a complete view of how Ceph Hub operates internally:

- **Authentication:** Token-based with 7-hour caching and auto-refresh
- **Data Fetching:** Parallel API calls with normalization and validation
- **Caching:** Redis-based with cron updates every 30 seconds
- **Real-time:** Frontend polling (30s) + LocalStorage persistence
- **Scripts:** Bash orchestration with SSH and cephadm
- **Terminal:** Socket.IO + node-pty for live shell access
- **Frontend:** React hooks + Material-UI + Recharts
- **Backend:** Express monolith serving static files + REST APIs

Every feature is implemented with fault tolerance, proper error handling, and user experience in mind.
