-- Database Schema for Ceph Hub

-- Tenants Table
CREATE TABLE IF NOT EXISTS tenants (
    id VARCHAR(255) PRIMARY KEY, -- Username or User ID
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    role VARCHAR(50) DEFAULT 'client', -- 'admin' or 'client'
    password_hash VARCHAR(255),
    assigned_cluster_id VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Clusters Table
CREATE TABLE IF NOT EXISTS clusters (
    id VARCHAR(255) PRIMARY KEY, -- Cluster Name
    name VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'Online',
    rgw_endpoint_url VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Optional: Indexes for performance if needed later
CREATE INDEX IF NOT EXISTS idx_tenants_role ON tenants(role);
CREATE INDEX IF NOT EXISTS idx_tenants_assigned_cluster ON tenants(assigned_cluster_id);

CREATE TABLE IF NOT EXISTS volumes (
    id BIGSERIAL PRIMARY KEY,
    tenant_id VARCHAR(255) NOT NULL REFERENCES tenants(id),
    cluster_id VARCHAR(255) NOT NULL REFERENCES clusters(id),
    name TEXT NOT NULL,
    size BIGINT NOT NULL CHECK (size > 0),
    status TEXT NOT NULL,
    device_path TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
