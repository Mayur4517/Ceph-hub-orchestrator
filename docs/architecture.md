# System Architecture

Ceph Hub allows managing multiple isolated Ceph clusters from a centralized control plane. Unlike standard specific-cluster dashboards, Ceph Hub acts as a meta-layer that orchestrates operations across your infrastructure.

```mermaid
graph TD
    User((User)) -->|HTTP/Web| Frontend[React Frontend]
    Frontend -->|REST API| Backend[Node.js Backend]
    
    subgraph "Hub Node"
        Backend -->|Exec| Scripts[Bash Scripts]
        Backend -->|Writes| Inventory[Ref Files]
        Scripts -->|Reads| Inventory
        Scripts -->|SSH| SSH_Key[SSH Keys]
    end
    
    subgraph "Cluster A"
        SSH_Key -.->|SSH| NodeA1[Mon Node]
        SSH_Key -.->|SSH| NodeA2[Mgr Node]
        NodeA2 -->|API| CephAPI_A[Ceph Mgr API]
    end
    
    subgraph "Cluster B"
        SSH_Key -.->|SSH| NodeB1[Mon Node]
        CephAPI_A -.->|Metrics| Backend
    end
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
| `POST` | `/api/exec` | Executes local system commands (Admin only). |
| `POST` | `/api/ssh` | Executes remote commands via SSH. |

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

```mermaid
graph TD
    Cron[Systemd Timer] -->|Triggers 30s| UpdateCache[update-ceph-hub-cache.sh]
    
    subgraph "Data Collection"
        UpdateCache -->|HTTP Call| BackendAPI[Backend /api/overview-all]
        BackendAPI -->|Uses| CephClient[CephClient.js]
        CephClient -->|HTTPS| CephRest[Remote Ceph REST APIs]
    end
    
    subgraph "Cluster Management"
        Backend[Backend API] -->|Exec| Create[create-ceph-cluster.sh]
        Backend -->|Exec| AddHost[add-ceph-host.sh]
        Backend -->|Exec| Delete[delete-ceph-cluster.sh]
        Backend -->|Exec| FixAuth[auto-configure-cluster-credentials.sh]
    end
    
    Create -->|Calls| Setup[setup-ceph-host.sh]
    Create -->|Calls| APICommon[ceph-api-common.sh]
    FixAuth -->|Calls| APICommon
    OverviewScript[overview-ceph-cluster.sh] -->|Legacy/CLI| APICommon
```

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

