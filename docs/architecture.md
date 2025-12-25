# System Architecture


## System Architecture Overview

Ceph Hub is a centralized management platform that orchestrates multiple Ceph clusters from a single control plane.

### High-Level Architecture Flow

```mermaid
graph LR
    User([User]) --> Browser[Web Browser]
    Browser --> Frontend[React Frontend<br/>Admin + Client UIs<br/>Port 4000]
    Frontend --> Backend[Node.js Backend<br/>REST API]
    Backend --> DB[(PostgreSQL<br/>Database)]
    Backend --> Cache[(Redis<br/>Cache)]
    Backend --> Scripts[Automation<br/>Scripts]
    Scripts --> Clusters[Managed<br/>Ceph Clusters]
    
    style User fill:#0f62fe,stroke:#0043ce,color:#fff
    style Browser fill:#4589ff,stroke:#0f62fe,color:#fff
    style Frontend fill:#78a9ff,stroke:#4589ff,color:#fff
    style Backend fill:#42be65,stroke:#24a148,color:#fff
    style DB fill:#525252,stroke:#393939,color:#fff
    style Cache fill:#6f6f6f,stroke:#525252,color:#fff
    style Scripts fill:#3ddbd9,stroke:#08bdba,color:#000
    style Clusters fill:#33b1ff,stroke:#1192e8,color:#000
```

### Component Details

**1. User Layer**
- Web browsers access the application
- Supports admin and client roles

**2. Frontend Applications**
- **Admin Dashboard**: Full cluster management
- **Client Console**: Limited access for tenants
- Built with React, served on port 4000

**3. Backend API (Node.js)**
- REST API endpoints
- WebSocket support (Socket.io)
- Handles authentication
- Orchestrates all operations

**4. Data Storage**
- **PostgreSQL**: Users, clusters, credentials
- **Redis**: Fast caching for cluster status
- **File System**: Inventory files, SSH keys

**5. Automation Scripts**
- 26 bash scripts for cluster operations
- Execute commands via SSH
- Handle cluster lifecycle

**6. Managed Ceph Clusters**
- Multiple independent clusters
- Monitored and controlled centrally

---

### Data Flow: Creating a Cluster

```mermaid
graph LR
    A[User clicks<br/>Create Cluster] --> B[Frontend sends<br/>REST API call]
    B --> C[Backend receives<br/>request]
    C --> D[Calls<br/>create-cluster.sh]
    D --> E[SSH to nodes<br/>Install Ceph]
    E --> F[Bootstrap<br/>cluster]
    F --> G[Save to<br/>inventory]
    G --> H[Return<br/>success]
    
    style A fill:#0f62fe,stroke:#0043ce,color:#fff
    style B fill:#4589ff,stroke:#0f62fe,color:#fff
    style C fill:#42be65,stroke:#24a148,color:#fff
    style D fill:#3ddbd9,stroke:#08bdba,color:#000
    style E fill:#6f6f6f,stroke:#525252,color:#fff
    style F fill:#33b1ff,stroke:#1192e8,color:#000
    style G fill:#42be65,stroke:#24a148,color:#fff
    style H fill:#78a9ff,stroke:#4589ff,color:#fff
```

---

### Monitoring Architecture Flow

```mermaid
graph LR
    A[Ceph Cluster<br/>Manager] --> B[Prometheus Exporter<br/>Port 9283]
    B --> C[Hub Prometheus<br/>Port 9095<br/>Scrapes every 15s]
    C --> D[Grafana<br/>Port 3000<br/>Creates graphs]
    D --> E[Embedded in<br/>Dashboard<br/>User sees metrics]
    
    style A fill:#33b1ff,stroke:#1192e8,color:#000
    style B fill:#6f6f6f,stroke:#525252,color:#fff
    style C fill:#3ddbd9,stroke:#08bdba,color:#000
    style D fill:#78a9ff,stroke:#4589ff,color:#fff
    style E fill:#0f62fe,stroke:#0043ce,color:#fff
```

**How it works**:
1. Each cluster's Manager exposes metrics
2. Hub's Prometheus scrapes all clusters
3. Grafana queries Prometheus data
4. Graphs embedded in web dashboard
5. Auto-refreshes every 30 seconds

---

### Complete System Layout

```mermaid
graph TB
    subgraph USER[User Access]
        U1[Admin Users]
        U2[Client Users]
    end
    
    subgraph FRONTEND[Ceph Hub Frontend]
        F1[Admin Dashboard]
        F2[Client Console]
    end
    
    subgraph BACKEND[Ceph Hub Backend]
        B1[Node.js API]
        B2[PostgreSQL]
        B3[Redis Cache]
        B4[Bash Scripts]
    end
    
    subgraph MONITOR[Monitoring Stack]
        M1[Prometheus]
        M2[Grafana]
    end
    
    subgraph CLUSTERS[Managed Clusters]
        C1[Cluster A<br/>Production]
        C2[Cluster B<br/>Development]
        C3[Cluster C<br/>Testing]
    end
    
    U1 --> F1
    U2 --> F2
    F1 --> B1
    F2 --> B1
    B1 --> B2
    B1 --> B3
    B1 --> B4
    B4 --> C1
    B4 --> C2
    B4 --> C3
    M1 --> M2
    C1 --> M1
    C2 --> M1
    C3 --> M1
    M2 --> F1
    M2 --> F2
    
    style USER fill:#0f62fe,stroke:#0043ce,color:#fff
    style FRONTEND fill:#4589ff,stroke:#0f62fe,color:#fff
    style BACKEND fill:#42be65,stroke:#24a148,color:#fff
    style MONITOR fill:#6f6f6f,stroke:#525252,color:#fff
    style CLUSTERS fill:#33b1ff,stroke:#1192e8,color:#000
```


## Core Components

### 1. The Frontend (Client-Side)
*   **Tech Stack**: React 18, Vite, Material-UI (MUI).
*   **Role**: Provides the visual interface for users. It communicates solely with the Backend API.
*   **Key Features**:
    *   **SPA Architecture**: Single Page Application for smooth transitions.
    *   **Terminal Emulator**: `xterm.js` integration for the web terminal.
    *   **Real-time Updates**: Uses WebSockets (via Socket.io) for live status updates.

### 2. The Backend (Server-Side)
*   **Tech Stack**: Node.js, Express.js.
*   **Role**: The central brain of the operation. It exposes a REST API to the frontend and acts as an orchestrator for system operations.
*   **Responsibilities**:
    *   **API Gateway**: Proxies requests to specific Ceph clusters (e.g., for metrics).
    *   **Script Orchestrator**: Executes local Bash scripts to perform heavy lifting (deployment, disk cleaning).
    *   **SSH Manager**: Establishes secure connections to remote nodes.

### 3. The Script Layer
*   **Tech Stack**: Bash.
*   **Role**: Performs atomic infrastructure tasks and standardizes complex operations.
*   **Location**: `/usr/local/bin/` (orchestrated by the backend).
*   **Why Scripts?**: They provide a reliable, testable interface for system-level operations that can be run independently of the web UI for debugging or automation.

## Data Persistence

Ceph Hub uses a hybrid persistence model:

1.  **File-Based Inventory**:
    *   `/root/.ceph-hub-inventory`: Stores the mapping of cluster names to IP addresses.
    *   `/root/.ceph-hub-credentials`: Stores encrypted/hashed credentials for cluster access.
    
2.  **PostgreSQL Database** (Partial):
    *   Used for tenant management, user roles, and caching some high-level metadata.
    *   Synchronizes with the file-based inventory at startup.

## Security Model

*   **Zero-Trust to Clusters**: The Hub node uses a generated SSH keypair to authenticate with cluster nodes. It does not store root passwords after initial setup.
*   **Token-Based API**: The frontend authenticates with the backend using JWT (JSON Web Tokens).
*   **Encrypted Transport**: All inter-node communication happens over SSH or HTTPS (where configured).

---

## API Architecture & Data Flow

### API Path Analysis

Ceph Hub utilizes a dual-layer API approach: logic-heavy operations are handled by the **Backend API**, while direct cluster monitoring data is fetched from the **Ceph Dashboard REST API**.

#### 1. Ceph Hub Backend API Paths
These endpoints are exposed by the Node.js backend (`:4000`) for the Frontend:

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/overview-all` | **Direct Fetch**: Aggregates data from all clusters by querying them in real-time. Slow but always fresh. |
| `GET` | `/api/cache/overview-all` | **Cached Fetch**: Returns the last known state from Redis. Fast (<10ms). |
| `GET` | `/api/clusters/:name/overview` | Fetches full overview for a single cluster. |
| `POST` | `/api/clusters` | Trigger cluster creation workflow. |
| `POST` | `/api/clusters/:name/hosts` | Add a new host to a cluster via SSH and orchestration. |
| `POST` | `/api/clusters/fix-auth` | Rotates/Fixes dashboard credentials. |

#### 2. Ceph Dashboard REST API Paths
The Main Backend (specifically the `CephClient` module) consumes these endpoints from each managed cluster's Manager node (`:8443`):

| Endpoint | Purpose |
| :--- | :--- |
| `/api/auth` | Authentication (Login) to get JWT token. |
| `/api/summary` | High-level status (HEALTH_OK, active OSDs). |
| `/api/pool` | Usage statistics and configuration of pools. |
| `/api/osd` | OSD tree, status, and up/down states. |
| `/api/host` | Inventory of nodes in the cluster. |
| `/api/service` | Status of system services (MGR, MON, RGW). |
| `/api/health/full` | Detailed health checks and alerts. |

---

## Data Collection & Caching Strategy

To ensure the dashboard remains responsive even when managing dozens of clusters, Ceph Hub employs an asynchronous caching layer grounded in systemd timers and Redis.

### The Caching Flow (overview-all)
The `overview-all` mechanism is a pipeline that collects data from the Ceph REST API, caches it, and serves it to the frontend.

1.  **Trigger**: A systemd timer (`ceph-hub-cache.timer`) fires specific logic every **30 seconds**.
    *   *Path*: `/etc/systemd/system/ceph-hub-cache.timer`
    *   *Status*: **Running** (Ceph Hub Data Collector)
2.  **Collector**: The `ceph-hub-cache.service` executes the `update-ceph-hub-cache.sh` script.
3.  **Fetch**: This script acts as a client to the Backend API. It calls `GET http://localhost:4000/api/overview-all`.
    *   *Why?* This leverages the robust, parallel fetching logic in the Node.js `CephClient` instead of fragile Bash loops.
4.  **Aggregation**: The Backend queries all clusters in the inventory in parallel via their respective Ceph REST APIs.
5.  **Cache Update**: The script receives the full JSON payload and uses `redis-cli` (via Podman) to write it to the **Redis** key `ceph-hub:cache:all-clusters`.
6.  **Consumption**: The Frontend can fetch from `/api/cache/overview-all` to retrieve this cached data instantly, avoiding the latency of querying every cluster on every page load.

---

## Script Architecture & Workflow

While the Node.js backend handles the API surface, the heavy lifting of infrastructure bootstrapping and management is standardized into specialized Bash scripts.

### Script Trigger Hierarchy


### Script Function Definitions

| Script Name | Functioning & Responsibility |
| :--- | :--- |
| **`update-ceph-hub-cache.sh`** | **The Collector**. It connects to the backend to generate a fresh snapshot of the entire infrastructure and persists it to Redis. This decouples the "heavy" reading from the "fast" user-facing reading. |
| **`create-ceph-cluster.sh`** | **The Builder**. Bootstraps a new cluster from scratch. It prepares hosts (installing Podman/LVM), deploys the initial monitor via `cephadm`, and configures the dashboard user. |
| **`add-ceph-host.sh`** | **Scaler**. Adds a new node to an existing cluster. It ensures the SSH keys are copied and runs `ceph orch host add` to join the node. |
| **`setup-ceph-host.sh`** | **Prerequisites**. Runs on a fresh host to install basic dependencies (curl, lvm2, podman) before Ceph installation. Triggered automatically by the create script. |
| **`auto-configure-cluster-credentials.sh`** | **Access Manager**. Used to reset or synchronize the dashboard `admin` password if it changes or if the token expires. It updates the internal `.ceph-hub-credentials` file. |
| **`overview-ceph-cluster.sh`** | **Legacy/CLI Collector**. A standalone script that can fetch a health report from a single cluster using `curl`. Useful for debugging connectivity without the full backend running. |
| **`ceph-api-common.sh`** | **Library**. A shared library sourced by other scripts. It contains functions for authentication (getting tokens) and making standardized API requests to the Ceph Manager. |

---

## Monitoring Architecture

### How It Works (Simple Explanation)

Think of Ceph Hub's monitoring like a **weather report system**:
- Each city (cluster) has weather sensors (Prometheus exporters)
- A central weather station (Hub Prometheus) collects data from all cities every 15 seconds
- A TV station (Grafana) creates pretty graphs from that data
- You watch it on your screen (Web Dashboard)

```mermaid
graph LR
    A[Cluster 1<br/>Exports Data] --> D[Hub Prometheus<br/>Collects Every 15s]
    B[Cluster 2<br/>Exports Data] --> D
    C[Cluster 3<br/>Exports Data] --> D
    D --> E[Grafana<br/>Makes Graphs]
    E --> F[Your Dashboard]
```

### The Three Parts

**1. Cluster Exporters** (on each Ceph cluster)
- Built into Ceph Manager
- Shares metrics on port 9283
- Metrics: health, storage usage, performance

**2. Hub Prometheus** (on Hub server)
- Runs in Docker container on port 9095
- Automatically finds all clusters (no manual setup!)
- Collects metrics every 15 seconds
- Stores history for trend analysis

**3. Grafana Dashboards** (on Hub server)
- Runs in Docker container on port 3000
- Creates beautiful graphs from Prometheus data
- Auto-refreshes every 30 seconds
- Embedded directly in Ceph Hub UI

### Data Flow (Simple)

```
Every 30 seconds:
1. Hub asks: "What clusters exist?" → Reads inventory file
2. Hub tells Prometheus: "Here are the clusters to monitor"

Every 15 seconds:
3. Prometheus asks each cluster: "How are you?" → Gets metrics
4. Prometheus stores the answers

Every 30-60 seconds:
5. Grafana asks Prometheus: "Show me cluster health" → Gets data
6. Your dashboard refreshes → You see updated graphs
```

### What Gets Monitored

| Category | Examples |
|:---------|:---------|
| **Health** | OK / Warning / Error status |
| **Storage** | Total space, used space, available space |
| **Performance** | Read/write speed, latency |
| **Infrastructure** | Number of servers, disk status |

### Why This Design?

✅ **Auto-discovery**: Add a cluster → monitoring starts automatically  
✅ **Fast dashboards**: Prometheus caches data → instant page loads  
✅ **Historical data**: See trends over time  
✅ **One view for all**: Monitor 10 clusters as easily as 1  

### Configuration Files

All monitoring config is in the `monitoring/` folder:

```
monitoring/
├── docker-compose.yml          ← Starts Prometheus & Grafana
├── prometheus/
│   └── prometheus.yml          ← What to monitor
└── grafana/
    └── provisioning/
        ├── datasources/        ← Where to get data
        └── dashboards/         ← What graphs to show
```

**That's it!** No complex setup - just works automatically.

---

## Script Orchestration & Automation

Ceph Hub uses **26 automation scripts** that turn complex multi-step operations into single commands.

**Why?** One command replaces 50+ manual steps, prevents errors, and enables rapid deployment.

### Quick Reference

All scripts organized by purpose:

| Category | Scripts | Count |
|:---------|:--------|:------|
| **Cluster Lifecycle** | create, delete, import | 3 |
| **Host Management** | add, remove, setup | 3 |
| **Cluster Images** | create, deploy, list, delete, from-spec | 5 |
| **Authentication** | auto-configure, sync, fix-auth, get-token | 4 |
| **Monitoring** | overview (single/all), list, detail, cache-update | 6 |
| **Maintenance** | deep-clean, apply-services, labels, api-common, CLI | 5 |

---

### Cluster Lifecycle Scripts

| Script | What It Does | Triggered By | Automation |
|:-------|:-------------|:-------------|:-----------|
| **create-ceph-cluster.sh** | Creates new cluster from scratch | UI: Create button<br/>CLI: `ceph-hub create` | Replaces 50+ commands: SSH setup, package install, bootstrap, services, credentials |
| **delete-ceph-cluster.sh** | Removes cluster, optionally wipes disks | UI: Delete button<br/>CLI: `ceph-hub delete` | Replaces 30+ commands: drain OSDs, remove services, clean volumes, update registry |
| **import-ceph-cluster.sh** | Registers existing cluster to Hub | UI: Import button<br/>CLI: `ceph-hub import` | Replaces 15-20 steps: discover config, test connectivity, store credentials |

---

### Host Management Scripts

| Script | What It Does | Triggered By | Automation |
|:-------|:-------------|:-------------|:-----------|
| **add-ceph-host.sh** | Adds server to existing cluster | UI: Add Host<br/>CLI: `ceph-hub add-host` | Replaces 10-15 commands: SSH keys, prerequisites, orchestrator add, labels |
| **remove-ceph-host.sh** | Safely removes server from cluster | UI: Remove button<br/>CLI: `ceph-hub remove-host` | Replaces 15-20 commands: drain data, migrate services, graceful shutdown |
| **setup-ceph-host.sh** | Prepares fresh server for Ceph | Called by create/add scripts | Replaces 20+ commands: packages, LVM, Podman, network config |

---

### Cluster Image Scripts

| Script | What It Does | Triggered By | Automation |
|:-------|:-------------|:-------------|:-----------|
| **create-cluster-image.sh** | Saves cluster config as template | UI: Create Image<br/>CLI: `ceph-hub create-image` | Saves hours of template documentation work |
| **deploy-from-image.sh** | Launches cluster from template | UI: Deploy button<br/>CLI: `ceph-hub deploy-image` | 2-hour manual process → 5-minute automated deployment |
| **list-cluster-images.sh** | Shows available templates | UI: Images page<br/>CLI: `ceph-hub list-images` | Quick template browsing |
| **delete-cluster-image.sh** | Removes template | UI: Delete button<br/>CLI: `ceph-hub delete-image` | Cleanup with validation |
| **create-from-spec.sh** | Deploys from YAML file | UI: Upload spec<br/>CLI: `ceph-hub create-from-spec` | Infrastructure-as-code: spec file → running cluster |

---

### Authentication Scripts

| Script | What It Does | Triggered By | Automation |
|:-------|:-------------|:-------------|:-----------|
| **auto-configure-cluster-credentials.sh** | Sets/resets dashboard passwords | Auto: during creation<br/>UI: Fix Auth<br/>CLI: `ceph-hub fix-auth` | Replaces 10+ steps: SSH, set password, get token, store credentials |
| **ceph-hub-credential-sync.sh** | Syncs credentials file ↔ database | Hub startup, credential changes | Keeps storage systems consistent |
| **ceph-hub-fix-auth** | Quick credential repair | CLI shortcut | Emergency fix tool |
| **get-ceph-token.sh** | Gets API access tokens | Called by other scripts | Auto token management |

---

### Monitoring Scripts

| Script | What It Does | Triggered By | Automation |
|:-------|:-------------|:-------------|:-----------|
| **overview-ceph-cluster.sh** | Gets single cluster status | UI: Dashboard refresh<br/>API: `/api/clusters/:name/overview` | Consolidates 5-7 API calls into one |
| **overview-all-clusters.sh** | Gets ALL cluster status | API: `/api/overview-all`<br/>Cache timer | Parallel collection saves hours |
| **get-hub-overview.sh** | Hub summary | UI: Summary widget<br/>CLI: `ceph-hub overview` | Quick health check |
| **update-ceph-hub-cache.sh** | Refreshes cached data | **Systemd timer**: Every 30s automatically | Auto background updates |
| **list-ceph-clusters.sh** | Lists registered clusters | UI: Clusters page<br/>CLI: `ceph-hub list` | Quick inventory view |
| **get-cluster-detail.sh** | Detailed cluster info | UI: Detail page<br/>CLI: `ceph-hub detail` | Comprehensive data gathering |

---

### Maintenance Scripts

| Script | What It Does | Triggered By | Automation |
|:-------|:-------------|:-------------|:-----------|
| **deep-clean-disks.sh** | ⚠️ WIPES disks completely | Called by delete (optional)<br/>Manual use | ⚠️ DESTRUCTIVE! 15-20 dangerous commands → safe script |
| **apply-ceph-services.sh** | Deploys services to nodes | Called by create/deploy scripts | Replaces 10+ commands per service type |
| **ceph-hub-labels-apply.sh** | Tags nodes with roles (mon/mgr/osd) | Called during creation/host-add | Batch labeling operation |
| **ceph-api-common.sh** | Shared library for API calls | Imported by other scripts | Reusable functions prevent code duplication |
| **ceph-hub** (main CLI) | Universal command interface | User at command line | Single remote control for all 26 scripts |

---

### How Scripts Work Together

**Example: Creating a cluster**

```
User → ceph-hub create cluster1 host1 host2 host3
  ↓
create-ceph-cluster.sh runs
  ↓
Calls: setup-ceph-host.sh (3x for each host)
  ↓
Bootstraps first node
  ↓
Calls: apply-ceph-services.sh (deploys monitors, managers, OSDs)
  ↓
Calls: ceph-hub-labels-apply.sh (tags nodes)
  ↓
Calls: auto-configure-cluster-credentials.sh
  ↓
  Calls: get-ceph-token.sh
  ↓
Done! Cluster ready in ~5 minutes
```

### Key Benefits

| Benefit | Impact |
|:--------|:-------|
| **Speed** | 10-50x faster than manual |
| **Consistency** | Same process every time |
| **Safety** | Built-in error handling |
| **Flexibility** | Works via UI, CLI, or API |
| **Audit Trail** | All actions logged |

### Using Scripts

**Via CLI** (all installed in `/usr/local/bin/`):
```bash
ceph-hub create prod-cluster 10.0.0.1 10.0.0.2 10.0.0.3
ceph-hub list
ceph-hub overview prod-cluster
```

**Via Web UI**: All operations available through buttons and forms

**What Gets Automated**: The "Automation" column shows manual work each script replaces (10-50+ commands per operation).


---

## Application Architecture & Data Flow

This section explains the complete application-level architecture of Ceph Hub, including client-side workflows, script orchestration patterns, and the database schema.

### Application Layers

Ceph Hub follows a **3-tier architecture**: Front-end (Presentation), Backend (Business Logic), and Data (Persistence).

```mermaid
graph TB
    subgraph PRESENTATION[Presentation Layer]
        AdminUI[Admin Dashboard<br/>React SPA]
        ClientUI[Client Console<br/>React SPA]
    end
    
    subgraph BUSINESS[Business Logic Layer]
        API[REST API Server<br/>Express.js]
        Socket[WebSocket Server<br/>Socket.IO]
        Scripts[Automation Scripts<br/>Bash]
    end
    
    subgraph DATA[Data Layer]
        DB[(PostgreSQL<br/>9 Tables)]
        Cache[(Redis<br/>Cache)]
        Files[File System<br/>Inventory/Keys]
    end
    
    AdminUI --> API
    ClientUI --> API
    AdminUI --> Socket
    ClientUI --> Socket
    API --> DB
    API --> Cache
    API --> Scripts
    API --> Files
    Scripts --> Files
    
    style PRESENTATION fill:#4589ff,stroke:#0f62fe,color:#fff
    style BUSINESS fill:#42be65,stroke:#24a148,color:#fff
    style DATA fill:#525252,stroke:#393939,color:#fff
```

---

### Client-Side Application Flow

#### Admin Dashboard Workflow

The admin dashboard provides **superuser capabilities** for managing the entire Ceph Hub platform.

**Main Features**:
1. **Multi-Cluster Overview**: View all clusters at a glance
2. **User Management**: Create/edit/delete client users
3. **Cluster Assignment**: Assign clusters to specific clients
4. **Monitoring**: Embedded Grafana panels for all clusters
5. **Provisioning**: Create/import/delete clusters

**Page Flow**:
```
Login → Admin Dashboard → [Select action]
    ├─ Clusters Tab → List clusters → Create/Import/Delete cluster
    ├─ Users Tab → List clients → Create/Edit/Delete client → Assign cluster
    ├─ Monitoring Tab → Grafana panels for all clusters → Drill-down
    └─ Settings Tab → Hub configuration
```

**Data Flow**:
```
User Action → React Component → API Call → Backend Route → 
    → Database/Scripts → Response → State Update → UI Re-render
```

---

### Script Orchestration Architecture

Scripts follow a **hierarchy pattern** where high-level scripts call lower-level ones.

#### Script Execution Model

**Trigger Sources**:
- **Web UI**: Button clicks invoke API routes → Scripts
- **CLI**: Direct `ceph-hub` command execution
- **Cron/Systemd**: Automated background jobs
- **API**: Third-party integrations

**Execution Flow**:
```
User/System → ceph-hub CLI or API route
            ↓
    [Main Script (e.g., create-ceph-cluster.sh)]
            ↓
    ┌───────┴───────┬──────────┬─────────────┐
    ↓               ↓          ↓             ↓
[setup-host] [bootstrap] [add-hosts] [configure-auth]
    ↓               ↓          ↓             ↓
  (Done)          (Done)  [apply-services] (Done)
                             ↓
                        [Label nodes]
                             ↓
                           (Done)
```

#### Script Communication Mechanisms

1. **SSH Execution**: Scripts use SSH keys to run commands on cluster nodes
2. **Ceph API**: Some scripts call Ceph Dashboard REST APIs
3. **File-based State**: Inventory and credentials files act as shared state
4. **Standard I/O**: Scripts return JSON for API consumption

**Example: Cluster Creation Workflow**

```
User executes: ceph-hub create prod-cluster 10.0.0.10 10.0.0.11 10.0.0.12

┌─ create-ceph-cluster.sh ───────────────────────────────┐
│  1. For each host:                                      │
│     → setup-ceph-host.sh (installs dependencies)       │
│  2. Bootstrap first node:                               │
│     → SSH to 10.0.0.10                                  │
│     → cephadm bootstrap --dashboard-admin pass          │
│  3. Add remaining hosts:                                │
│     → For 10.0.0.11, 10.0.0.12:                        │
│       → ceph orch host add                              │
│  4. Apply services:                                     │
│     → apply-ceph-services.sh mon mgr osd                │
│  5. Configure authentication:                           │
│     → auto-configure-cluster-credentials.sh             │
│       → get-ceph-token.sh                               │
│       → Store in /root/.ceph-hub-credentials            │
│  6. Update inventory:                                   │
│     → Append to /root/.ceph-hub-inventory               │
│  7. Return success                                      │
└─────────────────────────────────────────────────────────┘
```

#### Background Automation

**Systemd Timer Jobs**:

| Timer | Script | Frequency | Purpose |
|:------|:-------|:----------|:--------|
| `ceph-hub-cache.timer` | `update-ceph-hub-cache.sh` | Every 30s | Refresh Redis cache with cluster data |
| `ceph-hub-credential-sync.timer` | `ceph-hub-credential-sync.sh` | On startup | Sync credentials file to database |

**Cache Update Flow**:
```
Every 30 seconds:
1. Timer triggers update-ceph-hub-cache.sh
2. Script calls: GET http://localhost:4000/api/overview-all
3. Backend executes: overview-all-clusters.sh
4. Script fetches data from all clusters in parallel
5. Aggregated JSON stored in Redis
6. Web UI reads from cache (instant response)
```

---

### Database Schema

Ceph Hub uses **PostgreSQL** with 9 tables across 3 categories:

#### Base Tables (Core Identity)

##### 1. `tenants`
**Purpose**: User accounts (both admin and client users)

| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | VARCHAR(255) PK | Username or user ID |
| `name` | VARCHAR(255) | Full name |
| `email` | VARCHAR(255) | Email address |
| `role` | VARCHAR(50) | 'admin' or 'client' |
| `password_hash` | VARCHAR(255) | Bcrypt hashed password |
| `assigned_cluster_id` | VARCHAR(255) FK → clusters(id) | Cluster assigned to this client |
| `created_at` | TIMESTAMP | Account creation time |

**Indexes**: `idx_tenants_role`, `idx_tenants_assigned_cluster`

---

##### 2. `clusters`
**Purpose**: Registered Ceph clusters managed by the Hub

| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | VARCHAR(255) PK | Cluster name |
| `name` | VARCHAR(255) | Display name |
| `status` | VARCHAR(50) | 'Online', 'Offline', 'Warning' |
| `rgw_endpoint_url` | VARCHAR(255) | S3 gateway URL |
| `gateway_ip` | VARCHAR(255) | NVMe-oF gateway IP |
| `gateway_port` | INTEGER | NVMe-oF gateway port (default: 4420) |
| `mon_ip` | VARCHAR(255) | Monitor IP for CephFS mounts |
| `created_at` | TIMESTAMP | Cluster registration time |

---

#### Storage Resource Tables (Client Provisioning)

##### 3. `client_nodes`
**Purpose**: Compute nodes registered by clients for storage attachment

| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | SERIAL PK | Auto-increment ID |
| `user_id` | VARCHAR(255) FK → tenants(id) | Owning user |
| `cluster_id` | VARCHAR(255) FK → clusters(id) | Target cluster |
| `ip_address` | VARCHAR(255) | Node IP address |
| `ssh_user` | VARCHAR(255) | SSH username (default: root) |
| `ssh_password` | TEXT | Encrypted SSH password |
| `ssh_key_path` | TEXT | Path to SSH key file |
| `hostname` | VARCHAR(255) | Node hostname |
| `nqn` | TEXT | NVMe-oF Host NQN |
| `node_type` | VARCHAR(20) | 'client' or 'hypervisor' |
| `has_libvirt` | BOOLEAN | Whether libvirt/virsh installed |
| `libvirt_uri` | VARCHAR(255) | Libvirt connection URI |
| `status` | VARCHAR(50) | 'active', 'offline', 'error' |
| `last_seen` | TIMESTAMP | Last connectivity check |
| `created_at` | TIMESTAMP | Node registration time |

**Indexes**: `idx_client_nodes_user`  
**Unique**: `(user_id, ip_address)`

---

##### 4. `user_rbd_images`
**Purpose**: Block storage volumes (RBD images) created by clients

| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | SERIAL PK | Auto-increment ID |
| `user_id` | VARCHAR(255) FK → tenants(id) | Owning user |
| `cluster_id` | VARCHAR(255) FK → clusters(id) | Source cluster |
| `client_node_id` | INTEGER FK → client_nodes(id) | Attached node |
| `pool_name` | VARCHAR(255) | Ceph pool name |
| `image_name` | VARCHAR(255) | RBD image name |
| `size_gb` | INTEGER | Image size in GB |
| `protocol` | VARCHAR(20) | 'nvme' or 'native_rbd' |
| `subsystem_nqn` | TEXT | NVMe-oF subsystem NQN (if nvme) |
| `device_path` | VARCHAR(255) | Device path on client (e.g., /dev/nvme0n1) |
| `attached_vm` | VARCHAR(255) | VM name (if native RBD to hypervisor) |
| `ceph_keyring` | TEXT | Ceph auth keyring (if native) |
| `ceph_user` | VARCHAR(255) | Ceph username (if native) |
| `status` | VARCHAR(50) | 'created', 'exported', 'connected' |
| `created_at` | TIMESTAMP | Image creation time |
| `updated_at` | TIMESTAMP | Last status update |

**Indexes**: `idx_rbd_images_user`, `idx_rbd_images_cluster`  
**Unique**: `(cluster_id, pool_name, image_name)`

**Dual-Mode Support**:
- **NVMe/TCP**: Uses `subsystem_nqn` and `device_path`
- **Native RBD**: Uses `attached_vm`, `ceph_keyring`, `ceph_user` for libvirt

---

##### 5. `user_rgw_users`
**Purpose**: S3-compatible object storage users created by clients

| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | SERIAL PK | Auto-increment ID |
| `user_id` | VARCHAR(255) FK → tenants(id) | Owning user |
| `cluster_id` | VARCHAR(255) FK → clusters(id) | Source cluster |
| `rgw_uid` | VARCHAR(255) | S3 username |
| `access_key` | VARCHAR(255) | S3 access key |
| `secret_key` | VARCHAR(255) | S3 secret key |
| `endpoint_url` | VARCHAR(255) | RGW endpoint URL |
| `status` | VARCHAR(50) | 'active', 'suspended' |
| `created_at` | TIMESTAMP | User creation time |

**Indexes**: `idx_rgw_users_user`  
**Unique**: `(cluster_id, rgw_uid)`

---

##### 6. `user_rgw_buckets`
**Purpose**: S3 buckets created by client RGW users

| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | SERIAL PK | Auto-increment ID |
| `user_id` | VARCHAR(255) FK → tenants(id) | Owning user |
| `rgw_user_id` | INTEGER FK → user_rgw_users(id) | Parent RGW user |
| `bucket_name` | VARCHAR(255) | S3 bucket name |
| `created_at` | TIMESTAMP | Bucket creation time |

**Indexes**: `idx_rgw_buckets_user`  
**Unique**: `(rgw_user_id, bucket_name)`

---

##### 7. `user_cephfs_subvolumes`
**Purpose**: Filesystem shares (CephFS subvolumes) for client nodes

| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | SERIAL PK | Auto-increment ID |
| `user_id` | VARCHAR(255) FK → tenants(id) | Owning user |
| `cluster_id` | VARCHAR(255) FK → clusters(id) | Source cluster |
| `client_node_id` | INTEGER FK → client_nodes(id) | Mount target node |
| `subvolume_name` | VARCHAR(255) | Subvolume name |
| `fs_name` | VARCHAR(255) | Filesystem name (default: cephfs) |
| `subvolume_path` | TEXT | Actual path in CephFS |
| `client_id` | VARCHAR(255) | Cephx client user (e.g., client.user1) |
| `secret_key` | TEXT | Cephx secret key |
| `mount_point` | VARCHAR(255) | Local mount point on client |
| `status` | VARCHAR(50) | 'created', 'mounted', 'unmounted' |
| `created_at` | TIMESTAMP | Subvolume creation time |
| `updated_at` | TIMESTAMP | Last mount/unmount time |

**Indexes**: `idx_cephfs_subvolumes_user`  
**Unique**: `(cluster_id, fs_name, subvolume_name)`

---

#### Hypervisor Support Tables

##### 8. `hypervisor_vms`
**Purpose**: Cache of virtual machines running on hypervisor nodes

| Column | Type | Description |
|:-------|:-----|:------------|
| `id` | SERIAL PK | Auto-increment ID |
| `node_id` | INTEGER FK → client_nodes(id) | Hypervisor node |
| `vm_name` | VARCHAR(255) | VM domain name |
| `vm_uuid` | VARCHAR(255) | VM UUID |
| `vm_state` | VARCHAR(50) | 'running', 'shut off', etc. |
| `vcpus` | INTEGER | Number of vCPUs |
| `memory_mb` | BIGINT | RAM in MB |
| `last_updated` | TIMESTAMP | Last cache update |

**Indexes**: `idx_hypervisor_vms_node`  
**Unique**: `(node_id, vm_name)`

---

### Data Relationships

```mermaid
erDiagram
    tenants ||--o{ client_nodes : owns
    tenants ||--o{ user_rbd_images : owns
    tenants ||--o{ user_rgw_users : owns
    tenants ||--o{ user_rgw_buckets : owns
    tenants ||--o{ user_cephfs_subvolumes : owns
    tenants }o--|| clusters : assigned_to
    
    clusters ||--o{ client_nodes : targets
    clusters ||--o{ user_rbd_images : source
    clusters ||--o{ user_rgw_users : source
    clusters ||--o{ user_cephfs_subvolumes : source
    
    client_nodes ||--o{ user_rbd_images : attached_to
    client_nodes ||--o{ user_cephfs_subvolumes : mounted_on
    client_nodes ||--o{ hypervisor_vms : hosts
    
    user_rgw_users ||--o{ user_rgw_buckets : owns
```

---

### Application Security Model

**Authentication**:
- JWT tokens for API authentication
- Bcrypt password hashing
- Role-based access control (RBAC)

**Authorization Levels**:

| Role | Capabilities |
|:-----|:-------------|
| **Admin** | Full access: manage all clusters, all users, all resources |
| **Client** | Limited access: view assigned cluster only, create own storage resources |

**Data Isolation**:
- All storage resources have `user_id` foreign key
- API endpoints filter by authenticated user
- Clients can ONLY see their own resources
- Database constraints prevent cross-user access

**SSH Security**:
- SSH keys stored in `/root/.ssh/` with 600 permissions
- Credentials file `/root/.ceph-hub-credentials` with 600 permissions
- SSH passwords encrypted before storage
- No password logging

---

### Real-Time Features

**WebSocket Channels** (Socket.IO):

| Event | Purpose | Data Flow |
|:------|:--------|:----------|
| `terminal:input` | Send commands to remote shell | Client → Server → SSH → Cluster |
| `terminal:output` | Receive command output | Cluster → SSH → Server → Client |
| `terminal:resize` | Terminal window resize | Client → Server → PTY adjust |
| `metrics:update` | Real-time metrics push | Server → All connected clients |

**Terminal Flow**:
```
1. Client opens Terminal tab
2. socket.on('terminal:init', { cluster_name })
3. Server spawns PTY process: ssh cluster-node
4. Server streams output: socket.emit('terminal:output', data)
5. Client types command
6. socket.emit('terminal:input', command)
7. Server writes to PTY stdin
8. Loop continues until disconnect
```

---

### Performance Optimizations

**Caching Strategy**:
- **Redis Cache**: Cluster overview data (30s TTL)
- **Database Indexes**: Fast user/cluster queries
- **Parallel Script Execution**: `overview-all-clusters.sh` uses background jobs
- **Lazy Loading**: UI components load data on demand

**API Response Times**:
- Cached data: <50ms
- Fresh cluster data: 1-3s
- Script execution: 5-300s (depending on operation)

---

### Error Handling

**Application Level**:
- React Error Boundaries catch UI crashes
- API routes return standardized error JSON
- Scripts use exit codes (0 = success, 1 = error)

**Database Level**:
- Foreign key constraints prevent orphaned records
- ON DELETE CASCADE for automatic cleanup
- Unique constraints prevent duplicates

**Network Level**:
- SSH timeout handling (30s default)
- API retry logic for cluster connections
- Graceful degradation when clusters offline

---

This architecture enables Ceph Hub to provide a scalable, secure, multi-tenant storage management platform with real-time monitoring and automated provisioning capabilities.
