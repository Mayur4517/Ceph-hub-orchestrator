-- Migration: Client Storage Tables
-- Purpose: Add tables for user-specific storage resource tracking and isolation

-- 1. Client Nodes Table (stores registered client machines)
CREATE TABLE IF NOT EXISTS client_nodes (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    cluster_id VARCHAR(255) NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
    ip_address VARCHAR(255) NOT NULL,
    ssh_user VARCHAR(255) NOT NULL DEFAULT 'root',
    ssh_password TEXT, -- Encrypted, nullable if using key
    ssh_key_path TEXT, -- Path to SSH key, nullable if using password
    hostname VARCHAR(255),
    nqn TEXT, -- NVMe-oF Host NQN, populated after first connection
    status VARCHAR(50) DEFAULT 'active', -- active, offline, error
    last_seen TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, ip_address)
);

-- 2. User RBD Images Table (block storage via NVMe-oF)
CREATE TABLE IF NOT EXISTS user_rbd_images (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    cluster_id VARCHAR(255) NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
    client_node_id INTEGER REFERENCES client_nodes(id) ON DELETE SET NULL,
    pool_name VARCHAR(255) NOT NULL,
    image_name VARCHAR(255) NOT NULL,
    size_gb INTEGER NOT NULL,
    subsystem_nqn TEXT, -- Created subsystem NQN for this image
    device_path VARCHAR(255), -- /dev/nvmeXnY on client after connection
    status VARCHAR(50) DEFAULT 'created', -- created, exported, connected, disconnected
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(cluster_id, pool_name, image_name)
);

-- 3. User RGW Users Table (S3 users)
CREATE TABLE IF NOT EXISTS user_rgw_users (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    cluster_id VARCHAR(255) NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
    rgw_uid VARCHAR(255) NOT NULL, -- S3 username
    access_key VARCHAR(255) NOT NULL,
    secret_key VARCHAR(255) NOT NULL,
    endpoint_url VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(cluster_id, rgw_uid)
);

-- 4. User RGW Buckets Table (S3 buckets tracking)
CREATE TABLE IF NOT EXISTS user_rgw_buckets (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    rgw_user_id INTEGER NOT NULL REFERENCES user_rgw_users(id) ON DELETE CASCADE,
    bucket_name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(rgw_user_id, bucket_name)
);

-- 5. User CephFS Subvolumes Table (filesystem shares)
CREATE TABLE IF NOT EXISTS user_cephfs_subvolumes (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    cluster_id VARCHAR(255) NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
    client_node_id INTEGER REFERENCES client_nodes(id) ON DELETE SET NULL,
    subvolume_name VARCHAR(255) NOT NULL,
    fs_name VARCHAR(255) NOT NULL DEFAULT 'cephfs',
    subvolume_path TEXT, -- The actual path from Ceph
    client_id VARCHAR(255), -- The Cephx client.* user created
    secret_key TEXT,
    mount_point VARCHAR(255), -- Where mounted on client
    status VARCHAR(50) DEFAULT 'created', -- created, mounted, unmounted
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(cluster_id, fs_name, subvolume_name)
);

-- 6. Extend clusters table with gateway information
ALTER TABLE clusters ADD COLUMN IF NOT EXISTS gateway_ip VARCHAR(255);
ALTER TABLE clusters ADD COLUMN IF NOT EXISTS gateway_port INTEGER DEFAULT 4420;
ALTER TABLE clusters ADD COLUMN IF NOT EXISTS mon_ip VARCHAR(255); -- For CephFS mounting

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_client_nodes_user ON client_nodes(user_id);
CREATE INDEX IF NOT EXISTS idx_rbd_images_user ON user_rbd_images(user_id);
CREATE INDEX IF NOT EXISTS idx_rbd_images_cluster ON user_rbd_images(cluster_id);
CREATE INDEX IF NOT EXISTS idx_rgw_users_user ON user_rgw_users(user_id);
CREATE INDEX IF NOT EXISTS idx_rgw_buckets_user ON user_rgw_buckets(user_id);
CREATE INDEX IF NOT EXISTS idx_cephfs_subvolumes_user ON user_cephfs_subvolumes(user_id);

-- Comments
COMMENT ON TABLE client_nodes IS 'Registered client machines for storage provisioning';
COMMENT ON TABLE user_rbd_images IS 'User-owned RBD block storage images';
COMMENT ON TABLE user_rgw_users IS 'User-owned S3/RGW users for object storage';
COMMENT ON TABLE user_rgw_buckets IS 'S3 buckets owned by users';
COMMENT ON TABLE user_cephfs_subvolumes IS 'User-owned CephFS subvolumes for file storage';
