# Client Documentation

# Client Documentation

## Overview

The **Ceph Hub Client Console** is a secured interface for users to consume storage.
**Access URL**: `http://<server-ip>:4000/client`

---

## User Roles

Ceph Hub implements a strict two-role system:

### 1. Super User (Client Manager)
**Distinction**: This is **NOT** the System Administrator who creates clusters.
- **Role**: A manager who oversees client assignments.
- **Capabilities**:
    - **Monitor**: Can view the status and health of all connected Ceph clusters.
    - **Assign**: Can assign **ONE** specific cluster to a Normal User.
- **Restrictions**:
    - ❌ Cannot create new Ceph Clusters.
    - ❌ Cannot import new Clusters.
    - ❌ Cannot modify low-level Ceph configurations.

### 2. Normal User (Storage Consumer)
These are standard users created by the Super User.
- **Role**: A project or team that needs storage.
- **Capabilities**:
    - **Provision**: Create RBD Images, S3 Buckets, and CephFS Subvolumes.
    - **Connect**: Attach these resources to their registered compute nodes.
- **Isolation**:
    - Can **ONLY** access the cluster assigning to them.
    - Can **ONLY** see resources they created.
- **Restricted**: Cannot see any other user's resources.

---

## Isolation & Security

### Application-Level Isolation
Security is enforced by the application logic:
- When you login, the system identifies your `User ID`.
- Every resource you create is tagged with your ID.
- You cannot see or touch other users' resources.
- **Result**: Complete privacy (like a multi-tenant cloud).

### Key Sharing & Connectivity
The client machine (VM) does **not** need to know about Ceph keys. 
- **Hypervisor Role**: The Hypervisor node holds the secure Keyring.
- **VM Role**: The VM just receives a virtual disk (`/dev/vdX`).
- **Benefit**: Your VM remains clean and standard; the Hypervisor handles the complex authentication.

---

## Client Operations

### 1. Registering Nodes
Before using storage, you must register your compute nodes:
- **Client Node**: Standard Linux machine (for NVMe/CephFS).
- **Hypervisor Node**: Machine running KVM/Libvirt (for Native RBD connection).

**Endpoints**:
- **Login**: `POST /api/auth/login`
- **Dashboard**: `GET /api/client/dashboard`


---


    
    Console --> Dashboard
    Console --> Storage
    Console --> Nodes
    Console --> Terminal
    
    style ClientUser fill:#0f62fe,stroke:#0043ce,color:#fff
    style CONSOLE fill:#4589ff,stroke:#0f62fe,color:#fff
```

---

## Backend Script Mechanics

The Ceph Hub Client uses specialized scripts executed securely on Hypervisors to perform complex tasks. These scripts ensure safety, idempotency (can run multiple times without error), and robust error handling.

### 1. VM Attachment Script
**Purpose**: Connects a Ceph block device to a running (or stopped) VM.

**How it Works**:
1. **Verification**: Checks if the target VM exists and is accessible.
2. **Conflict Prevention**: Scans the VM's configuration to find a free "virtual slot" (e.g., `vdc`), effectively avoiding collisions with existing disks.
3. **Secure Connection**: Generates a secure, temporary secret key for the connection.
4. **Dual Attachment**: Commands the Hypervisor to "hotplug" the disk if the VM is running (Live) AND updates the permanent configuration file (Config).

### 2. Disk Discovery Script
**Purpose**: Reports all disks currently attached to a VM for the dashboard.

**How it Works**:
1. **Active Scan**: Queries the Hypervisor for a list of currently "Live" disks (visible to the OS).
2. **Config Scan**: Queries for "Pending" disks (attached to configuration but potentially waiting for a reboot).
3. **Data Fusion**: Merges these lists to provide a complete, accurate picture of storage resources, ensuring no disk is "invisible" to the user.

### 3. S3 User Creation Script
**Purpose**: Provisions isolated Object Storage credentials.

**How it Works**:
1. **Isolation**: Creates a dedicated User ID within the Ceph Object Gateway (RGW).
2. **Key Generation**: Generates unique Access and Secret keys.
3. **Quota Management**: Applies default user quotas to prevent resource exhaustion.

---

## Client Workflow

### 1. Initial Login

```
Step 1: Navigate to Ceph Hub URL
Step 2: Enter client credentials (username/password)
Step 3: System authenticates and issues JWT token
Step 4: Redirect to Client Console (assigned cluster view)
```

**What clients see**: Only their assigned cluster's dashboard.

---

### 2. Dashboard Tab

**Purpose**: View cluster health and real-time metrics

**Features**:
- Cluster health status (HEALTH_OK, HEALTH_WARN, HEALTH_ERR)
- Total capacity and usage
- Current IOPS and throughput
- OSD status overview
- Pool statistics
- Embedded Grafana panels

**Metrics Displayed**:
- Capacity: Total, Used, Available (GB/TB)
- Performance: Read/Write IOPS, Throughput (MB/s)
- Health: PG status, OSD up/down count
- Latency: Operation latency graphs

**Data Updates**: Every 30 seconds (from Redis cache)

---

### 2. Provisioning Storage

The Client Console allows you to create three types of storage:

#### Block Storage (RBD)
This is like a virtual hard drive. There are two ways to use it:

**Type 1: Native RBD (For Hypervisors)**
*   **Best For**: Virtual Machines running on KVM/Libvirt.
*   **How it works**:
    1. You create an image in the portal.
    2. The system generates a secure "Key" for that specific image.
    3. You click "Attach" on a VM.
    4. The system securely sends the Key to the Hypervisor.
    5. The Hypervisor connects the disk to the VM.
    6. **Result**: The VM sees a new disk (`/dev/vdb`), but the VM itself *never* sees the Ceph keys.

**Type 2: NVMe/TCP (For Bare Metal)**
*   **Best For**: Standard Linux Servers (non-VMs).
*   **How it works**:
    1. You create an image in the portal.
    2. The system exports this image over the network using the NVMe protocol.
    3. You run a connect command on your Linux server.
    4. **Result**: The server sees a high-performance NVMe drive.

#### Object Storage (S3)
This is for storing files (photos, backups, logs) using the standard S3 protocol.
*   **User Concept**: You create an "S3 User" (like an account).
*   **Bucket Concept**: You create "Buckets" (folders) to hold files.
*   **Working Principle**: Your S3 User has specific credentials (Access/Secret Keys). You can *only* access buckets created by your user. The system strictly isolates your data from everyone else.

#### File Storage (CephFS)
This is a shared network folder.
*   **Subvolume**: You create a "Subvolume" (a private folder).
*   **Usage**: You can mount this folder on multiple machines at once to share files between them.

---

## Automation Logic (How it Works)

The Ceph Hub Client uses smart automation to make complex tasks safe and easy. Here is what happens behind the scenes:

### 1. Attaching Disks to VMs
When you attach a disk, the system runs a smart check:
*   **Safety**: It ensures the VM exists and is reachable.
*   **Slot Finding**: It scans the VM's configuration to find the next free slot (e.g., if `vdb` is taken, it picks `vdc`), preventing conflicts.
*   **Dual Attachment**: It attaches the disk to the *Running* VM (so you can use it now) AND updates the *Configuration* (so it stays attached after reboot).

### 2. Disk Discovery
To show you the correct list of disks, the system:
*   Scans for **Active Disks** (what the OS sees now).
*   Scans for **Pending Disks** (what is waiting for a reboot).
*   Merges them into one list so you never "lose" a disk in the dashboard.

### 3. S3 User Isolation
When you create an S3 User:
*   The system tells the Ceph cluster to create a restricted account.
*   This account is locked to your tenant ID.
*   Quotas are applied automatically to ensure fair usage.

---

## Troubleshooting

### "Cannot connect to storage"
*   **Check Registration**: Ensure your node is registered in the "Compute Nodes" tab.
*   **Check Network**: Ensure your node can ping the Ceph cluster.
*   **Check Firewall**: Ensure port 4420 (NVMe) or 6789 (CephFS) is open.

### "S3 Access Denied"
*   **Credentials**: Ensure you are using the correct Access Key and Secret Key.
*   **Bucket Ownership**: Confirm you are trying to access a bucket *you* created. User A cannot access User B's buckets.

### "No Disks Visible"
*   **Refresh**: Click the refresh button on the VM Details page.
*   **Status**: If a disk appears but is not usable, try rebooting the VM to finalize the connection.




## Best Practices

### Storage Management

1. **Use descriptive names**: `prod-db-vol-01` not `volume1`
2. **Size appropriately**: Start small, expand later
3. **Delete unused resources**: Free up cluster capacity
4. **Monitor usage**: Check dashboard regularly

### Node Management

1. **Keep nodes online**: Offline nodes can't mount storage
2. **Update SSH credentials**: If changed on node, update in Hub
3. **Use static IPs**: DHCP changes break connectivity

### Security

1. **Never share credentials**: Each client has unique access
2. **Rotate S3 keys**: Periodically regenerate
3. **Use SSH keys**: More secure than passwords
4. **Log out when done**: Prevents unauthorized access

---



## Getting Help

**For Client users**:
- Contact your Ceph Hub administrator
- Check cluster health in Dashboard tab
- Use web terminal for diagnostics

**For Administrators**:
- See [Admin Documentation](admin.md)
- Check backend logs: `journalctl -u ceph-hub -f`
- Verify cluster connectivity: `ceph-hub list`
