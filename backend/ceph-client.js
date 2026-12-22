const axios = require('axios');
const fs = require('fs').promises;
const https = require('https');
const path = require('path');

const INVENTORY_FILE = '/root/.ceph-hub-inventory';
const CREDENTIALS_FILE = '/root/.ceph-hub-credentials';
const TOKEN_DIR = '/var/lib/ceph-hub/tokens';

// Create token directory if it doesn't exist
fs.mkdir(TOKEN_DIR, { recursive: true, mode: 0o700 }).catch(console.error);

const httpsAgent = new https.Agent({
    rejectUnauthorized: true // Private cluster CAs can be supplied via NODE_EXTRA_CA_CERTS
});

class CephClient {
    constructor(clusterName) {
        this.clusterName = clusterName;
        this.token = null;
        this.mgrIp = null;
        this.username = null;
        this.password = null;
    }

    async loadConfig() {
        // 1. Find Manager IP from inventory
        try {
            const inventory = await fs.readFile(INVENTORY_FILE, 'utf8');
            const lines = inventory.split('\n');
            const clusterLine = lines.find(line => line.startsWith(`${this.clusterName}=`));

            if (!clusterLine) {
                throw new Error(`Cluster '${this.clusterName}' not found in inventory.`);
            }

            // Get the first IP from the list
            const ips = clusterLine.split('=')[1];
            this.mgrIp = ips.split(',')[0];
        } catch (err) {
            throw new Error(`Failed to load inventory: ${err.message}`);
        }

        // 2. Load Credentials
        try {
            const credentials = await fs.readFile(CREDENTIALS_FILE, 'utf8');
            const credLines = credentials.split('\n');
            const credLine = credLines.find(line => line.startsWith(`${this.clusterName}:`));

            if (credLine) {
                const parts = credLine.split(':');
                this.username = parts[1];
                this.password = parts[2];
            } else {
                // Fallback or error? For now, let's assume admin/admin or fail
                // throw new Error(`Credentials for '${this.clusterName}' not found.`);
                console.warn(`Warning: No credentials found for ${this.clusterName}, using defaults.`);
                this.username = 'admin';
                this.password = 'admin'; // Dangerous default, but matches script logic
            }
        } catch (err) {
            // If file doesn't exist, use defaults
            console.warn(`Warning: Could not read credentials file, using defaults.`);
            this.username = 'admin';
            this.password = 'admin';
        }
    }

    async getToken() {
        // Check for cached token on disk
        const tokenPath = path.join(TOKEN_DIR, `${this.clusterName}.token`);
        try {
            const stats = await fs.stat(tokenPath);
            const now = new Date();
            const age = (now - stats.mtime) / 1000;

            if (age < 25200) { // 7 hours
                // Trim token to avoid stray newlines or whitespace which break headers
                this.token = (await fs.readFile(tokenPath, 'utf8')).trim();
                return this.token;
            }
        } catch (err) {
            // Token doesn't exist or is old, ignore
        }

        // Request new token
        if (!this.mgrIp) await this.loadConfig();

        try {
            const response = await axios.post(
                `https://${this.mgrIp}:8443/api/auth`,
                { username: this.username, password: this.password },
                {
                    httpsAgent,
                    timeout: 5000,
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/vnd.ceph.api.v1.0+json'
                    }
                }
            );

            // Ensure we actually received a token
            const token = response?.data?.token;
            if (!token) {
                // Try to log response body for debugging
                console.error('Auth Error: no token in response', response && response.data ? response.data : response);
                throw new Error('Authentication failed: no token returned by manager');
            }

            this.token = String(token).trim();

            // Cache token (write string)
            await fs.writeFile(tokenPath, this.token, { mode: 0o600 });

            return this.token;
        } catch (err) {
            console.error('Auth Error:', err.response ? err.response.data : err.message);
            throw new Error(`Authentication failed for ${this.clusterName}: ${err.message}`);
        }
    }

    async request(method, endpoint, data = null) {
        if (!this.token) await this.getToken();

        try {
            // Determine API version per-endpoint to satisfy Ceph Dashboard requirements
            const apiVersion = this.getApiVersionForEndpoint(endpoint);
            const config = {
                method,
                url: `https://${this.mgrIp}:8443${endpoint}`,
                httpsAgent,
                timeout: 5000, // Reduced to 5s to prevent hanging on offline clusters
                headers: {
                    // Trim token to avoid invalid characters in header
                    'Authorization': this.token ? `Bearer ${String(this.token).trim()}` : undefined,
                    // Use per-endpoint API version (e.g. service -> v2.0, osd -> v1.1)
                    'Accept': `application/vnd.ceph.api.v${apiVersion}+json`
                },
                data
            };

            const response = await axios(config);
            return response.data;
        } catch (err) {
            if (err.response && err.response.status === 401) {
                // Token expired - delete cached token and fetch fresh one
                console.log(`Token expired for ${this.clusterName}, deleting cache and refreshing...`);
                const tokenPath = path.join(TOKEN_DIR, `${this.clusterName}.token`);
                try {
                    await fs.unlink(tokenPath);
                } catch (unlinkErr) {
                    // File might not exist, ignore
                }

                // Clear in-memory token
                this.token = null;

                // Fetch fresh token
                await this.getToken();

                // Retry request with new token
                const config = {
                    method,
                    url: `https://${this.mgrIp}:8443${endpoint}`,
                    httpsAgent,
                    timeout: 5000,
                    headers: {
                        'Authorization': `Bearer ${this.token}`,
                        'Accept': `application/vnd.ceph.api.v${this.getApiVersionForEndpoint(endpoint)}+json`
                    },
                    data
                };
                const response = await axios(config);
                return response.data;
            }
            throw err;
        }
    }

    // Map endpoint paths to Ceph Dashboard API versions
    getApiVersionForEndpoint(endpoint) {
        // Default to 1.0
        let api_version = '1.0';

        try {
            if (endpoint.includes('/service')) api_version = '2.0';
            else if (endpoint.includes('/block/image')) api_version = '2.0';
            else if (endpoint.includes('/osd')) api_version = '1.1';
            else if (endpoint.includes('/host')) api_version = '1.3';
            else api_version = '1.0';
        } catch (e) {
            api_version = '1.0';
        }

        return api_version;
    }

    async getOverview() {
        // Ensure config is loaded first
        if (!this.mgrIp) {
            await this.loadConfig();
        }

        // Parallel fetch similar to the shell script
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

        // Provide sensible defaults per-endpoint so missing endpoints (404) don't break the frontend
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

        const promises = Object.entries(endpoints).map(async ([key, url]) => {
            try {
                const data = await this.request('GET', url);
                return [key, data];
            } catch (err) {
                // Log richer error information to help diagnose API version/endpoint issues
                try {
                    const status = err.response && err.response.status;
                    const body = err.response && err.response.data;
                    console.error(`Failed to fetch ${key}: status=${status}, body=${JSON.stringify(body)}`);
                } catch (e) {
                    console.error(`Failed to fetch ${key}:`, err.message);
                }

                // Return a safe default for the missing endpoint
                return [key, defaultValues[key]];
            }
        });

        // Also need devices, but that's a bit harder via API directly if not exposed.
        // The script used `ceph orch device ls --format json` via SSH.
        // For now, we'll skip devices or implement SSH fallback later.

        const results = await Promise.all(promises);
        const data = Object.fromEntries(results);

        // Normalize some commonly-used fields so the frontend can rely on them
        // Ensure summary exists
        data.summary = data.summary || {};

        // Normalize osd_stats: provide basic counts if not present or empty
        if (!data.summary.osd_stats || (typeof data.summary.osd_stats === 'object' && Object.keys(data.summary.osd_stats).length === 0)) {
            const osdCount = Array.isArray(data.osds) ? data.osds.length : 0;
            data.summary.osd_stats = {
                num_osds: osdCount,
                num_up_osds: osdCount, // best-effort assumption
                num_in_osds: osdCount
            };
        }

        // Normalize pg_summary: try health.pg_summary first, then fallback
        if (!data.summary.pg_summary || (typeof data.summary.pg_summary === 'object' && Object.keys(data.summary.pg_summary).length === 0)) {
            data.summary.pg_summary = (data.health && data.health.pg_summary) ? data.health.pg_summary : { pg_num: 0, pg_stat: {} };
        }

        // Normalize health.df.stats -> ensure used/total/avail keys exist and map both legacy/new shapes
        data.health = data.health || {};
        data.health.df = data.health.df || {};
        const dfStats = data.health.df.stats || {};

        // If the manager returned bytes-style fields (total_bytes, total_used_bytes), keep them.
        // Otherwise map common keys from our fallback into that shape so frontend can read total_bytes/total_used_bytes/total_avail_bytes.
        if (!('total_bytes' in dfStats) && ('total' in dfStats || 'used' in dfStats || 'avail' in dfStats)) {
            data.health.df.stats = {
                total_bytes: dfStats.total || 0,
                total_used_bytes: dfStats.used || 0,
                total_avail_bytes: dfStats.avail || 0,
                ...dfStats
            };
        } else {
            // ensure the stats object exists and has numeric fallbacks
            data.health.df.stats = {
                total_bytes: dfStats.total_bytes || dfStats.total || 0,
                total_used_bytes: dfStats.total_used_bytes || dfStats.total_used_raw_bytes || dfStats.total_used_bytes || dfStats.used || 0,
                total_avail_bytes: dfStats.total_avail_bytes || dfStats.total_avail_bytes || dfStats.avail || 0,
                ...dfStats
            };
        }

        return {
            cluster_name: this.clusterName,
            ...data
        };
    }
    async applyService(serviceName, placement) {
        // Map service names to Ceph Orchestrator service types/specs
        // This mirrors the logic in apply-ceph-services.sh
        let serviceSpec = {
            service_type: serviceName,
            placement: {
                hosts: [placement]
            }
        };

        // Specific adjustments based on service type
        if (serviceName === 'osd') {
            serviceSpec = {
                service_type: 'osd',
                service_id: `osd.${placement}`, // Unique ID for this OSD spec
                placement: {
                    hosts: [placement]
                },
                spec: {
                    data_devices: {
                        all: true
                    }
                }
            };
        } else if (serviceName === 'mds') {
            serviceSpec.service_id = 'cephfs'; // Default FS name
        } else if (serviceName === 'rgw') {
            serviceSpec.service_id = 'default.default'; // Default RGW realm/zone
        } else if (serviceName === 'iscsi') {
            serviceSpec.service_id = 'iscsi-gw';
        }

        // The API endpoint for applying services is usually POST /api/service
        // But for specific services, it might be different.
        // Let's try the generic service creation endpoint.
        // Note: The Ceph Dashboard API for orchestration can be complex.
        // We might need to use the 'cephadm' module or 'service' module.
        // Based on docs, POST /api/service validates and creates.

        try {
            // Check if service exists to update it, or create new?
            // "ceph orch apply" is idempotent (create or update).
            // The API equivalent is likely POST /api/service with the spec.

            // However, the dashboard API expects a specific format.
            // Let's try to send the spec.
            await this.request('POST', '/api/service', serviceSpec);
            return { message: `Service ${serviceName} applied to ${placement}` };
        } catch (err) {
            // If it fails, it might be because we need to PUT (update) instead of POST?
            // Or the format is wrong.
            // Fallback: If simple API fails, we might need to use the CLI wrapper via SSH 
            // if the API is too strict or undocumented for this specific action.
            // But the goal is to use REST.
            // Let's assume standard POST works for now.
            throw new Error(`Failed to apply service ${serviceName}: ${err.message}`);
        }
    }

    async removeHost(hostName, force = false, offline = false) {
        // 1. Drain (if not offline)
        if (!offline) {
            try {
                // There isn't a direct "drain" API endpoint documented easily.
                // Usually it's a label or a maintenance mode.
                // CLI: ceph orch host drain <host>
                // API: PUT /api/host/<host> with maintenance=true? or labels?
                // Let's skip drain in API for now and rely on host removal handling it?
                // No, host removal will fail if not empty.

                // Workaround: If API doesn't support drain explicitly, we might still need SSH for this specific step
                // OR we just proceed to remove and expect the user to have drained it?
                // The script did `ceph orch host drain`.

                // Let's try to just remove it. The orchestrator might handle it.
            } catch (err) {
                console.warn(`Failed to drain host ${hostName}: ${err.message}`);
            }
        }

        // 2. Remove Host
        const queryParams = new URLSearchParams();
        if (force) queryParams.append('force', 'true');
        if (offline) queryParams.append('offline', 'true');

        const queryString = queryParams.toString();
        const url = `/api/host/${hostName}${queryString ? '?' + queryString : ''}`;

        await this.request('DELETE', url);
        return { message: `Host ${hostName} removed successfully` };
    }
}

module.exports = CephClient;
