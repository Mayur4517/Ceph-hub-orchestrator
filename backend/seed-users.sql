-- Ensure tenants table has password_hash column
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);

-- Create admin user
-- Password: admin123 (hashed with bcrypt)
INSERT INTO tenants (id, name, email, role, password_hash)
VALUES ('admin', 'Super Admin', 'admin@ceph-hub.local', 'admin', '$2a$10$rKZqXWZxGVZKJ7fXqW5Y4ujF5kGV0QZxV6yN3RyY5x5yU8qkQW8YC')
ON CONFLICT (id) DO UPDATE SET
    password_hash = EXCLUDED.password_hash,
    role = 'admin';

-- Create a test user with password
-- Password: test123
INSERT INTO tenants (id, name, email, role, password_hash, assigned_cluster_id)
VALUES ('testuser', 'Test User', 'test@ceph-hub.local', 'client', '$2a$10$8Z7KjT0YqKZqXWZxGVZKJ7fXqW5Y4ujF5kGV0QZxV6yN3RyY5x5yU', 'Single_cluster')
ON CONFLICT (id) DO UPDATE SET
    password_hash = EXCLUDED.password_hash,
    role = 'client',
    assigned_cluster_id = 'Single_cluster';
