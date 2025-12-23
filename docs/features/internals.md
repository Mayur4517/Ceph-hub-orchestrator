# Technical Internals

This section provides a deep dive into the internal mechanisms of Ceph Hub, specifically addressing how scripts, scheduled tasks, authentication, and caching work under the hood.

## 1. Script Execution Model

Ceph Hub relies heavily on shell scripts for infrastructure operations. This design decouples the logic from the Node.js backend, allowing for easier debugging and manual intervention.

### How it works
1.  **Request**: The Backend receives an API request (e.g., `POST /api/clusters`).
2.  **Validation**: Input is validated.
3.  **Spawn**: The backend uses `child_process.exec()` or `spawn()` to invoke a specific script from `/root/ceph-hub/scripts/`.
4.  **env Injection**: Sensitive data (passwords) is passed via environment variables, **never** via command-line arguments (to avoid leaking in `ps` output).
5.  **Execution**: The script runs standard Linux commands (`cephadm`, `ssh`, `lvm`, etc.).
6.  **Response**: The stdout/stderr is captured and returned to the API.

!!! example "Example: Adding a Host"
    When you add a host, the backend executes:
    ```bash
    HUB_PASSWORD='...' ./add-ceph-host.sh my-cluster 192.168.1.50
    ```

---

## 2. Authentication & Authorization

Authentication is handled in layers to ensure security across the multi-cluster environment.

### User Authentication (Frontend -> Backend)
*   **Method**: JWT (JSON Web Tokens).
*   **Flow**:
    1.  User posts credentials to `/api/login`.
    2.  Backend validates against `users.json` or the database.
    3.  A signed JWT is returned.
    4.  Frontend attaches this token to the `Authorization: Bearer <token>` header for subsequent requests.

### Cluster Authentication (Hub -> Ceph)
*   **SSH**: The Hub node pushes its public key (`/root/.ssh/id_rsa.pub`) to all managed nodes during the "Add Host" phase.
*   **Dashboard Auth**: The backend manages credentials for the native Ceph Dashboard APIs.
    *   Credentials are stored in `/root/.ceph-hub-credentials`.
    *   Format: `cluster_name:username:password`.
    *   The `ceph-hub-fix-auth` script handles updating these if they rotate.

---

## 3. Caching & Performance

To keep the dashboard snappy without overloading the Ceph clusters with requests, Ceph Hub uses a caching layer.

### Redis Caching
*   **Concept**: Heavy read operations (like "Get All Cluster Health") are cached.
*   **Script**: `update-ceph-hub-cache.sh`.
    *   This script fetches data from the backend.
    *   Writes the result into a Redis container (`ceph-hub-redis`).
    *   Key: `ceph-hub:cache:all-clusters`.

### Cache Invalidation
*   **Time-Based**: Cache expires based on the TTL set in the backend or Redis configuration.
*   **Event-Based**: Critical actions (like deleting a cluster) trigger immediate cache invalidation.

---

## 4. Cron Jobs and Scheduled Tasks

Scheduled tasks are essential for background maintenance and monitoring data collection.

### Systemd Timers vs. Cron
Ceph Hub prefers **Systemd Timers** over raw crontabs for better observability.

*   **Cache Updater**: A systemd timer triggers `update-ceph-hub-cache.sh` every minute to ensure the Redis cache is fresh.
*   **Log Rotation**: Handled by `logrotate` configuration for `/var/log/ceph-hub`.

To view active timers:
```bash
systemctl list-timers | grep ceph-hub
```

---

## 5. REST API Internals

The backend is built with Express.js and follows a pragmatic RESTful design.

### API Structure
*   **`/api/clusters`**: CRUD operations for clusters.
*   **`/api/exec`**: Remote command execution endpoint.
*   **`/api/prometheus`**: Exposes metrics for Grafana scrapping.

### Streaming Responses (SSE)
For long-running operations (like cluster creation), the API uses **Server-Sent Events (SSE)**.
*   Endpoint: `/api/exec/stream`
*   Mechanism: The backend spawns a process and pipes `stdout` line-by-line to the HTTP response connection.
*   Client: The frontend uses `EventSource` to display a real-time log terminal to the user.

### Database Sync
On startup, `index.js` runs `syncDataToDb()`. This function reads the flat files (`inventory`, `users.json`) and upserts them into the PostgreSQL database. This ensures that even if you manually edit the inventory file, the database stays consistent on the next restart.
