# Multi-Cluster Dashboard

The Multi-Cluster Dashboard is the landing page of the Ceph Hub interface. It provides a unified view of your entire storage infrastructure.

![Dashboard Screenshot](../assets/dashboard-overview.png)
*(Note: Screenshot placeholder)*

## Features

### 1. Unified Status View
The dashboard aggregates the health status of all connected clusters.
*   **Green**: HEALTH_OK
*   **Yellow**: HEALTH_WARN (e.g., near full OSDs, scrubbing)
*   **Red**: HEALTH_ERR (e.g., OSD down)

### 2. Aggregate Metrics
See the total storage capacity and usage across your entire organization.
*   **Total Capacity**: Sum of all OSD capacities.
*   **Used**: Actual raw usage.
*   **IOPS**: Global read/write operations per second.

### 3. Quick Actions
From the dashboard card for each cluster, you can:
*   **Launch Console**: Open the dedicated dashboard for that specific cluster.
*   **Open Terminal**: Connect instantly to the cluster's shell.
*   **View Details**: Expand to see monitor quorum and manager status.

## Sync Mechanism
The dashboard updates in real-time.
*   **Polling**: The backend polls cluster health every 30 seconds.
*   **Socket.io**: Changes are pushed immediately to the frontend.
