# Client Documentation

## Overview

The **Ceph Hub Client Console** is a tenant-specific interface that provides secure, isolated access to Ceph storage resources. Clients can provision and manage their storage without accessing the underlying Ceph Hub infrastructure.

---

## User Roles & Permissions

Ceph Hub operates with **two distinct user roles**: Super Users (Administrators) and Normal Users (Clients).

### Super User (Administrator)

**Purpose**: Manage the entire Ceph Hub platform and all clusters

**Key Responsibilities**:
- Create and manage Ceph clusters
- Create and manage client user accounts
- **Assign clusters to specific users**
- Configure cluster settings
- Monitor all clusters platform-wide
- Access all resources across all users

**Permissions**:

| Action | Super User | Normal User |
|:-------|:-----------|:------------|
| Create clusters | ✅ Yes | ❌ No |
| Delete clusters | ✅ Yes | ❌ No |
| Import clusters | ✅ Yes | ❌ No |
| Create client users | ✅ Yes | ❌ No |
| Assign clusters to users | ✅ Yes | ❌ No |
| View all clusters | ✅ Yes | ❌ No |
| View all users | ✅ Yes | ❌ No |
| Access any cluster terminal | ✅ Yes | ❌ No |
| Modify cluster configuration | ✅ Yes | ❌ No |
| View cluster credentials | ✅ Yes | ❌ No |

**Super User Workflow**:
```
1. Super User creates Ceph cluster (or imports existing)
2. Super User creates client user account
3. Super User assigns specific cluster to that client
4. Client can now access ONLY their assigned cluster
5. Super User can reassign clusters anytime
```

---

### Normal User (Client)

**Purpose**: Consume storage resources from assigned cluster

**Key Responsibilities**:
- View assigned cluster health and metrics
- Provision storage resources (RBD, S3, CephFS)
- Register their own compute nodes
- Manage their own storage allocations
- Connect storage to their nodes

**Permissions**:

| Action | Super User | Normal User |
|:-------|:-----------|:------------|
| View assigned cluster | ✅ Yes | ✅ Yes |
| Create RBD images | ✅ Yes (any cluster) | ✅ Yes (assigned cluster only) |
| Create S3 users | ✅ Yes (any cluster) | ✅ Yes (assigned cluster only) |
| Create CephFS subvolumes | ✅ Yes (any cluster) | ✅ Yes (assigned cluster only) |
| Register compute nodes | ✅ Yes | ✅ Yes |
| Delete own resources | ✅ Yes | ✅ Yes |
| View own resources | ✅ Yes | ✅ Yes |
| Access assigned cluster terminal | ✅ Yes | ✅ Yes |

**Normal User Restrictions**:
- Can access **ONLY assigned cluster**
- Cannot see other clients' resources
- Cannot modify cluster configuration
- Cannot create/delete clusters
- Cannot access Hub administration

---

### Cluster Assignment Model

**Single Cluster per User**:
- Each normal user is assigned **exactly one Ceph cluster**
- Assignment is done by Super User via Admin Dashboard
- Users cannot change their own cluster assignment
- Super Users can reassign users to different clusters

**Example Assignment Flow**:
```
Super User Dashboard:
├─ Users Tab
│  ├─ Create User: "client-team-a"
│  ├─ Assign Cluster: "prod-cluster-1"
│  └─ Save
│
└─ Result:
   └─ client-team-a can ONLY access prod-cluster-1
```

---

## Ceph Authentication Model

### Cephx vs Application-Level Isolation

Ceph Hub uses **application-level isolation** rather than per-user Cephx accounts:

#### Single Cephx User (Shared)

**How it works**:
- Ceph Hub maintains **one Cephx user** per cluster (e.g., `client.admin`)
- This credential is stored securely on the Hub server
- **All normal users share this same Cephx credential** at the Ceph level
- Isolation happens in the **application layer** (database + API)

**Why this approach**?
- ✅ Simpler management (no need to create/delete Cephx users per client)
- ✅ Faster storage provisioning
- ✅ Single authentication point to Ceph
- ✅ Database-enforced isolation is sufficient
- ✅ Normal users never see the actual Cephx credential

**Security**:
```
Normal User → Ceph Hub API (JWT auth) → Backend validates ownership
                                      → Backend uses shared Cephx credential
                                      → Ceph executes operation
                                      → Backend filters results by user_id
                                      → User sees only their resources
```

**What users see**:
- Normal users **never see** the Cephx credential
- Resources are tagged with `user_id` in the database
- API enforces: "Can only view/modify resources where user_id = my_id"

---

#### Multiple S3 Users (Per Client)

**Different from Cephx**: S3 uses **per-client RGW users**

**How it works**:
- Each normal user can create **multiple S3 users** in RGW
- Each S3 user has unique Access Key + Secret Key
- S3 users are **isolated at the Ceph level** (not just application level)
- Users can create/delete their own S3 users

**S3 User Creation Flow**:
```
1. Client clicks "Create S3 User" in Client Console
2. Backend calls: radosgw-admin user create --uid=client1-s3user1
3. Ceph RGW creates actual S3 user with access/secret keys
4. Keys returned to client and stored in database
5. Client uses these keys for S3 API calls
6. RGW enforces: S3 user can only access their own buckets
```

**Multi-tenancy in S3**:
- Client A creates S3 user: `client-a-user1`
- Client B creates S3 user: `client-b-user1`
- Both store in the **same cluster**
- RGW isolates them: client-a can't access client-b's buckets
- No application-level filtering needed (Ceph handles it)

**Comparison**:

| Resource Type | Authentication Method | Isolation Level |
|:--------------|:----------------------|:----------------|
| **RBD (Block)** | Single Cephx user | Application-level (database) |
| **CephFS (File)** | Single Cephx user | Application-level (database) |
| **S3 (Object)** | Multiple RGW users | Ceph-level + Application-level |

---

### Why Different Approaches?

**RBD/CephFS (Cephx)**:
- Requires root/admin-level access for image/subvolume creation
- Creating per-user Cephx accounts adds complexity
- Application filtering works well for block/file storage
- Operations are always proxied through Ceph Hub API

**S3 (RGW Users)**:
- S3 API is directly accessible by clients (not proxied)
- RGW has built-in multi-tenancy
- Each S3 user can only access their own buckets (inherent isolation)
- Standard S3 workflow expects per-user credentials

---

### Security Guarantees

**Application-Level Isolation (RBD/CephFS)**:

1. **Database Constraints**: All resources have `user_id` foreign key
2. **API Middleware**: Every request validates JWT → extracts user_id → filters queries
3. **SQL Filters**: `SELECT * FROM user_rbd_images WHERE user_id = $authenticated_user_id`
4. **No Direct Access**: Clients never interact with Ceph directly (must go through API)

**Ceph-Level Isolation (S3)**:

1. **RGW Enforcement**: S3 users can only access buckets they own
2. **ACL/Policies**: Ceph RGW respects S3 bucket policies
3. **Key Separation**: Each client has unique access/secret keys
4. **Direct API Access**: Clients can use S3 SDK directly (aws-cli, boto3, etc.)

---

## Permission Examples

### What Super User Can Do

```bash
# Create a cluster
ceph-hub create prod-cluster 10.0.0.10 10.0.0.11 10.0.0.12

# Create client user
curl -X POST /api/admin/users -d '{
  "username": "dev-team",
  "password": "secure123",
  "role": "client",
  "assigned_cluster_id": "prod-cluster"
}'

# Reassign user to different cluster
curl -X PUT /api/admin/users/dev-team -d '{
  "assigned_cluster_id": "dev-cluster"
}'

# View all users and their assignments
curl /api/admin/users

# Delete any user's resources
curl -X DELETE /api/admin/rbd/images/123
```

---

### What Normal User Can Do

```bash
# Login and get token
curl -X POST /api/auth/login -d '{
  "username": "dev-team",
  "password": "secure123"
}'
# Returns: {"token": "eyJhbGc..."}

# View my assigned cluster
curl /api/client/cluster -H "Authorization: Bearer <token>"
# Returns: {"cluster_id": "prod-cluster", "name": "Production"}

# Create RBD image (in MY assigned cluster only)
curl -X POST /api/client/rbd/images -H "Authorization: Bearer <token>" -d '{
  "name": "my-volume",
  "size_gb": 100
}'

# Try to access different cluster (DENIED)
curl /api/clusters/dev-cluster -H "Authorization: Bearer <token>"
# Returns: 403 Forbidden

# View only MY resources
curl /api/client/rbd/images -H "Authorization: Bearer <token>"
# Returns: [list of images where user_id = "dev-team"]
```

---


## Client Console Architecture

### Access Model

The Client Console operates under a **single-tenant model**:

- Each client is assigned **one specific Ceph cluster**
- Clients can ONLY see and manage resources they own
- Complete data isolation enforced at database level
- No visibility into other clients' resources

### Application Flow

```mermaid
graph TB
    ClientUser([Client User])
    Login[Login Page]
    Console[Client Console]
    
    ClientUser --> Login
    Login -->|JWT Token| Console
    
    subgraph CONSOLE[Client Console Features]
        Dashboard[Dashboard<br/>Cluster Health]
        Storage[Storage Provisioning<br/>RBD/S3/CephFS]
        Nodes[Compute Nodes<br/>Register Machines]
        Terminal[Web Terminal<br/>SSH Access]
    end
    
    Console --> Dashboard
    Console --> Storage
    Console --> Nodes
    Console --> Terminal
    
    style ClientUser fill:#0f62fe,stroke:#0043ce,color:#fff
    style CONSOLE fill:#4589ff,stroke:#0f62fe,color:#fff
```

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

### 3. Storage Tab

**Purpose**: Provision and manage storage resources

#### Storage Types Available

##### Block Storage (RBD)

**Two Modes Supported**:

1. **NVMe/TCP Mode** (for standard Linux clients)
   - Creates RBD image in Ceph
   - Exports via NVMe-oF gateway
   - Client connects using NVMe initiator
   - Appears as `/dev/nvmeXnY` on client

2. **Native RBD Mode** (for KVM/libvirt hypervisors)
   - Creates RBD image in Ceph
   - Generates Ceph authentication key
   - Attaches directly to VM via libvirt
   - No NVMe-oF layer required

**Provisioning Flow**:
```
1. Client clicks "Create Block Storage"
2. Fills form: Image Name, Size (GB), Protocol, Target Node
3. Submits request
4. Backend creates RBD image in Ceph pool
5. If NVMe: Creates NVMe-oF subsystem and exports
6. If Native: Generates ceph.keyring file
7. Resource appears in client's storage list
8. Client can now connect from their node
```

##### Object Storage (S3)

**Provisioning Flow**:
```
1. Client clicks "Create S3 User"
2. Enters S3 username
3. Backend creates RGW user in Ceph
4. Returns Access Key + Secret Key
5. Client can create buckets
6. Client uses S3 SDK/CLI with credentials
```

**Features**:
- Automatic access key generation
- Bucket management
- S3-compatible endpoint
- Standard S3 operations supported

##### File Storage (CephFS)

**Provisioning Flow**:
```
1. Client clicks "Create File Storage"
2. Specifies subvolume name and size
3. Backend creates CephFS subvolume
4. Generates Cephx authentication key
5. Returns mount command with credentials
6. Client mounts on their node
```

**Mount Example**:
```bash
mount -t ceph mon-ip:6789:/volumes/user/subvolume /mnt/cephfs \
  -o name=client.user1,secret=<key>
```

---

### 4. Compute Nodes Tab

**Purpose**: Register client's own machines for storage attachment

**Node Registration Process**:
```
1. Client clicks "Register Node"
2. Provides:
   - Node IP address
   - SSH username (default: root)
   - SSH password OR SSH key path
   - Node type: Client or Hypervisor
3. Backend verifies SSH connectivity
4. Node saved with user association
5. Node appears in "My Compute Nodes" list
```

**Node Types**:

| Type | Purpose | Required For |
|:-----|:--------|:-------------|
| **Client** | Standard Linux machine | NVMe/TCP block storage, CephFS mounts |
| **Hypervisor** | KVM/libvirt host | Native RBD for VMs |

**Node Information Displayed**:
- IP Address
- Hostname
- Node Type
- Status (active/offline)
- Last Seen timestamp
- For hypervisors: List of running VMs

---

### 5. Terminal Tab

**Purpose**: Direct SSH access to cluster nodes for advanced operations

**Features**:
- Web-based terminal emulator
- Connects to cluster monitor node
- Execute Ceph CLI commands
- Real-time command output
- Terminal resize support

**Common Commands**:
```bash
# Check cluster status
ceph -s

# List pools
ceph osd pool ls

# Check RBD images
rbd ls <pool-name>

# View OSD tree
ceph osd tree
```

---

## Client Storage Resources

### Resource Ownership Model

All storage resources have:
- **Owner**: The client user who created it
- **Cluster**: The assigned Ceph cluster
- **Isolation**: Other clients cannot see or access

### Database Tables (Client View)

#### Client Nodes

**Stores**: Registered compute machines

| Field | Description |
|:------|:------------|
| IP Address | Node network address |
| SSH Credentials | Encrypted authentication |
| Node Type | Client or Hypervisor |
| NQN | NVMe Host NQN (auto-detected) |
| Status | active, offline, error |

---

#### RBD Images (Block Storage)

**Stores**: Block device volumes

| Field | Description |
|:------|:------------|
| Image Name | User-defined name |
| Pool | Ceph pool  location |
| Size | Capacity in GB |
| Protocol | nvme or native_rbd |
| Device Path | /dev/nvmeXnY (if connected) |
| Status | created, exported, connected |

---

#### RGW Users (Object Storage)

**Stores**: S3 user accounts

| Field | Description |
|:------|:------------|
| RGW UID | S3 username |
| Access Key | S3 access key ID |
| Secret Key | S3 secret access key |
| Endpoint URL | S3 endpoint (e.g., http://cluster-ip:7480) |

---

#### RGW Buckets

**Stores**: S3 bucket names

| Field | Description |
|:------|:------------|
| Bucket Name | S3 bucket identifier |
| RGW User | Parent S3 user |
| Created At | Creation timestamp |

---

#### CephFS Subvolumes (File Storage)

**Stores**: Filesystem shares

| Field | Description |
|:------|:------------|
| Subvolume Name | User-defined name |
| Filesystem | CephFS name (usually 'cephfs') |
| Path | Actual path in Ceph |
| Client ID | Cephx user (client.user1) |
| Secret Key | Cephx authentication key |
| Mount Point | Local path on client node |
| Status | created, mounted, unmounted |

---

## Client Operations Guide

### Creating Block Storage (NVMe/TCP)

**Prerequisites**:
- Registered compute node
- Node has NVMe-TCP kernel module loaded

**Steps**:
1. Go to Storage → Block Storage tab
2. Click "Create RBD Image"
3. Fill form:
   ```
   Image Name: my-volume
   Size: 100 GB
   Protocol: NVMe/TCP
   Target Node: 10.0.0.50
   ```
4. Submit
5. Wait for "exported" status
6. Connect from client node:
   ```bash
   nvme connect -t tcp -a <gateway-ip> -s 4420 -n <subsystem-nqn>
   ```
7. Verify device: `lsblk`

---

### Creating Object Storage (S3)

**Steps**:
1. Go to Storage → Object Storage tab
2. Click "Create S3 User"
3. Enter username: `my-s3-user`
4. Submit
5. Copy Access Key and Secret Key (shown once!)
6. Create bucket (optional via UI)
7. Use from any S3 client:
   ```bash
   aws s3 --endpoint-url=http://<rgw-endpoint> \
     ls s3://my-bucket
   ```

---

### Creating File Storage (CephFS)

**Prerequisites**:
- Registered compute node
- CephFS enabled on cluster

**Steps**:
1. Go to Storage → File Storage tab
2. Click "Create Subvolume"
3. Fill form:
   ```
   Subvolume Name: my-share
   Size: 50 GB
   Target Node: 10.0.0.50
   ```
4. Submit
5. Copy mount command from details
6. SSH to client node
7. Run mount command:
   ```bash
   mount -t ceph <mon-ip>:<path> /mnt/cephfs \
     -o name=<client-id>,secret=<key>
   ```

---

### Registering Hypervisor Node

**Prerequisites**:
- Node has KVM/libvirt installed
- SSH access configured

**Steps**:
1. Go to Compute Nodes tab
2. Click "Register Node"
3. Fill form:
   ```
   IP Address: 192.168.1.100
   SSH User: root
   SSH Password: ******
   Node Type: Hypervisor
   ```
4. Submit
5. Backend detects libvirt: `virsh list --all`
6. VMs appear in node details
7. Can now attach Native RBD to VMs

---

### Attaching RBD to VM (Native Mode)

**Prerequisites**:
- Registered hypervisor node
- Running VM

**Steps**:
1. Go to Storage → Block Storage tab
2. Click "Create RBD Image"
3. Fill form:
   ```
   Image Name: vm-disk-2
   Size: 50 GB
   Protocol: Native RBD
   Target Node: 192.168.1.100
   Attach to VM: my-vm-01
   ```
4. Submit
5. Backend:
   - Creates RBD image
   - Generates ceph.keyring
   - Creates libvirt XML disk definition
   - Attaches to VM via `virsh attach-disk`
6. Disk appears in VM as `/dev/vdbX`

---

## Security & Isolation

### Authentication

- **Method**: JWT tokens (30-day expiry)
- **Password**: Bcrypt hashed (10 rounds)
- **Token Storage**: Browser localStorage
- **API Calls**: Authorization header required

### Data Isolation

**Enforced at multiple layers**:

1. **Database Level**:
   - All resources have `user_id` foreign key
   - SQL queries filter by authenticated user
   - Foreign key constraints prevent orphans

2. **API Level**:
   - Middleware validates JWT on every request
   - Extracts `userId` from token
   - Filters database queries automatically

3. **UI Level**:
   - Client console shows only assigned cluster
   - No navigation to other clusters
   - Resource lists filtered by ownership

### SSH Security

- **Client Node SSH**: Encrypted passwords, never logged
- **Terminal Access**: Proxied through backend, not direct
- **Key Storage**: Server-side only, never exposed to client

---

## Client Permissions

### What Clients CAN Do

✅ View assigned cluster health  
✅ Create storage resources (RBD, S3, CephFS)  
✅ Register their own compute nodes  
✅ Connect storage to their nodes  
✅ Delete their own resources  
✅ Access cluster via web terminal  
✅ View Grafana metrics for assigned cluster  

### What Clients CANNOT Do

❌ View other clusters  
❌ Create/delete clusters  
❌ View other clients' resources  
❌ Modify cluster configuration  
❌ Access Hub administration  
❌ View system users  
❌ Change cluster assignment  

---

## Troubleshooting

### "Cannot connect to storage"

**Common causes**:
1. Node not registered → Register in Compute Nodes tab
2. SSH connectivity issue → Verify node accessible
3. Wrong NQN → Check `cat /etc/nvme/hostnqn`
4. Firewall blocking → Open port 4420 (NVMe) or 6789 (CephFS)

**Fix**:
```bash
# NVMe: Regenerate host NQN
nvme gen-hostnqn > /etc/nvme/hostnqn

# CephFS: Check monitor IP
ping <mon-ip>
```

---

### "S3 Access Denied"

**Common causes**:
1. Wrong credentials → Re-copy from UI
2. Bucket doesn't exist → Create via UI first
3. Endpoint URL incorrect → Use exact URL from resource details

**Fix**:
```bash
# Test S3 access
aws s3 --endpoint-url=<endpoint> \
  --no-verify-ssl \
  ls
```

---

### "Subvolume mount fails"

**Common causes**:
1. Wrong secret key → Re-copy from UI
2. Monitor IP unreachable → Check network
3. CephFS not enabled → Contact admin

**Fix**:
```bash
# Test monitor connectivity
telnet <mon-ip> 6789

# Check kernel module
modprobe ceph
```

---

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

## API Integration (Advanced)

Clients can also use the REST API directly:

### Authentication
```bash
curl -X POST http://hub-url/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"client1","password":"pass"}'

# Returns: {"token": "eyJhbGc..."}
```

### List My RBD Images
```bash
curl http://hub-url/api/client/rbd/images \
  -H "Authorization: Bearer <token>"
```

### Create RBD Image
```bash
curl -X POST http://hub-url/api/client/rbd/images \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "api-volume",
    "size_gb": 50,
    "protocol": "nvme",
    "node_id": 123
  }'
```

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
