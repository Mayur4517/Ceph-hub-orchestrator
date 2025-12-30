-- Block Storage Connection Feature - Database Schema Updates

-- 1. Add node_type column to client_nodes
ALTER TABLE client_nodes 
ADD COLUMN IF NOT EXISTS node_type VARCHAR(20) DEFAULT 'client' 
CHECK (node_type IN ('client', 'hypervisor'));

-- Create index for filtering
CREATE INDEX IF NOT EXISTS idx_client_nodes_type ON client_nodes(node_type);

-- 2. Add connection tracking columns to user_rbd_images
ALTER TABLE user_rbd_images
ADD COLUMN IF NOT EXISTS connected_node_id INTEGER REFERENCES client_nodes(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS connected_vm_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS device_path VARCHAR(255),
ADD COLUMN IF NOT EXISTS connection_type VARCHAR(20) CHECK (connection_type IN ('nvme-tcp', 'virsh', null)),
ADD COLUMN IF NOT EXISTS connected_at TIMESTAMP;

-- Create index for lookups
CREATE INDEX IF NOT EXISTS idx_rbd_images_connected_node ON user_rbd_images(connected_node_id);

-- 3. Update existing nodes to 'client' type by default
UPDATE client_nodes SET node_type = 'client' WHERE node_type IS NULL;

COMMIT;
