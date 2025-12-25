# Multi-Cluster Dashboard

The Multi-Cluster Dashboard provides a **unified view** of all your Ceph clusters in one interface, powered by Grafana and Prometheus for real-time monitoring.

> **Technical Details**: See [Monitoring Architecture](../architecture.md#monitoring-architecture) for implementation details.

---

## Dashboard Overview

Access the dashboard at `http://<hub-ip>:4000` after logging in. The dashboard displays:

- **Cluster health status** for all managed clusters
- **Aggregate capacity and usage** across your infrastructure
- **Real-time performance metrics** (IOPS, throughput, latency)
- **Infrastructure health** (OSDs, PGs, recovery activity)

---

## Dashboard Panels

### 📊 Health & Capacity

| Panel | What It Shows |
|:------|:--------------|
| **Cluster Status** | Health indicator for each cluster:<br/>🟢 **Green** = HEALTH_OK<br/>🟡 **Yellow** = HEALTH_WARN<br/>🔴 **Red** = HEALTH_ERR |
| **Capacity Utilization** | Donut chart showing storage usage percentage per cluster |
| **Down OSDs** | Number of offline Object Storage Daemons by cluster |
| **Unclean PGs** | Placement groups requiring attention (not active+clean) |

### 📈 Performance Metrics

| Panel | Description |
|:------|:------------|
| **Total IOPS** | Read + write operations per second, with separate lines for each cluster |
| **Total Throughput** | Data transfer rate in bytes/sec across all pools |
| **Avg Latency** | OSD commit latency in milliseconds |

> **Multi-Cluster View**: Each cluster appears as a different colored line on the graphs, making it easy to compare performance.

### 🔧 Infrastructure & Services

- **OSD Status Counts**: Shows how many OSDs are UP, IN, or DOWN per cluster
- **Top Storage Consumers**: Bar chart of pools using the most capacity
- **Recovery Activity**: Real-time rebalancing and data recovery rates

---

## Using the Dashboard

### Viewing Cluster Details

1. **Navigate** to the main dashboard
2. **Locate** your cluster card in the grid view
3. **Click** on the cluster to see:
   - Detailed metrics
   - Monitor/Manager status
   - Storage pools breakdown

### Accessing Grafana Panels

Grafana dashboards are **embedded directly** in the Ceph Hub interface:

- **No separate login required** - anonymous access is pre-configured
- **Auto-refresh** - panels update every 30-60 seconds
- **Time range selector** - adjust to view historical data (default: last 1 hour)

### Quick Actions

From each cluster card:

- **Launch Console** → Open cluster-specific dashboard
- **Open Terminal** → SSH connection to cluster nodes
- **View Details** → Expand to see monitor quorum and service status

---

## Understanding Metrics

### Cluster Health Status

- **HEALTH_OK**: All systems operational
- **HEALTH_WARN**: Warnings (e.g., near-full OSDs, scrubbing in progress)
- **HEALTH_ERR**: Critical issues (e.g., OSD down, PG inconsistencies)

### Capacity Metrics

- **Total Capacity**: Raw storage across all OSDs
- **Used**: Actual space consumed (with replication)
- **Available**: Free space for new data

### Performance Indicators

- **IOPS**: Higher values indicate more active workloads
- **Throughput**: Bandwidth being utilized
- **Latency**: Lower is better (typically <10ms for SSD)

### OSD States

- **UP + IN**: OSD is healthy and serving data
- **UP + OUT**: OSD is online but removed from cluster
- **DOWN**: OSD is offline (critical if persistent)

---

## Comparing Clusters

Use the multi-cluster dashboard to:

1. **Identify bottlenecks**: Which cluster has highest latency?
2. **Capacity planning**: Which cluster is filling up fastest?
3. **Performance analysis**: Compare IOPS across dev/staging/prod environments
4. **Health monitoring**: Quickly spot clusters with warnings or errors

**Example**: If "prod-cluster" shows higher latency than "dev-cluster", investigate OSD disk health or network issues in production.

---

## Update Frequency

The dashboard refreshes automatically:

- **Metrics collection**: Every 15 seconds from cluster exporters
- **Dashboard panels**: Auto-refresh every 30-60 seconds (configurable)
- **Cluster discovery**: New clusters appear within 30 seconds of being added

---

## Troubleshooting

### Dashboard Shows "No Data"

1. **Check cluster connectivity**: Ensure Hub can reach cluster managers on port 9283
2. **Verify Prometheus**: Visit `http://<hub-ip>:9095` to check Prometheus status
3. **Review logs**: `journalctl -u ceph-hub -f`

### Metrics Not Updating

1. **Verify scrape targets**: Check Prometheus targets page for errors
2. **Check Ceph MGR module**: Ensure `prometheus` module is enabled on cluster:
   ```bash
   ceph mgr module ls | grep prometheus
   ```
3. **Restart monitoring stack**:
   ```bash
   cd /root/ceph-hub/monitoring
   docker-compose restart
   ```

### Panel Shows Wrong Data

- **Clear browser cache** and reload the page
- **Check time range** selector in Grafana (top-right)
- **Verify cluster labels** in Prometheus (should match cluster names)

---

## Advanced Usage

### Accessing Raw Prometheus

For custom queries, access Prometheus directly:
- **URL**: `http://<hub-ip>:9095`
- **Query examples**:
  ```promql
  # Total cluster capacity
  sum(ceph_cluster_total_bytes) by (cluster)
  
  # Pool IOPS by name
  sum(rate(ceph_pool_wr[5m])) by (pool_id, cluster)
  ```

### Grafana Direct Access

Access the full Grafana interface:
- **URL**: `http://<hub-ip>:3000/grafana`
- **Credentials**: Anonymous (no login required)
- **Use cases**: Create custom dashboards, export panels, set alerts

---

## Next Steps

- **Add clusters**: See [Provisioning Guide](provisioning.md)
- **Monitor specific cluster**: Click "Launch Console" from dashboard card
- **Customize dashboards**: Edit Grafana panels at `/grafana`
- **Export metrics**: Use Prometheus API for integration with external tools
