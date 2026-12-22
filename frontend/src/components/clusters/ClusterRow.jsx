import { apiFetch } from '../../utils/apiFetch.js';
import React from 'react';
import '../../styles/styles.css';

export const ClusterRow = ({ cluster, index, isExpanded, onToggleExpand, onDelete, onClusterClick, onFixAuth, isDeleting = false }) => {
  const getHealthClass = (status) => {
    if (!status) return 'health-unknown';
    if (status === "HEALTH_OK" || status === 'ok' || status === 'OK') return "health-ok";
    if (status === "HEALTH_WARN" || status === 'warn' || status === 'WARN') return "health-warn";
    return "health-err";
  };

  const name = cluster.cluster_name;

  // If cluster is being deleted, show terminating status
  if (isDeleting) {
    return (
      <>
        <tr data-cluster-name={name} style={{ opacity: 0.7 }}>
          <td>
            <span style={{ color: '#666' }}>⏳</span>
          </td>
          <td>{index}</td>
          <td>
            <span className="cluster-link" style={{ color: '#206f7a' }}>{name}</span>
          </td>
          <td>-</td>
          <td>
            <span 
              style={{ 
                backgroundColor: '#f59e0b', 
                color: '#fff', 
                padding: '4px 8px', 
                borderRadius: 12, 
                fontWeight: 600, 
                fontSize: 12,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span className="spinner-small" style={{
                display: 'inline-block',
                width: '12px',
                height: '12px',
                border: '2px solid rgba(255,255,255,0.3)',
                borderTopColor: '#fff',
                borderRadius: '50%',
                animation: 'spin 0.8s linear infinite'
              }}></span>
              Terminating
            </span>
          </td>
          <td>-</td>
          <td>-</td>
          <td>-</td>
          <td>-</td>
          <td>-</td>
          <td className="actions-cell">
            <button className="btn-icon" disabled title="Deleting cluster" style={{ opacity: 0.5, cursor: 'not-allowed' }}>
              🗑️
            </button>
          </td>
        </tr>
      </>
    );
  }

  // Determine online status more robustly
  const rawStatus = cluster.health?.health?.status || cluster.health?.status || null;
  const isOnline = !!(rawStatus && rawStatus !== 'offline' && rawStatus !== 'unreachable') || (cluster.hosts && cluster.hosts.length > 0);

  // Get node status information from cluster data
  const nodeStatus = cluster.node_status; // 'up' or 'down'
  const status = cluster.status; // 'node_down', 'auth_error', or 'needs_auth'
  const mgrIp = cluster.mgr_ip;
  const needsAuth = cluster.needs_auth; // true if credentials not set

  // Determine status badge and message for offline clusters
  const getOfflineStatus = () => {
    if (status === 'needs_auth') {
      return {
        label: '🔐 Needs Authentication',
        bg: '#3b82f6',
        title: 'Set dashboard credentials to access this cluster'
      };
    } else if (status === 'node_down' && nodeStatus === 'down') {
      return {
        label: '🔴 Manager Node Down',
        bg: '#dc2626',
        title: mgrIp ? `Manager node ${mgrIp} is unreachable` : 'Manager node is unreachable'
      };
    } else if (status === 'auth_error' && nodeStatus === 'up') {
      return {
        label: '🔑 Auth Error',
        bg: '#f59e0b',
        title: 'Authentication error - Click 🔐 to fix'
      };
    } else {
      return {
        label: 'Offline',
        bg: '#dc2626',
        title: 'Cluster is offline'
      };
    }
  };

  // If offline, render a simplified offline row (hide health and metric values)
  if (!isOnline) {
    const offlineStatus = getOfflineStatus();
    
    return (
      <>
        <tr data-cluster-name={name} onClick={() => onToggleExpand(name)} style={{ cursor: 'pointer', opacity: 0.6 }}>
          <td>
            <span style={{ color: '#666' }}>{isExpanded ? '▼' : '▶'}</span>
          </td>
          <td>{index}</td>
          <td>
            <span className="cluster-link" style={{ color: '#25828e' }}>{name}</span>
            {mgrIp && (
              <div style={{ fontSize: '11px', color: '#888', marginTop: '2px' }}>
                Manager: {mgrIp}
              </div>
            )}
          </td>
          <td>-</td>
          <td>
            <span 
              style={{ 
                backgroundColor: offlineStatus.bg, 
                color: '#fff', 
                padding: '4px 8px', 
                borderRadius: 12, 
                fontWeight: 600, 
                fontSize: 12,
                cursor: 'help'
              }}
              title={offlineStatus.title}
            >
              {offlineStatus.label}
            </span>
          </td>
          <td>-</td>
          <td>-</td>
          <td>-</td>
          <td>-</td>
          <td>-</td>
          <td className="actions-cell">
            <button 
              className="btn-icon" 
              onClick={(e) => { e.stopPropagation(); onFixAuth(name, cluster.ips, needsAuth); }} 
              title={needsAuth ? "Set Dashboard Credentials" : "Change Dashboard Password"}
              style={{ marginRight: '8px', color: '#25828e' }}
            >
              🔐
            </button>
            <button className="btn-icon" onClick={(e) => { e.stopPropagation(); onDelete(name); }} title="Delete">
              🗑️
            </button>
          </td>
        </tr>
      </>
    );
  }

  // Online cluster - extract data
  const health = cluster.summary?.health_status || cluster.health?.status || 'HEALTH_UNKNOWN';
  
  // Get FSID from correct location
  const fsid = cluster.health?.osd_map?.fsid || 
                cluster.health?.mon_status?.monmap?.fsid || 
                cluster.summary?.fsid || 
                '-';
  
  const hostsCount = cluster.hosts ? cluster.hosts.length : 0;
  const health_class = getHealthClass(health);
  
  // Get dashboard URL - use mgr_host if available
  const dashboardUrl = cluster.summary?.mgr_host || null;
  
  // Get OSD stats: robust multi-source fallbacks
  const osdsSummary = cluster.summary?.osd_stats || {};
  let osdUp = typeof osdsSummary.num_up_osds === 'number' ? osdsSummary.num_up_osds : null;
  let osdTotal = typeof osdsSummary.num_osds === 'number' ? osdsSummary.num_osds : null;

  // Fallback to health.osd_map or df.stats
  if (osdUp === null) osdUp = cluster.health?.osd_map?.num_up_osds || cluster.health?.df?.stats?.num_up_osds || null;
  if (osdTotal === null) osdTotal = cluster.health?.osd_map?.num_osds || cluster.health?.df?.stats?.num_osds || null;

  // If we have a raw osds array, compute counts from that
  if ((osdUp === null || osdTotal === null) && Array.isArray(cluster.osds) && cluster.osds.length > 0) {
    const total = cluster.osds.length;
    let upCount = 0;
    for (const o of cluster.osds) {
      // common shapes: { up: 1 } or { state: 'up' } or { status: 'up' }
      if (o.up === 1 || (typeof o.state === 'string' && o.state.toLowerCase().includes('up')) || (typeof o.status === 'string' && o.status.toLowerCase().includes('up'))) {
        upCount += 1;
      }
    }
    osdTotal = osdTotal === null ? total : osdTotal;
    osdUp = osdUp === null ? upCount : osdUp;
  }

  // Final fallbacks to zero
  osdUp = Number.isFinite(osdUp) ? osdUp : 0;
  osdTotal = Number.isFinite(osdTotal) ? osdTotal : 0;

  const osdText = `${osdUp} up / ${osdTotal} total`;

  // Get PG count: prefer summary.pg_summary, fallback to health.pg_summary or pools
  let pgNum = 0;
  if (cluster.summary?.pg_summary?.num_pgs) pgNum = cluster.summary.pg_summary.num_pgs;
  else if (cluster.summary?.pg_summary?.pg_num) pgNum = cluster.summary.pg_summary.pg_num;
  else if (cluster.health?.pg_summary?.pg_num) pgNum = cluster.health.pg_summary.pg_num;
  else if (Array.isArray(cluster.pools) && cluster.pools.length > 0) {
    pgNum = cluster.pools.reduce((s, p) => s + (p.pg_num || p.stats?.pg_num || 0), 0);
  }

  // Get capacity values from health.df.stats (normalize shapes)
  const df = cluster.health?.df?.stats || cluster.summary?.df?.stats || {};
  const totalBytes = df.total_bytes || df.total || 0;
  const usedBytes = df.total_used_bytes || df.total_used_raw_bytes || df.total_used || df.used || 0;
  const usedPercent = totalBytes > 0 ? ((usedBytes / totalBytes) * 100).toFixed(2) : 0;
  const usedText = totalBytes > 0 ? `${usedPercent}% (${formatBytes(usedBytes)})` : '0.00% (0 B)';

  // Make entire row clickable to toggle expand. Hide the small caret when expanded per request.
  return (
    <>
      <tr data-cluster-name={name} onClick={() => onToggleExpand(name)} style={{ cursor: 'pointer' }}>
        <td>
          {!isExpanded ? (
            <span style={{ color: '#666' }}>▶</span>
          ) : (
            <span style={{ color: 'transparent' }}>•</span>
          )}
        </td>
        <td>{index}</td>
        <td>
          {dashboardUrl ? (
            <a 
              href={dashboardUrl} 
              target="_blank" 
              rel="noopener noreferrer"
              className="cluster-link" 
              style={{ color: '#25828e', textDecoration: 'underline' }}
              onClick={(e) => e.stopPropagation()}
            >
              {name}
            </a>
          ) : (
            <span className="cluster-link" style={{ color: '#25828e' }}>{name}</span>
          )}
        </td>
        <td style={{ fontSize: '0.85em', color: '#aaa' }}>{fsid}</td>
        <td>
          <span style={{ backgroundColor: '#089949', color: '#fff', padding: '4px 8px', borderRadius: 12, fontWeight: 600, fontSize: 12 }}>Online</span>
        </td>
        <td>{hostsCount}</td>
        <td>{health ? <span className={`status-label ${health_class}`}>{health}</span> : '-'}</td>
        <td>{osdText}</td>
        <td>{pgNum}</td>
        <td>{usedText}</td>
        <td className="actions-cell">
          <button 
            className="btn-icon" 
            onClick={(e) => { e.stopPropagation(); onFixAuth(name, cluster.ips, needsAuth); }} 
            title={needsAuth ? "Set Dashboard Credentials" : "Change Dashboard Password"}
            style={{ marginRight: '8px', color: '#25828e' }}
          >
            🔐
          </button>
          <button className="btn-icon" onClick={(e) => { e.stopPropagation(); onDelete(name); }} title="Delete">
            🗑️
          </button>
        </td>
      </tr>
      {isExpanded && cluster.hosts && cluster.hosts.length > 0 && (
        <tr className="expanded-row">
          <td colSpan="11" style={{ padding: '20px 40px', backgroundColor: '#1a1a1a' }}>
            <h3 style={{ marginBottom: '15px', color: '#fff' }}>Hosts in {name}</h3>
            <table className="data-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>NO.</th>
                  <th>HOSTNAME</th>
                  <th>HOST IP</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {cluster.hosts.map((host, hostIndex) => {
                  return (
                    <tr key={host.hostname}>
                      <td>{hostIndex + 1}</td>
                      <td>{host.hostname}</td>
                      <td>{host.addr}</td>
                      <td>
                        <button 
                          className="btn btn-small" 
                          style={{ backgroundColor: '#dc2626', color: '#fff' }}
                          onClick={(e) => { e.stopPropagation(); handleRemoveHost(name, host.hostname); }}
                        >
                          🗑️ Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </td>
        </tr>
      )}
    </>
  );
};

// Helper function to format bytes
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

// Helper function to handle host removal
function handleRemoveHost(clusterName, hostname) {
  if (confirm(`Remove host "${hostname}" from cluster "${clusterName}"?\n\nThis will drain all services and remove the host.`)) {
    console.log(`Removing host ${hostname} from ${clusterName}`);
    
    // Call ceph-hub rm-host command
    apiFetch('/api/exec/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        command: 'ceph-hub',
        args: ['rm-host', clusterName, hostname],
        timeoutMs: 300000 // 5 minute timeout
      })
    }).then(() => {
      alert(`Host removal initiated for ${hostname}`);
      // Reload page to refresh cluster list
      window.location.reload();
    }).catch(err => {
      alert(`Failed to remove host: ${err.message}`);
    });
  }
}
