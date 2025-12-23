# Monitoring

Ceph Hub integrates deep observability into the management workflow. It relies on the Prometheus + Grafana stack typically deployed alongside Ceph.

## Built-in Metrics

The dashboard displays high-level metrics directly in the UI cards:

*   **Cluster Health**: Real-time status from `ceph health detail`.
*   **Capacity**: Raw vs. Usable (taking replication/erasure coding into account).
*   **Throughput**: Total client read/write bandwidth.
*   **IOPS**: Total input/output operations.

## Grafana Integration

Ceph Hub embeds the Official Ceph Grafana dashboards for granular analysis.

### Accessing Grafana
1.  Navigate to a specific cluster.
2.  Click the **Monitoring** tab.
3.  Select a dashboard:
    *   **Cluster Overview**: The "big picture" view.
    *   **OSD Details**: Per-disk latency and error rates.
    *   **Host Overview**: CPU/RAM usage of physical nodes.

!!! note "Authentication"
    Ceph Hub handles the authentication to Grafana automatically. You do not need a separate login.

## Alerts

Alerts are configured in Prometheus and displayed in the **Alerts** tab.
*   **Active Alerts**: Currently firing issues.
*   **Silences**: Suppress known maintenance alerts.
