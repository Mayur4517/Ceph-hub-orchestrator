-- Migration: Add Dual-Mode RBD Support
-- Adds support for both Native RBD (libvirt/virsh) and NVMe/TCP modes

-- Update client_nodes table for hypervisor support
ALTER TABLE client_nodes 
ADD COLUMN IF NOT EXISTS node_type VARCHAR(20) DEFAULT 'client',
ADD COLUMN IF NOT EXISTS has_libvirt BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS libvirt_uri VARCHAR(255);

COMMENT ON COLUMN client_nodes.node_type IS 'Type of node: client or hypervisor';
COMMENT ON COLUMN client_nodes.has_libvirt IS 'Whether node has libvirt/virsh installed';
COMMENT ON COLUMN client_nodes.libvirt_uri IS 'Libvirt connection URI (e.g., qemu:///system)';

-- Update user_rbd_images table for protocol support
ALTER TABLE user_rbd_images
ADD COLUMN IF NOT EXISTS protocol VARCHAR(20) DEFAULT 'nvme',
ADD COLUMN IF NOT EXISTS attached_vm VARCHAR(255),
ADD COLUMN IF NOT EXISTS ceph_keyring TEXT,
ADD COLUMN IF NOT EXISTS ceph_user VARCHAR(255);

COMMENT ON COLUMN user_rbd_images.protocol IS 'Connection protocol: native_rbd or nvme';
COMMENT ON COLUMN user_rbd_images.attached_vm IS 'VM name for native RBD attachments';
COMMENT ON COLUMN user_rbd_images.ceph_keyring IS 'Ceph authentication keyring for native RBD';
COMMENT ON COLUMN user_rbd_images.ceph_user IS 'Ceph username for native RBD access';

-- Create hypervisor_vms table to cache VM information
CREATE TABLE IF NOT EXISTS hypervisor_vms (
    id SERIAL PRIMARY KEY,
    node_id INTEGER NOT NULL REFERENCES client_nodes(id) ON DELETE CASCADE,
    vm_name VARCHAR(255) NOT NULL,
    vm_uuid VARCHAR(255),
    vm_state VARCHAR(50),
    vcpus INTEGER,
    memory_mb BIGINT,
    last_updated TIMESTAMP DEFAULT NOW(),
    UNIQUE(node_id, vm_name)
);

CREATE INDEX IF NOT EXISTS idx_hypervisor_vms_node ON hypervisor_vms(node_id);

COMMENT ON TABLE hypervisor_vms IS 'Cache of virtual machines running on hypervisor nodes';

-- Update existing rows to have default values
UPDATE client_nodes SET node_type = 'client' WHERE node_type IS NULL;
UPDATE user_rbd_images SET protocol = 'nvme' WHERE protocol IS NULL;

-- Verify migration
DO $$
BEGIN
    RAISE NOTICE 'Migration completed successfully';
    RAISE NOTICE 'Added node_type, has_libvirt, libvirt_uri to client_nodes';
    RAISE NOTICE 'Added protocol, attached_vm, ceph_keyring, ceph_user to user_rbd_images';
    RAISE NOTICE 'Created hypervisor_vms table';
END $$;
