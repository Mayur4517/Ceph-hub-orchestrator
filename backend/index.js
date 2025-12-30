require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const fsSync = require('fs');
const https = require('https');
const http = require('http');
const { exec, spawn } = require('child_process');
const { Client: SSHClient } = require('ssh2');
const { createProxyMiddleware } = require('http-proxy-middleware');
const CephClient = require('./ceph-client');
const path = require('path');
const { Server } = require('socket.io');
const pty = require('node-pty');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fileUpload = require('express-fileupload');

process.on('uncaughtException', (err) => {
    console.error('UNCAUGHT EXCEPTION:', err);
});
process.on('unhandledRejection', (reason, p) => {
    console.error('UNHANDLED REJECTION:', reason);
});

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    path: '/terminal/socket.io',
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const INVENTORY_FILE = '/root/.ceph-hub-inventory';
const CREDENTIALS_FILE = '/root/.ceph-hub-credentials';
const SCRIPT_DIR = path.resolve(__dirname, '../scripts');

// Users storage (file-backed)
const USERS_DIR = path.resolve(__dirname, 'data');
const USERS_FILE = path.join(USERS_DIR, 'users.json');

async function ensureUsersDir() {
    try { await fs.mkdir(USERS_DIR, { recursive: true }); } catch (e) { }
}

async function readUsers() {
    try {
        await ensureUsersDir();
        const raw = await fs.readFile(USERS_FILE, 'utf8').catch(() => '[]');
        return JSON.parse(raw || '[]');
    } catch (e) { return []; }
}

async function writeUsers(users) {
    try {
        await ensureUsersDir();
        await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
    } catch (e) {
        console.error('Failed to write users file:', e.message);
    }
}

// Logging middleware
app.use((req, res, next) => {
    console.log(`[REQUEST] ${req.method} ${req.url}`);
    next();
});

app.use(cors());
// app.use(express.json()); // Moved below Grafana proxy to avoid body consumption

// CRITICAL: Proxy Grafana requests BEFORE static file serving
console.log('[BACKEND] Setting up Grafana proxy at /grafana -> http://127.0.0.1:3000');

const grafanaProxy = createProxyMiddleware({
    target: 'http://127.0.0.1:3000',
    changeOrigin: true,
    ws: true,
    timeout: 30000,
    // Express strips /grafana when mounted at /grafana, so we need to add it back
    pathRewrite: (path, req) => {
        const newPath = '/grafana' + path;
        console.log(`[GRAFANA PROXY] Rewriting ${path} -> ${newPath}`);
        return newPath;
    },
    onProxyReq: (proxyReq, req, res) => {
        console.log(`[GRAFANA PROXY] ${req.method} ${req.originalUrl} -> ${proxyReq.path}`);
    },
    onProxyRes: (proxyRes, req, res) => {
        console.log(`[GRAFANA PROXY] Response ${proxyRes.statusCode} for ${req.originalUrl}`);
    },
    onError: (err, req, res) => {
        console.error('[GRAFANA PROXY ERROR]:', err.code || err.message);
        if (!res.headersSent) {
            res.status(502).json({ error: 'Grafana proxy error', details: err.message });
        }
    }
});

app.use('/grafana', grafanaProxy);

// Use express.json() AFTER proxy, so proxy receives raw stream for /grafana
app.use(express.json());
app.use(fileUpload());

// Mount client storage routes
const clientStorageRoutes = require('./routes/client-storage');
app.use('/api/client', requireAuth, clientStorageRoutes);

// Simple token-based auth for dangerous endpoints (development)
// Set BEARER_TOKEN env var to enable. If not set, endpoints are open (dev convenience).
const BEARER_TOKEN = process.env.BEARER_TOKEN || null;
function ensureAuth(req, res, next) {
    if (!BEARER_TOKEN) return next();
    const auth = req.get('authorization') || '';
    if (!auth.startsWith('Bearer ')) return res.status(401).json({ error: 'Missing bearer token' });
    const token = auth.slice('Bearer '.length).trim();
    if (token !== BEARER_TOKEN) return res.status(403).json({ error: 'Invalid token' });
    return next();
}

// JWT Authentication Middleware
async function requireAuth(req, res, next) {
    const auth = req.get('authorization') || '';
    if (!auth.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Authentication required' });
    }

    const token = auth.slice('Bearer '.length).trim();

    try {
        const decoded = jwt.verify(token, JWT_SECRET);

        // Load user from database
        const result = await pool.query('SELECT * FROM tenants WHERE id = $1', [decoded.username]);
        const user = result.rows[0];

        if (!user) {
            return res.status(401).json({ error: 'User not found' });
        }

        req.currentUser = user;
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
}

// Admin-only Middleware
async function requireAdmin(req, res, next) {
    const auth = req.get('authorization') || '';
    if (!auth.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Authentication required' });
    }

    const token = auth.slice('Bearer '.length).trim();

    try {
        const decoded = jwt.verify(token, JWT_SECRET);

        // Load user from database
        const result = await pool.query('SELECT * FROM tenants WHERE id = $1', [decoded.username]);
        const user = result.rows[0];

        if (!user) {
            return res.status(401).json({ error: 'User not found' });
        }

        if (user.role !== 'admin') {
            return res.status(403).json({ error: 'Admin access required' });
        }

        req.currentUser = user;
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
}

// Serve admin frontend from /frontend/dist
const frontendPath = path.resolve(__dirname, '../frontend/dist');
if (fsSync.existsSync(frontendPath)) {
    app.use(express.static(frontendPath));
    console.log('[Backend] Serving admin frontend from:', frontendPath);
} else {
    console.warn('[Backend] Admin frontend not found at:', frontendPath);
}

// Serve client application at /client
const clientPath = path.resolve(__dirname, '../client-frontend/dist');
if (fsSync.existsSync(clientPath)) {
    app.use('/client', express.static(clientPath, {
        setHeaders: (res, path) => {
            if (path.endsWith('.html')) {
                res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
                res.setHeader('Pragma', 'no-cache');
                res.setHeader('Expires', '0');
            }
        }
    }));

    // Client SPA fallback
    app.get('/client/*', (req, res) => {
        res.sendFile(path.join(clientPath, 'index.html'));
    });

    console.log('[Backend] Serving client application from:', clientPath);
} else {
    console.warn('[Backend] Client application not found at:', clientPath);
}


const { Pool } = require('pg');

// Database connection
const pool = new Pool({
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'ceph_hub',
    password: process.env.DB_PASSWORD || 'postgres',
    port: parseInt(process.env.DB_PORT || '5432'),
});

// Helper to sync file-based data to DB (Migration/Sync)
async function syncDataToDb() {
    try {
        console.log('Syncing data to database...');

        // 1. Sync Clusters from Inventory
        const inventory = await getInventory();
        for (const cluster of inventory) {
            await pool.query(
                `INSERT INTO clusters (id, name, status, rgw_endpoint_url) 
                 VALUES ($1, $2, 'Online', $3) 
                 ON CONFLICT (id) DO NOTHING`,
                [cluster.name, cluster.name, `http://${cluster.ips[0]}:8000`] // Default RGW assumption
            );
        }

        // 2. Sync Users
        const users = await readUsers();
        for (const user of users) {
            const id = user.id || user.username;
            const name = user.name || user.username;
            const email = user.email || `${user.username}@example.com`;
            const role = user.role || (user.username === 'admin' ? 'admin' : 'client');

            if (!id) continue; // Skip invalid users

            await pool.query(
                `INSERT INTO tenants (id, name, email, role, assigned_cluster_id) 
                 VALUES ($1, $2, $3, $4, $5) 
                 ON CONFLICT (id) DO UPDATE SET 
                 name = EXCLUDED.name, email = EXCLUDED.email, role = EXCLUDED.role`,
                [id, name, email, role, user.clusterId || null]
            );
        }
        console.log('Data sync complete.');
    } catch (err) {
        console.error('Data sync failed:', err);
    }
}

// Run sync on startup
syncDataToDb();

// Middleware: Resolve Tenant Cluster
async function resolveTenantCluster(req, res, next) {
    // Skip for admin, public routes, or Prometheus scraping
    if (req.path.startsWith('/api/admin') || req.path.startsWith('/api/login') || req.path.startsWith('/api/prometheus')) return next();

    // Mock user for now if not authenticated (should be replaced with real auth)
    const userId = req.headers['x-user-id'];
    if (!userId) return next();

    try {
        const result = await pool.query('SELECT * FROM tenants WHERE id = $1', [userId]);
        const tenant = result.rows[0];

        if (!tenant) return res.status(401).json({ error: 'User not found' });

        if (tenant.role === 'admin') return next(); // Admins bypass

        if (!tenant.assigned_cluster_id) {
            return res.status(403).json({ error: 'Account Pending: No cluster assigned.' });
        }

        req.user = tenant;
        req.targetCluster = tenant.assigned_cluster_id;
        next();
    } catch (err) {
        console.error('Tenant resolution error:', err);
        res.status(500).json({ error: 'Internal Server Error' });
    }
}

app.use(resolveTenantCluster);

// Helper to read inventory (kept for backward compatibility)
async function getInventory() {
    try {
        const data = await fs.readFile(INVENTORY_FILE, 'utf8');
        const lines = data.split('\n').filter(line => line.trim() && !line.startsWith('#'));
        return lines.map(line => {
            const [name, ips] = line.split('=');
            return { name, ips: ips.split(',') };
        });
    } catch (err) {
        return [];
    }
}

// Routes

// --- PROMETHEUS DISCOVERY ENDPOINT ---
app.get('/api/prometheus/targets', async (req, res) => {
    try {
        // Read inventory file
        const inventoryData = await fs.readFile(INVENTORY_FILE, 'utf8').catch(() => '');
        const lines = inventoryData.split('\n').filter(line => line.trim() && !line.startsWith('#'));

        const targets = lines.map(line => {
            const [name, ips] = line.split('=');
            if (!name || !ips) return null;

            const ipList = ips.split(',');
            const mgrIp = ipList[0]; // Assume first IP matches

            return {
                targets: [`${mgrIp}:9283`],
                labels: {
                    cluster: name,
                    env: 'production'
                }
            };
        }).filter(Boolean);

        // If no targets found, fallback to localhost for demo/debug
        if (targets.length === 0) {
            targets.push({
                targets: ['host.docker.internal:9283'],
                labels: { cluster: 'local-demo', env: 'dev' }
            });
        }

        res.json(targets);
    } catch (err) {
        console.error('Error serving Prometheus targets:', err);
        res.status(500).json({ error: 'Failed to generate targets' });
    }
});

// 0. Admin: List Tenants
app.get('/api/admin/tenants', requireAdmin, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT t.*, c.name as cluster_name 
            FROM tenants t 
            LEFT JOIN clusters c ON t.assigned_cluster_id = c.id
            ORDER BY t.created_at DESC
        `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 0.1 Admin: Assign Cluster
app.put('/api/admin/tenants/:id/assign-cluster', requireAdmin, async (req, res) => {
    const { id } = req.params;
    const { cluster_id } = req.body;

    try {
        await pool.query('UPDATE tenants SET assigned_cluster_id = $1 WHERE id = $2', [cluster_id, id]);

        // Update local file for backward compatibility
        const users = await readUsers();
        const updatedUsers = users.map(u => u.id === id ? { ...u, clusterId: cluster_id } : u);
        await writeUsers(updatedUsers);

        res.json({ message: 'Cluster assigned successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 0.2 Admin: Create New User
app.post('/api/admin/users', requireAdmin, async (req, res) => {
    const { username, name, email, password, role, assigned_cluster_id } = req.body;

    if (!username || !name || !password) {
        return res.status(400).json({ error: 'Username, name, and password are required' });
    }

    try {
        // Check if user already exists
        const existing = await pool.query('SELECT id FROM tenants WHERE id = $1', [username]);
        if (existing.rows.length > 0) {
            return res.status(409).json({ error: 'User already exists' });
        }

        // Hash password
        const passwordHash = bcrypt.hashSync(password, 10);

        // Insert user
        await pool.query(
            `INSERT INTO tenants (id, name, email, role, password_hash, assigned_cluster_id)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [username, name, email || `${username}@ceph-hub.local`, role || 'client', passwordHash, assigned_cluster_id || null]
        );

        res.status(201).json({ message: 'User created successfully', username });
    } catch (err) {
        console.error('Create user error:', err);
        res.status(500).json({ error: err.message });
    }
});

// 1. List Clusters
app.get('/api/clusters', async (req, res) => {
    const clusters = await getInventory();
    res.json(clusters);
});

// 1.5 Get Current User's Assigned Cluster
app.get('/api/users/me/cluster', requireAuth, async (req, res) => {
    try {
        const user = req.currentUser;

        // If user has no assigned cluster, return null
        if (!user.assigned_cluster_id) {
            return res.json({ cluster: null });
        }

        // Fetch cluster overview using CephClient
        try {
            const client = new CephClient(user.assigned_cluster_id);
            const overview = await client.getOverview();

            // Format the cluster data similar to how App.jsx does it
            const totalBytes = overview.health?.df?.stats?.total_bytes || 0;
            const usedBytes = overview.health?.df?.stats?.total_used_bytes || 0;
            const usagePercent = totalBytes > 0 ? ((usedBytes / totalBytes) * 100).toFixed(0) : 0;

            let status = 'Offline';
            const healthStatus = overview.health?.health?.status;
            if (healthStatus === 'HEALTH_OK') status = 'Healthy';
            else if (healthStatus === 'HEALTH_WARN') status = 'Warning';
            else if (healthStatus === 'HEALTH_ERR') status = 'Error';

            const cluster = {
                id: overview.cluster_name || user.assigned_cluster_id,
                name: overview.cluster_name || user.assigned_cluster_id,
                status,
                capacity: formatBytes(totalBytes),
                used: usagePercent + '%',
                rawCapacity: totalBytes,
                rawUsed: usedBytes,
                osds: overview.osds || [],
                pools: overview.pools || [],
                hosts: overview.hosts || [],
                health: overview.health || {},
                rgw_endpoint_url: `http://${overview.hosts?.[0]?.addr || 'localhost'}:8000`
            };

            res.json({ cluster });
        } catch (err) {
            console.error(`Error fetching cluster ${user.assigned_cluster_id}:`, err.message);
            // Return partial cluster info if fetch fails
            res.json({
                cluster: {
                    id: user.assigned_cluster_id,
                    name: user.assigned_cluster_id,
                    status: 'Unreachable',
                    error: err.message
                }
            });
        }
    } catch (err) {
        console.error('Error in /api/users/me/cluster:', err);
        res.status(500).json({ error: err.message });
    }
});

// Helper function to format bytes
function formatBytes(bytes, decimals = 2) {
    if (!bytes) return '0 B';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}


// 2. Get Cluster Overview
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

// 2.5 Get All Clusters Overview (Direct - bypasses cache)
app.get('/api/overview-all', async (req, res) => {
    try {
        const clusters = await getInventory();
        const promises = clusters.map(async (cluster) => {
            try {
                const client = new CephClient(cluster.name);
                return await client.getOverview();
            } catch (err) {
                console.error(`Failed to fetch overview for ${cluster.name}:`, err.message);
                return { cluster_name: cluster.name, error: err.message, status: 'unreachable' };
            }
        });

        const results = await Promise.all(promises);
        res.json(results);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 3. Create Cluster (Wraps script for now, as bootstrapping is complex)
app.post('/api/clusters', async (req, res) => {
    const { name, hosts, dashboardUser, dashboardPass, password } = req.body;

    if (!name || !hosts || hosts.length === 0) {
        return res.status(400).json({ error: 'Missing name or hosts' });
    }

    // Construct command
    let cmd = `${SCRIPT_DIR}/create-ceph-cluster.sh ${name} ${hosts.join(' ')}`;

    // Add env vars for options
    const env = { ...process.env };
    if (dashboardUser) env.HUB_DASHBOARD_USER = dashboardUser;
    if (dashboardPass) env.HUB_DASHBOARD_PASS = dashboardPass;
    if (password) env.HUB_PASSWORD = password;

    // Execute
    const child = exec(cmd, { env });

    // Stream output? For now just wait. 
    // Real-world would use WebSocket or SSE for progress.
    // We'll just return "accepted" and let it run in background?
    // Or wait for it. Waiting might timeout.
    // Let's return a process ID or just wait if it's fast enough (it's not, takes minutes).

    // Better approach: Return immediately, let client poll status.
    // But for this MVP, I'll just spawn it and log.

    child.stdout.on('data', (data) => console.log(`[Create ${name}] ${data}`));
    child.stderr.on('data', (data) => console.error(`[Create ${name}] ${data}`));

    res.json({ message: 'Cluster creation started', status: 'processing' });
});

// 4. Add Host
app.post('/api/clusters/:name/hosts', async (req, res) => {
    const { name } = req.params;
    const { host, password } = req.body; // IP or hostname and password from UI

    if (!host) return res.status(400).json({ error: 'Missing host' });

    // For now, wrapping the script is safest as it handles SSH keys, /etc/hosts, etc.
    // Migrating that to pure Node.js is a larger task.
    // The user asked to use REST API "instead of running commands which I have made in previous code".
    // But `add-host` script does SSH setup which API cannot do.
    // So we MUST use SSH.
    // I will wrap the script for now to ensure reliability, as requested "build the backend" 
    // implies the interface, not necessarily rewriting every low-level operation immediately if risky.

    const cmd = `${SCRIPT_DIR}/add-ceph-host.sh ${name} ${host}`;

    // Pass password from UI as environment variable
    const env = { ...process.env };
    if (password) env.HUB_PASSWORD = password;

    exec(cmd, { env }, (error, stdout, stderr) => {
        if (error) {
            console.error(`Error adding host: ${stderr}`);
            return res.status(500).json({ error: stderr });
        }
        res.json({ message: 'Host added successfully', output: stdout });
    });
});

// 5. Remove Host
app.delete('/api/clusters/:name/hosts/:host', async (req, res) => {
    const { name, host } = req.params;
    const { force, offline } = req.query;

    try {
        const client = new CephClient(name);
        const result = await client.removeHost(host, force === 'true', offline === 'true');
        res.json(result);
    } catch (err) {
        console.error(`Error removing host ${host} from ${name}:`, err);
        res.status(500).json({ error: err.message });
    }
});

// 6. Fix Cluster Authentication / Change Dashboard Password
app.post('/api/clusters/fix-auth', async (req, res) => {
    const { clusterName, username, password } = req.body;

    if (!clusterName || !username || !password) {
        return res.status(400).json({ error: 'Missing required fields: clusterName, username, password' });
    }

    try {
        // Get cluster IPs from inventory
        const inventory = await fs.readFile(INVENTORY_FILE, 'utf8');
        const clusterLine = inventory.split('\n').find(line => line.startsWith(`${clusterName}=`));

        if (!clusterLine) {
            return res.status(404).json({ error: `Cluster ${clusterName} not found in inventory` });
        }

        const ips = clusterLine.split('=')[1].split(',').map(ip => ip.trim());
        const mgrIp = ips[0]; // Use first IP as manager IP

        if (!mgrIp) {
            return res.status(400).json({ error: 'No manager IP found for cluster' });
        }

        // Call auto-configure-cluster-credentials.sh script
        const scriptPath = `${SCRIPT_DIR}/auto-configure-cluster-credentials.sh`;

        exec(`${scriptPath} "${clusterName}" "${mgrIp}" "${username}" "${password}"`,
            { env: { ...process.env, FORCE_UPDATE: 'true' } },
            async (error, stdout, stderr) => {
                if (error) {
                    console.error(`Error fixing auth for ${clusterName}:`, error);
                    console.error('stderr:', stderr);
                    return res.status(500).json({
                        error: 'Failed to update credentials',
                        details: stderr || error.message
                    });
                }

                console.log(`Successfully updated credentials for ${clusterName}`);
                console.log('stdout:', stdout);

                // Delete cached token to force re-authentication with new credentials
                const tokenPath = path.join('/tmp/ceph-hub-tokens', `${clusterName}.token`);
                try {
                    await fs.unlink(tokenPath);
                    console.log(`Deleted cached token for ${clusterName}`);
                } catch (err) {
                    // Token file might not exist, that's okay
                    console.log(`No cached token to delete for ${clusterName}`);
                }

                res.json({
                    success: true,
                    message: `Dashboard credentials updated for ${clusterName}`,
                    output: stdout
                });
            }
        );
    } catch (err) {
        console.error(`Error in fix-auth endpoint:`, err);
        res.status(500).json({ error: err.message });
    }
});

// 7. Delete Cluster
app.delete('/api/clusters/:name', async (req, res) => {
    const { name } = req.params;
    const { cleanDisks } = req.query; // Optional: "true" to wipe OSD disks

    if (!name) {
        return res.status(400).json({ error: 'Missing cluster name' });
    }

    try {
        // Check if cluster exists in inventory
        const inventory = await fs.readFile(INVENTORY_FILE, 'utf8');
        const clusterExists = inventory.split('\n').some(line => line.startsWith(`${name}=`));

        if (!clusterExists) {
            return res.status(404).json({ error: `Cluster ${name} not found in inventory` });
        }

        // Call delete-ceph-cluster.sh script
        const scriptPath = `${SCRIPT_DIR}/delete-ceph-cluster.sh`;
        const cleanDisksArg = cleanDisks === 'true' ? 'true' : 'false';

        console.log(`Deleting cluster ${name} with cleanDisks=${cleanDisksArg}...`);

        exec(`${scriptPath} "${name}" "${cleanDisksArg}"`,
            { env: { ...process.env } },
            async (error, stdout, stderr) => {
                if (error) {
                    console.error(`Error deleting cluster ${name}:`, error);
                    console.error('stderr:', stderr);
                    return res.status(500).json({
                        error: 'Failed to delete cluster',
                        details: stderr || error.message
                    });
                }

                console.log(`Successfully deleted cluster ${name}`);
                console.log('stdout:', stdout);

                // Delete credentials file entry
                try {
                    const credentialsFile = '/root/.ceph-hub-credentials';
                    const credentials = await fs.readFile(credentialsFile, 'utf8');
                    const updatedCredentials = credentials
                        .split('\n')
                        .filter(line => !line.startsWith(`${name}:`))
                        .join('\n');
                    await fs.writeFile(credentialsFile, updatedCredentials);
                    console.log(`Removed credentials for ${name}`);
                } catch (err) {
                    console.log(`No credentials to remove for ${name}`);
                }

                // Delete cached token
                const tokenPath = path.join('/tmp/ceph-hub-tokens', `${name}.token`);
                try {
                    await fs.unlink(tokenPath);
                    console.log(`Deleted cached token for ${name}`);
                } catch (err) {
                    // Token file might not exist, that's okay
                    console.log(`No cached token to delete for ${name}`);
                }

                res.json({
                    success: true,
                    message: `Cluster ${name} deleted successfully`,
                    output: stdout
                });
            }
        );
    } catch (err) {
        console.error(`Error in delete endpoint:`, err);
        res.status(500).json({ error: err.message });
    }
});

// ---- New: Execute a local command ----
// POST /api/exec
// Body: { command: string, args?: string[], env?: object, cwd?: string, timeoutMs?: number }
app.post('/api/exec', ensureAuth, async (req, res) => {
    const { command, args, env, cwd, timeoutMs } = req.body || {};
    if (!command || typeof command !== 'string') return res.status(400).json({ error: 'Missing command' });

    try {
        // Merge provided env with process.env
        const execEnv = env ? { ...process.env, ...env } : process.env;

        // Use spawn for safer streaming and to avoid shell interpolation by default
        const proc = spawn(command, Array.isArray(args) ? args : [], {
            cwd: cwd || undefined,
            shell: false,
            env: execEnv
        });

        let stdout = '';
        let stderr = '';
        let killedByTimeout = false;

        if (proc.stdout) proc.stdout.on('data', c => { stdout += c.toString(); });
        if (proc.stderr) proc.stderr.on('data', c => { stderr += c.toString(); });

        const timer = timeoutMs ? setTimeout(() => {
            killedByTimeout = true;
            try { proc.kill('SIGKILL'); } catch (e) { }
        }, timeoutMs) : null;

        proc.on('close', (code, signal) => {
            if (timer) clearTimeout(timer);
            res.json({ command, args: args || [], cwd: cwd || null, code, signal, stdout, stderr, killedByTimeout });
        });

        proc.on('error', (err) => {
            if (timer) clearTimeout(timer);
            res.status(500).json({ error: err.message, stdout, stderr });
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ---- New: Execute command with streaming output via SSE ----
// POST /api/exec/stream
// Body: { command: string, args?: string[], env?: object, cwd?: string, timeoutMs?: number }
app.post('/api/exec/stream', ensureAuth, async (req, res) => {
    const { command, args, env, cwd, timeoutMs } = req.body || {};
    if (!command || typeof command !== 'string') return res.status(400).json({ error: 'Missing command' });

    console.log(`[EXEC/STREAM] Starting command: ${command}`, args);

    // Set headers for Server-Sent Events
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering

    // Send initial comment to establish SSE connection
    res.write(':ok\n\n');
    res.flushHeaders();

    const startTime = Date.now();

    try {
        // Merge provided env with process.env
        const execEnv = env ? { ...process.env, ...env } : process.env;

        console.log(`[EXEC/STREAM] Spawning process...`);
        const proc = spawn(command, Array.isArray(args) ? args : [], {
            cwd: cwd || undefined,
            shell: false,
            env: execEnv
        });
        console.log(`[EXEC/STREAM] Process spawned with PID: ${proc.pid}`);

        // Debug: Check if process is still running after spawn
        setTimeout(() => {
            if (!proc.killed) {
                console.log(`[EXEC/STREAM] Process ${proc.pid} still running after 100ms`);
            }
        }, 100);

        let killedByTimeout = false;

        // Stream stdout in real-time
        if (proc.stdout) {
            proc.stdout.on('data', (data) => {
                const output = data.toString();
                res.write(`data: ${JSON.stringify({ type: 'stdout', data: output })}\n\n`);
            });
        }

        // Stream stderr in real-time
        if (proc.stderr) {
            proc.stderr.on('data', (data) => {
                const output = data.toString();
                res.write(`data: ${JSON.stringify({ type: 'stderr', data: output })}\n\n`);
            });
        }

        const timer = timeoutMs ? setTimeout(() => {
            killedByTimeout = true;
            try { proc.kill('SIGKILL'); } catch (e) { }
            res.write(`data: ${JSON.stringify({ type: 'error', data: 'Process killed by timeout' })}\n\n`);
        }, timeoutMs) : null;

        proc.on('close', (code, signal) => {
            console.log(`[EXEC/STREAM] Process closed. Code: ${code}, Signal: ${signal}`);
            if (timer) clearTimeout(timer);
            res.write(`data: ${JSON.stringify({ type: 'exit', code, signal, killedByTimeout })}\n\n`);
            res.end();
        });

        proc.on('error', (err) => {
            console.log(`[EXEC/STREAM] Process error: ${err.message}`);
            if (timer) clearTimeout(timer);
            res.write(`data: ${JSON.stringify({ type: 'error', data: err.message })}\n\n`);
            res.end();
        });

        // Handle client disconnect - listen on response, not request
        res.on('close', () => {
            const elapsed = Date.now() - startTime;
            console.log(`[EXEC/STREAM] Response closed after ${elapsed}ms, killing process ${proc.pid}`);
            if (timer) clearTimeout(timer);
            try { proc.kill('SIGTERM'); } catch (e) { }
        });
    } catch (err) {
        res.write(`data: ${JSON.stringify({ type: 'error', data: err.message })}\n\n`);
        res.end();
    }
});

// ---- New: Execute a remote command over SSH ----
// POST /api/ssh
// Body: { host, port?, username, password?, privateKey?, passphrase?, command }
app.post('/api/ssh', ensureAuth, async (req, res) => {
    const { host, port = 22, username, password, privateKey, passphrase, command } = req.body || {};
    if (!host || !username || !command) return res.status(400).json({ error: 'Missing host/username/command' });

    const conn = new SSHClient();
    let stdout = '';
    let stderr = '';
    let exitCode = null;

    const connectConfig = { host, port, username };
    if (privateKey) connectConfig.privateKey = privateKey;
    if (passphrase) connectConfig.passphrase = passphrase;
    if (password) connectConfig.password = password;

    let responded = false;

    conn.on('ready', () => {
        conn.exec(command, (err, stream) => {
            if (err) {
                if (!responded) {
                    responded = true;
                    conn.end();
                    return res.status(500).json({ error: err.message });
                }
                return;
            }

            stream.on('close', (code, signal) => {
                exitCode = code;
                conn.end();
                if (!responded) {
                    responded = true;
                    return res.json({ host, username, command, exitCode, stdout, stderr });
                }
            }).on('data', (data) => { stdout += data.toString(); })
                .stderr.on('data', (data) => { stderr += data.toString(); });
        });
    }).on('error', (err) => {
        if (!responded) {
            responded = true;
            return res.status(500).json({ error: err.message });
        }
    }).on('end', () => {
        // connection ended
    }).connect(connectConfig);
});

// ... (Setup Host remains as script for now) ...

// 10. Apply Services
app.post('/api/clusters/:name/services', async (req, res) => {
    const { name } = req.params;
    const { host, services } = req.body; // services is array

    if (!host || !services || services.length === 0) {
        return res.status(400).json({ error: 'Missing host or services' });
    }

    try {
        const client = new CephClient(name);
        const results = [];
        const errors = [];

        for (const service of services) {
            try {
                const result = await client.applyService(service, host);
                results.push(result);
            } catch (err) {
                console.error(`Failed to apply ${service} on ${host}:`, err);
                errors.push({ service, error: err.message });
            }
        }

        if (errors.length > 0 && results.length === 0) {
            return res.status(500).json({ error: 'Failed to apply services', details: errors });
        }

        res.json({
            message: 'Services processed',
            results,
            errors: errors.length > 0 ? errors : undefined
        });

    } catch (err) {
        console.error(`Error applying services for ${name}:`, err);
        res.status(500).json({ error: err.message });
    }
});

// 12. List Cluster Images
app.get('/api/images', (req, res) => {
    const cmd = `${SCRIPT_DIR}/list-cluster-images.sh`;
    exec(cmd, (error, stdout, stderr) => {
        if (error) {
            // If script fails or returns empty, return empty list or error
            console.error(`List images error: ${stderr}`);
            return res.json([]); // Return empty list on error for now
        }
        try {
            const images = JSON.parse(stdout);
            res.json(images);
        } catch (e) {
            console.error('Failed to parse images JSON', e);
            res.json([]);
        }
    });
});

// 13. Create Cluster Image
app.post('/api/images', (req, res) => {
    const { config, specFile } = req.body; // Expects the full config object and optional specFile
    if (!config) return res.status(400).json({ error: 'Missing config' });
    if (!config.name) return res.status(400).json({ error: 'Missing image name in config' });

    // The script expects: --name <image-name> --config <config-json>
    // We'll pass the config as a JSON string
    const configJson = JSON.stringify(config);

    // Escape single quotes in JSON for shell
    const escapedConfig = configJson.replace(/'/g, "'\\''");

    let cmd = `${SCRIPT_DIR}/create-cluster-image.sh --name "${config.name}" --config '${escapedConfig}'`;

    // If spec file is provided, save it and pass the path to the script
    if (specFile && specFile.content) {
        try {
            const specFilePath = `/var/lib/ceph-hub/cluster-images/${config.name}.yaml`;

            // Ensure directory exists
            exec('mkdir -p /var/lib/ceph-hub/cluster-images', (mkdirError) => {
                if (mkdirError) {
                    console.error('Failed to create images directory:', mkdirError);
                    return res.status(500).json({ error: 'Failed to create images directory' });
                }

                // Write spec file to disk
                try {
                    fsSync.writeFileSync(specFilePath, specFile.content, 'utf8');
                    console.log(`Spec file saved to: ${specFilePath}`);

                    // Add spec file flag to command
                    cmd += ` --spec-file "${specFilePath}"`;

                    // Execute the create script
                    exec(cmd, (error, stdout, stderr) => {
                        if (error) {
                            console.error('Create image error:', stderr);
                            return res.status(500).json({ error: stderr || 'Failed to create image' });
                        }
                        res.json({ message: 'Image created successfully', output: stdout });
                    });
                } catch (writeError) {
                    console.error('Failed to write spec file:', writeError);
                    return res.status(500).json({ error: 'Failed to save spec file' });
                }
            });
        } catch (err) {
            console.error('Spec file handling error:', err);
            return res.status(500).json({ error: 'Failed to handle spec file' });
        }
    } else {
        // No spec file, execute normally
        exec(cmd, (error, stdout, stderr) => {
            if (error) {
                console.error('Create image error:', stderr);
                return res.status(500).json({ error: stderr || 'Failed to create image' });
            }
            res.json({ message: 'Image created successfully', output: stdout });
        });
    }
});

// 14. Delete Cluster Image
app.delete('/api/images/:name', (req, res) => {
    const { name } = req.params;
    const { force } = req.query;

    let cmd = `${SCRIPT_DIR}/delete-cluster-image.sh --image-name "${name}"`;
    if (force === 'true') {
        cmd += ' --force';
    }

    exec(cmd, (error, stdout, stderr) => {
        if (error) {
            console.error('Delete image error:', stderr);
            return res.status(500).json({ error: stderr || 'Failed to delete image' });
        }
        res.json({ message: 'Image deleted successfully', output: stdout });
    });
});

// 15. Deploy from Image
app.post('/api/images/:name/deploy', (req, res) => {
    const { name } = req.params;
    const { clusterName, hosts, dashUser, dashPass, commonPassword } = req.body;

    if (!clusterName) return res.status(400).json({ error: 'Missing cluster name' });
    if (!hosts || !Array.isArray(hosts) || hosts.length === 0) {
        return res.status(400).json({ error: 'Missing or invalid hosts array' });
    }
    if (!dashUser) return res.status(400).json({ error: 'Missing dashboard user' });
    if (!dashPass) return res.status(400).json({ error: 'Missing dashboard password' });

    // The script expects: --image-name <name> --cluster-name <name> --hosts <json> --dash-user <user> --dash-pass <pass>
    const hostsJson = JSON.stringify(hosts);
    const escapedHosts = hostsJson.replace(/'/g, "'\\''");

    let cmd = `${SCRIPT_DIR}/deploy-from-image.sh --image-name "${name}" --cluster-name "${clusterName}" --hosts '${escapedHosts}' --dash-user "${dashUser}" --dash-pass "${dashPass}"`;

    if (commonPassword) {
        cmd += ` --common-password "${commonPassword}"`;
    }

    exec(cmd, { maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
        if (error) {
            console.error('Deploy from image error:', stderr);
            return res.status(500).json({ error: stderr || 'Deployment failed' });
        }
        res.json({ message: 'Deployment started', output: stdout });
    });
});

// 16. Create from Spec
app.post('/api/clusters/spec', (req, res) => {
    const { spec, dashUser, dashPass, clusterName, password } = req.body; // spec content string and password from UI

    if (!spec) return res.status(400).json({ error: 'Missing spec content' });
    if (!clusterName) return res.status(400).json({ error: 'Missing cluster name' });

    const tempFile = `/tmp/cluster-spec-${Date.now()}.yaml`;
    fs.writeFile(tempFile, spec)
        .then(() => {
            const env = { ...process.env };
            if (dashUser) env.HUB_DASHBOARD_USER = dashUser;
            if (dashPass) env.HUB_DASHBOARD_PASS = dashPass;
            if (password) env.HUB_PASSWORD = password; // Pass password from UI

            const cmd = `${SCRIPT_DIR}/create-from-spec.sh ${clusterName} ${tempFile}`;
            exec(cmd, { env }, (error, stdout, stderr) => {
                fs.unlink(tempFile).catch(() => { });
                if (error) {
                    return res.status(500).json({ error: stderr });
                }
                res.json({ message: 'Cluster creation from spec started', output: stdout });
            });
        })
        .catch(err => res.status(500).json({ error: 'Failed to write spec file' }));
});

// 17. Generic API Proxy
app.all('/api/proxy/:clusterName/*', async (req, res) => {
    const { clusterName } = req.params;
    const endpoint = req.params[0]; // Captures the * part

    try {
        const client = new CephClient(clusterName);

        // Forward the request
        // We need to handle query parameters as well
        const queryString = req.url.split('?')[1];
        const targetEndpoint = queryString ? `/${endpoint}?${queryString}` : `/${endpoint}`;

        const responseData = await client.request(req.method, targetEndpoint, req.body);
        res.json(responseData);
    } catch (err) {
        console.error(`Proxy error for ${clusterName} ${endpoint}:`, err.message);
        res.status(err.response?.status || 500).json(err.response?.data || { error: err.message });
    }
});

// ---- Return cached overview (reads Redis key via podman redis-cli) ----
// This is the CACHED version - reads from Redis instead of polling clusters directly
app.get('/api/cache/overview-all', async (req, res) => {
    const REDIS_KEY = 'ceph-hub:cache:all-clusters';
    const REDIS_CONTAINER = process.env.REDIS_CONTAINER || 'ceph-hub-redis';

    try {
        // Use podman to exec redis-cli and get the key
        const cmd = `podman exec -i ${REDIS_CONTAINER} redis-cli GET ${REDIS_KEY}`;
        exec(cmd, { maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
            if (err) {
                console.error('Failed to read cache from redis:', stderr || err.message);
                return res.status(500).json({ error: 'Failed to read cache', detail: stderr || err.message });
            }

            const body = stdout && stdout.trim();
            if (!body || body === '(nil)') {
                console.warn('No cache data found in Redis, returning empty array');
                return res.json([]);
            }

            try {
                const data = JSON.parse(body);
                return res.json(data);
            } catch (e) {
                // If the value is not JSON, return raw
                console.warn('Cache value is not JSON, returning raw string');
                return res.json({ raw: body });
            }
        });
    } catch (err) {
        console.error('Cache read error:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// Refresh Ceph dashboard tokens for all clusters using cluster-specific credentials from credentials file
async function refreshClusterTokensForAll() {
    try {
        const clusters = await getInventory();

        // Read credentials file to get cluster-specific credentials
        let credentials = {};
        try {
            const credData = await fs.readFile(CREDENTIALS_FILE, 'utf8');
            const lines = credData.split('\n').filter(line => line.trim());
            lines.forEach(line => {
                const parts = line.split(':');
                if (parts.length >= 3) {
                    const clusterName = parts[0].trim();
                    const username = parts[1].trim();
                    // Password might contain ':', so join remaining parts
                    const password = parts.slice(2).join(':').trim();
                    if (clusterName && username && password) {
                        credentials[clusterName] = { username, password };
                        console.log(`Loaded credentials for cluster: ${clusterName}`);
                    }
                }
            });
            console.log(`Total credentials loaded: ${Object.keys(credentials).length}`);
        } catch (err) {
            console.warn('Could not read credentials file:', err.message);
        }

        const promises = clusters.map(cluster => new Promise((resolve) => {
            const mgrIp = cluster.ips[0];
            const creds = credentials[cluster.name];

            if (!creds) {
                console.warn(`No credentials found for cluster ${cluster.name}, skipping token refresh`);
                return resolve({ cluster: cluster.name, success: false, error: 'No credentials configured' });
            }

            const cmd = `${SCRIPT_DIR}/get-ceph-token.sh ${cluster.name} ${mgrIp} ${creds.username} ${creds.password}`;
            exec(cmd, { timeout: 20000, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
                if (err) {
                    console.error(`Token refresh failed for ${cluster.name} (${mgrIp}):`, stderr || err.message);
                    return resolve({ cluster: cluster.name, success: false, error: stderr || err.message });
                }
                const token = stdout && stdout.trim();
                console.log(`Token refreshed for ${cluster.name}: ${token ? 'OK' : 'EMPTY'}`);
                resolve({ cluster: cluster.name, success: !!token });
            });
        }));

        const results = await Promise.all(promises);
        return results;
    } catch (e) {
        console.error('refreshClusterTokensForAll error:', e.message);
        return [];
    }
}

// Auth: Register (simple file-backed)
app.post('/api/auth/register', async (req, res) => {
    try {
        const { username, password } = req.body || {};
        if (!username || !password) return res.status(400).json({ error: 'username and password required' });

        const users = await readUsers();
        if (users.find(u => u.username === username)) {
            return res.status(409).json({ error: 'User already exists' });
        }

        const hash = bcrypt.hashSync(password, 10);
        users.push({ username, passwordHash: hash });
        await writeUsers(users);
        res.json({ ok: true });
    } catch (err) {
        console.error('Register error:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// Auth: Verify Token (Persistence)
app.get('/api/auth/verify', requireAuth, async (req, res) => {
    console.log('[BACKEND] /api/auth/verify called by:', req.currentUser?.id);
    try {
        const username = req.currentUser.id; // From JWT middleware

        // Check database
        const dbResult = await pool.query('SELECT * FROM tenants WHERE id = $1', [username]);
        if (dbResult.rows.length > 0) {
            const user = dbResult.rows[0];
            return res.json({
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    assigned_cluster_id: user.assigned_cluster_id
                }
            });
        }

        // Check legacy file users
        const users = await readUsers();
        const user = users.find(u => u.username === username);
        if (user) {
            return res.json({
                user: {
                    username,
                    role: user.role || 'client'
                }
            });
        }

        res.status(404).json({ error: 'User not found' });
    } catch (err) {
        console.error('Verify error:', err);
        res.status(500).json({ error: 'Verification failed' });
    }
});

// Auth: Login - returns JWT and triggers cluster token refresh using supplied credentials
app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body || {};
        console.log(`[LOGIN DEBUG] Attempt for user: ${username}`); // DEBUG: Trace login
        if (!username || !password) return res.status(400).json({ error: 'username and password required' });

        // Check database first (new auth system)
        const dbResult = await pool.query('SELECT * FROM tenants WHERE id = $1', [username]);
        console.log(`[LOGIN DEBUG] DB Search Result Length: ${dbResult.rows.length}`); // DEBUG: Trace DB result
        if (dbResult.rows.length > 0) {
            const user = dbResult.rows[0];

            // Check if user has password_hash set
            if (user.password_hash) {
                const ok = bcrypt.compareSync(password, user.password_hash);
                if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

                const token = jwt.sign({ username: user.id }, JWT_SECRET, { expiresIn: '8h' });

                return res.json({
                    token,
                    user: {
                        id: user.id,
                        name: user.name,
                        email: user.email,
                        role: user.role,
                        assigned_cluster_id: user.assigned_cluster_id
                    }
                });
            }
        }

        // Fallback to file-based users (legacy - will be removed)
        const users = await readUsers();
        const user = users.find(u => u.username === username);
        if (!user) return res.status(401).json({ error: 'Invalid credentials' });

        const ok = bcrypt.compareSync(password, user.passwordHash);
        if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

        const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: '8h' });

        // Trigger token refresh for all clusters using cluster-specific credentials from credentials file
        // Run in background but wait for results before returning so user knows status
        const refreshResults = await refreshClusterTokensForAll();

        res.json({ token, refresh: refreshResults, user: { username, role: user.role || 'client' } });
    } catch (err) {
        console.error('Login error:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// Auth: Register new user
app.post('/api/auth/register', async (req, res) => {
    try {
        const { username, email, password, name, role } = req.body || {};

        console.log('=== REGISTRATION DEBUG ===');
        console.log('Full request body:', JSON.stringify(req.body, null, 2));
        console.log('Received role field:', role);
        console.log('Role type:', typeof role);

        // Validation
        if (!username || !email || !password || !name) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        // Validate role
        const userRole = role === 'admin' ? 'admin' : 'client';
        console.log('role === "admin"?', role === 'admin');
        console.log('Final userRole:', userRole);
        console.log('========================');

        // Password strength validation
        if (password.length < 8) {
            return res.status(400).json({ error: 'Password must be at least 8 characters long' });
        }

        // Check if username already exists
        const existingUser = await pool.query('SELECT id FROM tenants WHERE id = $1', [username]);
        if (existingUser.rows.length > 0) {
            return res.status(409).json({ error: 'Username already exists' });
        }

        // Check if email already exists
        const existingEmail = await pool.query('SELECT id FROM tenants WHERE email = $1', [email]);
        if (existingEmail.rows.length > 0) {
            return res.status(409).json({ error: 'Email already registered' });
        }

        // Hash password
        const password_hash = bcrypt.hashSync(password, 10);

        // Insert new user
        const result = await pool.query(
            'INSERT INTO tenants (id, name, email, role, password_hash) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, role',
            [username, name, email, userRole, password_hash]
        );

        const newUser = result.rows[0];

        // Generate JWT token for immediate login
        const token = jwt.sign({ username: newUser.id }, JWT_SECRET, { expiresIn: '8h' });

        console.log(`[REGISTER] New user created: ${username} (${userRole})`);

        res.status(201).json({
            token,
            user: {
                id: newUser.id,
                name: newUser.name,
                email: newUser.email,
                role: newUser.role
            }
        });
    } catch (err) {
        console.error('Registration error:', err.message);
        res.status(500).json({ error: 'Registration failed: ' + err.message });
    }
});

// Auth: Change Password - requires valid JWT and current password
app.post('/api/auth/change-password', async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const token = authHeader.split(' ')[1];
        let decoded;
        try {
            decoded = jwt.verify(token, JWT_SECRET);
        } catch (err) {
            return res.status(401).json({ error: 'Invalid token' });
        }

        const { username, currentPassword, newPassword } = req.body || {};

        if (!username || !currentPassword || !newPassword) {
            return res.status(400).json({ error: 'username, currentPassword, and newPassword required' });
        }

        // Verify username matches the token
        if (decoded.username !== username) {
            return res.status(403).json({ error: 'Username mismatch' });
        }

        const users = await readUsers();
        const user = users.find(u => u.username === username);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Verify current password
        const passwordOk = bcrypt.compareSync(currentPassword, user.passwordHash);
        if (!passwordOk) {
            return res.status(401).json({ error: 'Current password is incorrect' });
        }

        // Validate new password
        if (newPassword.length < 6) {
            return res.status(400).json({ error: 'New password must be at least 6 characters' });
        }

        // Update password
        const newHash = bcrypt.hashSync(newPassword, 10);
        user.passwordHash = newHash;
        await writeUsers(users);

        res.json({ ok: true, message: 'Password changed successfully' });
    } catch (err) {
        console.error('Change password error:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// Catch-all for SPA
app.get('*', (req, res) => {
    // If path looks like an API route, return 404 JSON for clarity
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found' });
    }

    if (!frontendPath) {
        return res.status(404).send('Not found');
    }

    res.sendFile(path.join(frontendPath, 'index.html'));
});

// --- Dev convenience: allow quick GET testing of a few harmless commands ---
// NOTE: This is intentionally limited to a small allowlist and should only be used
// for debugging in development. In production rely on POST /api/exec and a strict
// server-side allowlist and BEARER_TOKEN authentication.
app.get('/api/exec', ensureAuth, async (req, res) => {
    const { command } = req.query || {};
    let args = [];
    if (!command) return res.status(400).json({ error: 'Missing command query param' });

    if (req.query.args) {
        if (Array.isArray(req.query.args)) args = req.query.args;
        else args = String(req.query.args).split(',').filter(Boolean);
    }

    // Small allowlist for safe debugging via GET
    const allowlist = new Set(['echo', 'uname', 'ls', 'cat']);
    const cmdBase = path.basename(String(command).trim()).split(' ')[0];
    if (!allowlist.has(cmdBase)) return res.status(403).json({ error: 'Command not allowed via GET' });

    try {
        const proc = spawn(command, args, { shell: false });
        let stdout = '';
        let stderr = '';

        if (proc.stdout) proc.stdout.on('data', d => stdout += d.toString());
        if (proc.stderr) proc.stderr.on('data', d => stderr += d.toString());

        proc.on('close', (code, signal) => {
            res.json({ command, args, code, signal, stdout, stderr });
        });

        proc.on('error', (err) => {
            res.status(500).json({ error: err.message, stdout, stderr });
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ---- Socket.IO Terminal Handler ----
io.on('connection', (socket) => {
    console.log('Terminal client connected:', socket.id);

    // Spawn a new PTY terminal
    const shell = process.env.SHELL || 'bash';
    const term = pty.spawn(shell, [], {
        name: 'xterm-256color',
        cols: 80,
        rows: 24,
        cwd: process.env.HOME || '/root',
        env: process.env
    });

    // Send terminal output to client
    term.on('data', (data) => {
        socket.emit('output', data);
    });

    // Receive input from client
    socket.on('input', (data) => {
        term.write(data);
    });

    // Handle terminal resize
    socket.on('resize', ({ cols, rows }) => {
        try {
            term.resize(cols, rows);
        } catch (err) {
            console.error('Resize error:', err.message);
        }
    });

    // Clean up on disconnect
    socket.on('disconnect', () => {
        console.log('Terminal client disconnected:', socket.id);
        term.kill();
    });
});

// --- Volume Management APIs ---

// 17. List Volumes for Tenant
app.get('/api/volumes', resolveTenantCluster, async (req, res) => {
    try {
        const tenantId = req.user.id;
        const result = await pool.query(
            'SELECT * FROM volumes WHERE tenant_id = $1 ORDER BY created_at DESC',
            [tenantId]
        );
        res.json(result.rows);
    } catch (err) {
        console.error('List volumes error:', err);
        res.status(500).json({ error: err.message });
    }
});

// 18. Create Volume
app.post('/api/volumes', resolveTenantCluster, async (req, res) => {
    const { name, size } = req.body;
    const tenant = req.user;
    const clusterName = tenant.assigned_cluster_id; // Assuming this is the cluster name for now

    if (!name || !size) return res.status(400).json({ error: 'Name and size are required' });

    try {
        // 1. Create RBD image on Ceph Cluster
        // Note: Using 'rbd create' via ceph-hub CLI wrapper
        // Syntax: ceph-hub <cluster> rbd create <pool>/<image> --size <size>
        // We'll use a default pool 'vm-images' for now
        const poolName = 'vm-images';
        const imageName = `${tenant.name}-${name}`; // Namespace by tenant name to avoid collisions

        const cmd = `ceph-hub ${clusterName} rbd create ${poolName}/${imageName} --size ${size}`;
        console.log(`Executing: ${cmd}`);

        await new Promise((resolve, reject) => {
            exec(cmd, (error, stdout, stderr) => {
                if (error) {
                    console.error(`RBD Create Error: ${stderr}`);
                    reject(new Error(stderr || 'Failed to create volume on Ceph'));
                } else {
                    resolve(stdout);
                }
            });
        });

        // 2. Record in Database
        const result = await pool.query(
            `INSERT INTO volumes (name, size, status, cluster_id, tenant_id, device_path) 
             VALUES ($1, $2, 'Available', $3, $4, $5) 
             RETURNING *`,
            [name, size, clusterName, tenant.id, `${poolName}/${imageName}`]
        );

        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('Create volume error:', err);
        res.status(500).json({ error: err.message });
    }
});

// 17. Get Prometheus Metrics from a Cluster
app.get('/api/metrics/prometheus/:cluster', async (req, res) => {
    const { cluster } = req.params;
    const { query, start, end, step } = req.query;

    try {
        const clusters = await getInventory();
        const clusterInfo = clusters.find(c => c.name === cluster);

        if (!clusterInfo) {
            return res.status(404).json({ error: 'Cluster not found' });
        }

        const mgr_ip = clusterInfo.ips[0];
        const prometheus_url = `http://${mgr_ip}:9095`;

        const url_params = new URLSearchParams();
        if (query) url_params.append('query', query);
        if (start) url_params.append('start', start);
        if (end) url_params.append('end', end);
        if (step) url_params.append('step', step || '15s');

        const prom_endpoint = end ? 'query_range' : 'query';
        const prom_url = `${prometheus_url}/api/v1/${prom_endpoint}?${url_params.toString()}`;

        const response = await fetch(prom_url);
        const data = await response.json();

        res.json(data);
    } catch (err) {
        console.error('Prometheus query error:', err);
        res.status(500).json({ error: err.message });
    }
});

// 18. Multi-Cluster Metrics Proxy
// Frontend calls this to get time-series data for all clusters
// Using native fetch in Node 20+

// 18. Multi-Cluster Metrics Proxy
// Frontend calls this to get time-series data for all clusters
app.post('/api/metrics/multi-cluster', async (req, res) => {
    const { clusters, metrics, start, end, step } = req.body;
    const PROMETHEUS_URL = 'http://localhost:9091';

    try {
        const now = Math.floor(Date.now() / 1000);
        const startTime = start || (now - 3600);

        const results = await Promise.all(clusters.map(async (cluster) => {
            try {
                const labelFilter = `cluster="${cluster.name || cluster.cluster_name}"`;
                const clusterData = { cluster: cluster.name || cluster.cluster_name };

                for (const metric of metrics) {
                    let query = '';
                    switch (metric) {
                        case 'health': query = `ceph_health_status{${labelFilter}}`; break;
                        case 'used_bytes': query = `ceph_cluster_total_used_bytes{${labelFilter}}`; break;
                        // Use Pool metrics for IOPS/Throughput as they are more reliably populated
                        case 'iops': query = `sum(rate(ceph_pool_rd[1m]{${labelFilter}})) + sum(rate(ceph_pool_wr[1m]{${labelFilter}}))`; break;
                        case 'throughput': query = `sum(rate(ceph_pool_rd_bytes[1m]{${labelFilter}})) + sum(rate(ceph_pool_wr_bytes[1m]{${labelFilter}}))`; break;
                        // Latency is an OSD gauge
                        case 'latency': query = `avg(ceph_osd_commit_latency_ms{${labelFilter}})`; break;
                    }
                    if (!query) continue;

                    const queryUrl = `${PROMETHEUS_URL}/api/v1/query_range?query=${encodeURIComponent(query)}&start=${startTime}&end=${now}&step=${step || '15s'}`;
                    const resp = await fetch(queryUrl);
                    const json = await resp.json();
                    clusterData[metric] = json.data?.result[0]?.values || [];
                }
                return clusterData;
            } catch (err) {
                console.error(`Error processing cluster ${cluster.name}:`, err);
                return { cluster: cluster.name, error: err.message };
            }
        }));

        res.json(results);
    } catch (err) {
        console.error('Multi-cluster metrics error:', err);
        res.status(500).json({ error: err.message });
    }
});



server.listen(PORT, () => {
    console.log(`Ceph Hub Backend running on port ${PORT}`);
    console.log(`Terminal WebSocket available at ws://localhost:${PORT}/terminal/socket.io`);
});
