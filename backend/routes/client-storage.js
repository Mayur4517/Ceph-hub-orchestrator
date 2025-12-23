// Client Storage API Routes
// Handles block storage (RBD/NVMe-oF), object storage (S3/RGW), and filesystem (CephFS) operations

const express = require('express');
const router = express.Router();
const { Client: SSHClient } = require('ssh2');
const { Pool } = require('pg');
const path = require('path');
const fs = require('fs').promises;
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'ceph_hub',
    password: 'postgres',
    port: 5432,
});

const SCRIPTS_DIR = '/root/ceph_configuration_scripts';

// Helper: Execute script on remote node via SSH
async function executeOnNode(nodeId, scriptContent, args = []) {
    const nodeResult = await pool.query('SELECT * FROM client_nodes WHERE id = $1', [nodeId]);
    if (nodeResult.rows.length === 0) {
        throw new Error('Client node not found');
    }

    const node = nodeResult.rows[0];

    return new Promise((resolve, reject) => {
        const conn = new SSHClient();

        conn.on('ready', () => {
            // Upload script and execute
            const scriptName = `/tmp/ceph_script_${Date.now()}.sh`;
            const command = `cat > ${scriptName} && chmod +x ${scriptName} && ${scriptName} ${args.join(' ')} && rm ${scriptName}`;

            conn.exec(command, (err, stream) => {
                if (err) {
                    conn.end();
                    return reject(err);
                }

                // Write script content to stdin
                stream.write(scriptContent);
                stream.end();

                let stdout = '';
                let stderr = '';

                stream.on('close', (code, signal) => {
                    conn.end();
                    if (code !== 0) {
                        reject(new Error(`Script failed with code ${code}: ${stderr}`));
                    } else {
                        resolve({ stdout, stderr, code });
                    }
                }).on('data', (data) => {
                    stdout += data.toString();
                }).stderr.on('data', (data) => {
                    stderr += data.toString();
                });
            });
        });

        conn.on('error', (err) => {
            reject(err);
        });

        conn.connect({
            host: node.ip_address,
            port: 22,
            username: node.ssh_user,
            password: node.ssh_password,
            // TODO: Support SSH key authentication
            // privateKey: node.ssh_key_path ? require('fs').readFileSync(node.ssh_key_path) : undefined
        });
    });
}

// Helper: Execute script on cluster node
async function executeOnCluster(clusterId, scriptPath, args = []) {
    // Get cluster info to find a node to run on
    const clusterResult = await pool.query('SELECT * FROM clusters WHERE id = $1', [clusterId]);
    if (clusterResult.rows.length === 0) {
        throw new Error('Cluster not found');
    }

    const cluster = clusterResult.rows[0];

    // Read inventory to get cluster IPs
    const inventory = await fs.readFile('/root/.ceph-hub-inventory', 'utf8');
    const clusterLine = inventory.split('\n').find(line => line.startsWith(`${clusterId}=`));

    if (!clusterLine) {
        throw new Error('Cluster not found in inventory');
    }

    const ips = clusterLine.split('=')[1].split(',').map(ip => ip.trim());
    const clusterIp = ips[0]; // Use first IP as admin node

    // For now, assume we can run locally if on same node, otherwise need SSH
    // Since scripts are on admin node, we'll run locally
    const command = `${scriptPath} ${args.join(' ')}`;
    const { stdout, stderr } = await execPromise(command);

    return { stdout, stderr, code: 0 };
}

// ============= CLIENT NODE MANAGEMENT =============

// Register a new client node
router.post('/nodes/register', async (req, res) => {
    try {
        const { ip_address, ssh_user, ssh_password, ssh_key_path, node_type } = req.body;
        const userId = req.currentUser.id;
        const clusterId = req.currentUser.assigned_cluster_id;

        if (!ip_address || !ssh_user) {
            return res.status(400).json({ error: 'Missing ip_address or ssh_user' });
        }

        if (!ssh_password && !ssh_key_path) {
            return res.status(400).json({ error: 'Either ssh_password or ssh_key_path required' });
        }

        // Test connection
        try {
            const testConn = new SSHClient();
            await new Promise((resolve, reject) => {
                testConn.on('ready', () => {
                    testConn.end();
                    resolve();
                }).on('error', reject);

                testConn.connect({
                    host: ip_address,
                    port: 22,
                    username: ssh_user,
                    password: ssh_password
                });

                setTimeout(() => reject(new Error('Connection timeout')), 10000);
            });
        } catch (err) {
            return res.status(400).json({ error: 'SSH connection test failed', details: err.message });
        }

        const result = await pool.query(
            `INSERT INTO client_nodes (user_id, cluster_id, ip_address, ssh_user, ssh_password, ssh_key_path, status, node_type)
             VALUES ($1, $2, $3, $4, $5, $6, 'active', $7)
             RETURNING *`,
            [userId, clusterId, ip_address, ssh_user, ssh_password, ssh_key_path, node_type || 'client']
        );

        // Get NQN from the client
        try {
            const scriptContent = await fs.readFile(path.join(SCRIPTS_DIR, 'client_connect_disk.sh'), 'utf8');
            const { stdout } = await executeOnNode(result.rows[0].id, scriptContent, ['--get-nqn']);
            const nqnData = JSON.parse(stdout.trim());

            if (nqnData.status === 'success') {
                await pool.query('UPDATE client_nodes SET nqn = $1 WHERE id = $2', [nqnData.nqn, result.rows[0].id]);
                result.rows[0].nqn = nqnData.nqn;
            }
        } catch (err) {
            console.error('Failed to get NQN:', err);
        }

        // If hypervisor, detect libvirt and VMs
        if (node_type === 'hypervisor') {
            try {
                const scriptContent = await fs.readFile(path.join(SCRIPTS_DIR, 'hypervisor_detect.sh'), 'utf8');
                const { stdout } = await executeOnNode(result.rows[0].id, scriptContent, []);
                const hvData = JSON.parse(stdout.trim());
                
                if (hvData.has_libvirt) {
                    await pool.query(
                        'UPDATE client_nodes SET has_libvirt = $1, libvirt_uri = $2 WHERE id = $3',
                        [true, hvData.libvirt_uri, result.rows[0].id]
                    );
                    result.rows[0].has_libvirt = true;
                    result.rows[0].libvirt_uri = hvData.libvirt_uri;
                }
            } catch (err) {
                console.error('Failed to detect hypervisor:', err);
            }
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error('Register node error:', err);
        res.status(500).json({ error: err.message });
    }
});

// List user's client nodes
router.get('/nodes', async (req, res) => {
    try {
        const userId = req.currentUser.id;
        const result = await pool.query(
            'SELECT id, ip_address, ssh_user, hostname, nqn, status, last_seen, created_at FROM client_nodes WHERE user_id = $1',
            [userId]
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete client node
router.delete('/nodes/:id', async (req, res) => {
    try {
        const userId = req.currentUser.id;
        const { id } = req.params;

        const result = await pool.query(
            'DELETE FROM client_nodes WHERE id = $1 AND user_id = $2 RETURNING *',
            [id, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Node not found' });
        }

        res.json({ message: 'Node deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get VMs on a hypervisor node
router.get('/nodes/:id/vms', async (req, res) => {
    try {
        const userId = req.currentUser.id;
        const { id } = req.params;

        const nodeResult = await pool.query(
            'SELECT * FROM client_nodes WHERE id = $1 AND user_id = $2 AND node_type = $3',
            [id, userId, 'hypervisor']
        );

        if (nodeResult.rows.length === 0) {
            return res.status(404).json({ error: 'Hypervisor node not found' });
        }

        const scriptContent = await fs.readFile(path.join(SCRIPTS_DIR, 'hypervisor_detect.sh'), 'utf8');
        const { stdout } = await executeOnNode(id, scriptContent, []);
        const result = JSON.parse(stdout.trim());

        res.json({ vms: result.vms || [] });
    } catch (err) {
        console.error('Get VMs error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ============= BLOCK STORAGE (RBD/NVMe-oF) =============

// Get available pools for RBD
router.get('/rbd/pools', async (req, res) => {
    try {
        const clusterId = req.currentUser.assigned_cluster_id;
        const clusterResult = await pool.query('SELECT name FROM clusters WHERE id = $1', [clusterId]);
        if (clusterResult.rows.length === 0) {
            return res.status(404).json({ error: 'Cluster not found' });
        }
        const clusterName = clusterResult.rows[0].name;
        const { stdout } = await execPromise(`ceph-hub "${clusterName}" "ceph osd pool ls"`);
        const pools = stdout.trim().split('\n').filter(p => p.length > 0);
        res.json(pools);
    } catch (err) {
        console.error('Get pools error:', err);
        res.status(500).json({ error: err.message });
    }
});

// Create RBD image and export via NVMe-oF
router.post('/rbd/images', async (req, res) => {
    try {
        const { poolName, name, size, client_node_id, protocol } = req.body;
        const userId = req.currentUser.id;
        const clusterId = req.currentUser.assigned_cluster_id;

        if (!poolName || !name || !size || !client_node_id) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        if (protocol === 'native_rbd') {
            // Native RBD mode - create image with Ceph auth, no NVMe-oF
            const clusterResult = await pool.query('SELECT name, mon_ip FROM clusters WHERE id = $1', [clusterId]);
            const clusterName = clusterResult.rows[0]?.name;
            const monIp = clusterResult.rows[0]?.mon_ip || '10.51.240.160';

            const userName = `${userId}_${name}`;
            const scriptPath = path.join(SCRIPTS_DIR, 'cluster_create_native_rbd.sh');
            const args = [
                '--pool', poolName,
                '--image', name,
                '--size', size,
                '--user', userName,
                '--cluster', clusterName,
                '--mon', monIp
            ];

            const { stdout } = await executeOnCluster(clusterId, scriptPath, args);
            const result = JSON.parse(stdout.trim());

            if (result.status !== 'success') {
                return res.status(500).json({ error: result.message });
            }

            const dbResult = await pool.query(
                `INSERT INTO user_rbd_images (user_id, cluster_id, client_node_id, pool_name, image_name, size_gb, protocol, ceph_user, ceph_keyring, status)
                 VALUES ($1, $2, $3, $4, $5, $6, 'native_rbd', $7, $8, 'created')
                 RETURNING *`,
                [userId, clusterId, client_node_id, poolName, name, parseInt(size), result.ceph_user, result.keyring]
            );

            res.json({ ...dbResult.rows[0], key: result.key, mon_ip: monIp });

        } else {
            // NVMe/TCP mode - existing flow
            // Get client node NQN
            const nodeResult = await pool.query('SELECT nqn FROM client_nodes WHERE id = $1 AND user_id = $2', [client_node_id, userId]);
            if (nodeResult.rows.length === 0) {
                return res.status(404).json({ error: 'Client node not found' });
            }

            const clientNqn = nodeResult.rows[0].nqn;
            if (!clientNqn) {
                return res.status(400).json({ error: 'Client node does not have NQN. Please reconnect the node.' });
            }

            // Get cluster gateway IP
            const clusterResult = await pool.query('SELECT gateway_ip, gateway_port FROM clusters WHERE id = $1', [clusterId]);
            const gatewayIp = clusterResult.rows[0]?.gateway_ip || '10.51.240.160';
            const gatewayPort = clusterResult.rows[0]?.gateway_port || 4420;

            // Execute cluster script
            const scriptPath = path.join(SCRIPTS_DIR, 'cluster_create_disk.sh');
        const args = [
            '--pool', pool,
            '--image', name,
            '--size', size,
            '--client-nqn', clientNqn,
            '--gateway-ip', gatewayIp,
            '--gateway-port', gatewayPort
        ];

        const { stdout } = await executeOnCluster(clusterId, scriptPath, args);
        const result = JSON.parse(stdout.trim());

        if (result.status !== 'success') {
            return res.status(500).json({ error: result.message });
        }

        // Save to database
        const dbResult = await pool.query(
            `INSERT INTO user_rbd_images (user_id, cluster_id, client_node_id, pool_name, image_name, size_gb, subsystem_nqn, status)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 'exported')
             RETURNING *`,
            [userId, clusterId, client_node_id, pool, name, parseInt(size), result.subsystem_nqn]
        );

        res.json({ ...dbResult.rows[0], gateway_ip: gatewayIp, gateway_port: gatewayPort });
        }
    } catch (err) {
        console.error('Create RBD image error:', err);
        res.status(500).json({ error: err.message });
    }
});

// List user's RBD images
router.get('/rbd/images', async (req, res) => {
    try {
        const userId = req.currentUser.id;
        const result = await pool.query(
            `SELECT i.*, n.ip_address as client_ip, c.gateway_ip, c.gateway_port 
             FROM user_rbd_images i 
             LEFT JOIN client_nodes n ON i.client_node_id = n.id
             LEFT JOIN clusters c ON i.cluster_id = c.id
             WHERE i.user_id = $1
             ORDER BY i.created_at DESC`,
            [userId]
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Connect RBD image to client
router.post('/rbd/images/:id/connect', async (req, res) => {
    try {
        const userId = req.currentUser.id;
        const { id } = req.params;
        const { auto_persist } = req.body;

        const imageResult = await pool.query(
            'SELECT * FROM user_rbd_images WHERE id = $1 AND user_id = $2',
            [id, userId]
        );

        if (imageResult.rows.length === 0) {
            return res.status(404).json({ error: 'Image not found' });
        }

        const image = imageResult.rows[0];

        // Get cluster gateway info
        const clusterResult = await pool.query('SELECT gateway_ip, gateway_port FROM clusters WHERE id = $1', [image.cluster_id]);
        const gatewayIp = clusterResult.rows[0]?.gateway_ip || '10.51.240.160';
        const gatewayPort = clusterResult.rows[0]?.gateway_port || 4420;

        // Execute client script
        const scriptContent = await fs.readFile(path.join(SCRIPTS_DIR, 'client_connect_disk.sh'), 'utf8');
        const args = [
            '--connect',
            '--gateway-ip', gatewayIp,
            '--gateway-port', gatewayPort
        ];
        if (auto_persist) args.push('--auto-persist');

        const { stdout } = await executeOnNode(image.client_node_id, scriptContent, args);
        const result = JSON.parse(stdout.trim());

        if (result.status !== 'success') {
            return res.status(500).json({ error: result.message });
        }

        // Update database
        await pool.query(
            'UPDATE user_rbd_images SET status = $1, device_path = $2, updated_at = NOW() WHERE id = $3',
            ['connected', result.device, id]
        );

        res.json(result);
    } catch (err) {
        console.error('Connect RBD error:', err);
        res.status(500).json({ error: err.message });
    }
});

// Delete RBD image
router.delete('/rbd/images/:id', async (req, res) => {
    try {
        const userId = req.currentUser.id;
        const { id } = req.params;

        const result = await pool.query(
            'DELETE FROM user_rbd_images WHERE id = $1 AND user_id = $2 RETURNING *',
            [id, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Image not found' });
        }

        // TODO: Actually delete the RBD image from Ceph
        // rbd rm pool/image

        res.json({ message: 'Image deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Attach RBD image to VM on hypervisor
router.post('/rbd/images/:id/attach-vm', async (req, res) => {
    try {
        const userId = req.currentUser.id;
        const { id } = req.params;
        const { vm_name } = req.body;

        if (!vm_name) {
            return res.status(400).json({ error: 'Missing vm_name' });
        }

        const imageResult = await pool.query(
            `SELECT i.*, n.ip_address, c.mon_ip, c.name as cluster_name
             FROM user_rbd_images i
             JOIN client_nodes n ON i.client_node_id = n.id
             JOIN clusters c ON i.cluster_id = c.id
             WHERE i.id = $1 AND i.user_id = $2 AND i.protocol = 'native_rbd'`,
            [id, userId]
        );

        if (imageResult.rows.length === 0) {
            return res.status(404).json({ error: 'Native RBD image not found' });
        }

        const image = imageResult.rows[0];

        // Extract key from keyring
        const keyMatch = image.ceph_keyring.match(/key\s*=\s*([^\s]+)/);
        const cephKey = keyMatch ? keyMatch[1] : '';

        if (!cephKey) {
            return res.status(500).json({ error: 'Failed to extract Ceph key from keyring' });
        }

        const scriptContent = await fs.readFile(path.join(SCRIPTS_DIR, 'hypervisor_attach_rbd.sh'), 'utf8');
        const args = [
            '--vm', vm_name,
            '--pool', image.pool_name,
            '--image', image.image_name,
            '--user', image.ceph_user.replace('client.', ''),
            '--key', cephKey,
            '--mon', image.mon_ip || '10.51.240.160'
        ];

        const { stdout } = await executeOnNode(image.client_node_id, scriptContent, args);
        const result = JSON.parse(stdout.trim());

        if (result.status !== 'success') {
            return res.status(500).json({ error: result.message });
        }

        await pool.query(
            'UPDATE user_rbd_images SET status = $1, attached_vm = $2, updated_at = NOW() WHERE id = $3',
            ['attached', vm_name, id]
        );

        res.json(result);
    } catch (err) {
        console.error('Attach VM error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ============= OBJECT STORAGE (S3/RGW) =============

// Create S3/RGW user
router.post('/rgw/users', async (req, res) => {
    try {
        const { username } = req.body;
        const userId = req.currentUser.id;
        const clusterId = req.currentUser.assigned_cluster_id;

        if (!username) {
            return res.status(400).json({ error: 'Missing username' });
        }

        // Get cluster RGW endpoint
        const clusterResult = await pool.query('SELECT name, rgw_endpoint_url FROM clusters WHERE id = $1', [clusterId]);
        const clusterName = clusterResult.rows[0]?.name;
        const endpoint = clusterResult.rows[0]?.rgw_endpoint_url || 'http://10.51.240.160:8000';

        if (!clusterName) {
            return res.status(404).json({ error: 'Cluster not found' });
        }

        // Execute script
        const scriptPath = path.join(SCRIPTS_DIR, 'rgw_create_user.sh');
        const args = ['--user', `${userId}_${username}`, '--endpoint', endpoint, '--cluster', clusterName];

        const { stdout } = await executeOnCluster(clusterId, scriptPath, args);
        const result = JSON.parse(stdout.trim());

        if (result.status !== 'success') {
            return res.status(500).json({ error: result.message });
        }

        // Save to database
        const dbResult = await pool.query(
            `INSERT INTO user_rgw_users (user_id, cluster_id, rgw_uid, access_key, secret_key, endpoint_url)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [userId, clusterId, result.uid, result.access_key, result.secret_key, result.endpoint_url]
        );

        res.json(dbResult.rows[0]);
    } catch (err) {
        console.error('Create RGW user error:', err);
        res.status(500).json({ error: err.message });
    }
});

// List user's S3 users
router.get('/rgw/users', async (req, res) => {
    try {
        const userId = req.currentUser.id;
        const result = await pool.query(
            'SELECT * FROM user_rgw_users WHERE user_id = $1 ORDER BY created_at DESC',
            [userId]
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get S3 user credentials
router.get('/rgw/users/:id/credentials', async (req, res) => {
    try {
        const userId = req.currentUser.id;
        const { id } = req.params;

        const result = await pool.query(
            'SELECT rgw_uid, access_key, secret_key, endpoint_url FROM user_rgw_users WHERE id = $1 AND user_id = $2',
            [id, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Create S3 bucket (tracked in DB, actual creation done via client)
router.post('/rgw/buckets', async (req, res) => {
    try {
        const userId = req.currentUser.id;
        const { rgw_user_id, bucket_name } = req.body;

        const result = await pool.query(
            `INSERT INTO user_rgw_buckets (user_id, rgw_user_id, bucket_name)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [userId, rgw_user_id, bucket_name]
        );

        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// List user's buckets
router.get('/rgw/buckets', async (req, res) => {
    try {
        const userId = req.currentUser.id;
        const result = await pool.query(
            `SELECT b.*, u.rgw_uid, u.endpoint_url
             FROM user_rgw_buckets b
             JOIN user_rgw_users u ON b.rgw_user_id = u.id
             WHERE b.user_id = $1
             ORDER BY b.created_at DESC`,
            [userId]
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============= FILESYSTEM (CephFS) =============

// Create CephFS subvolume
router.post('/cephfs/subvolumes', async (req, res) => {
    try {
        const { name, fs_name } = req.body;
        const userId = req.currentUser.id;
        const clusterId = req.currentUser.assigned_cluster_id;

        if (!name) {
            return res.status(400).json({ error: 'Missing name' });
        }

        // Get cluster mon IP
        const clusterResult = await pool.query('SELECT mon_ip FROM clusters WHERE id = $1', [clusterId]);
        const monIp = clusterResult.rows[0]?.mon_ip || '10.51.240.160';

        const shareName = `${userId}_${name}`;

        // Execute script
        const scriptPath = path.join(SCRIPTS_DIR, 'cephfs_create_share.sh');
        const args = ['--share-name', shareName, '--mon-ip', monIp];
        if (fs_name) args.push('--fs-name', fs_name);

        const { stdout } = await executeOnCluster(clusterId, scriptPath, args);
        const result = JSON.parse(stdout.trim());

        if (result.status !== 'success') {
            return res.status(500).json({ error: result.message });
        }

        // Save to database
        const dbResult = await pool.query(
            `INSERT INTO user_cephfs_subvolumes (user_id, cluster_id, subvolume_name, fs_name, subvolume_path, client_id, secret_key)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *`,
            [userId, clusterId, result.share_name, result.fs_name, result.path, result.client_id, result.secret_key]
        );

        res.json({ ...dbResult.rows[0], mon_ip: monIp });
    } catch (err) {
        console.error('Create CephFS subvolume error:', err);
        res.status(500).json({ error: err.message });
    }
});

// List user's subvolumes
router.get('/cephfs/subvolumes', async (req, res) => {
    try {
        const userId = req.currentUser.id;
        const result = await pool.query(
            `SELECT s.*, c.mon_ip
             FROM user_cephfs_subvolumes s
             LEFT JOIN clusters c ON s.cluster_id = c.id
             WHERE s.user_id = $1
             ORDER BY s.created_at DESC`,
            [userId]
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Mount CephFS subvolume on client
router.post('/cephfs/subvolumes/:id/connect', async (req, res) => {
    try {
        const userId = req.currentUser.id;
        const { id } = req.params;
        const { client_node_id, auto_persist } = req.body;

        const subvolResult = await pool.query(
            'SELECT * FROM user_cephfs_subvolumes WHERE id = $1 AND user_id = $2',
            [id, userId]
        );

        if (subvolResult.rows.length === 0) {
            return res.status(404).json({ error: 'Subvolume not found' });
        }

        const subvol = subvolResult.rows[0];

        // Get cluster mon IP
        const clusterResult = await pool.query('SELECT mon_ip FROM clusters WHERE id = $1', [subvol.cluster_id]);
        const monIp = clusterResult.rows[0]?.mon_ip || '10.51.240.160';

        // Execute client script
        const scriptContent = await fs.readFile(path.join(SCRIPTS_DIR, 'cephfs_connect_share.sh'), 'utf8');
        const args = [
            '--share-name', subvol.subvolume_name,
            '--secret-key', subvol.secret_key,
            '--mon-ip', monIp,
            '--remote-path', subvol.subvolume_path
        ];
        if (auto_persist) args.push('--auto-persist');

        const { stdout } = await executeOnNode(client_node_id, scriptContent, args);
        const result = JSON.parse(stdout.trim());

        if (result.status !== 'success') {
            return res.status(500).json({ error: result.message });
        }

        // Update database
        await pool.query(
            'UPDATE user_cephfs_subvolumes SET status = $1, mount_point = $2, client_node_id = $3, updated_at = NOW() WHERE id = $4',
            ['mounted', result.mount_point, client_node_id, id]
        );

        res.json(result);
    } catch (err) {
        console.error('Mount CephFS error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
