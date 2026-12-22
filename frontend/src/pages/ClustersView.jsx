import { apiFetch } from '../utils/apiFetch.js';
import React, { useState } from 'react';
import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Chip,
  IconButton,
  Tooltip,
  Alert,
  CircularProgress,
  alpha,
  Stack,
  Collapse,
  Card,
  CardContent,
  Grid,
  useTheme,
  LinearProgress
} from '@mui/material';
import {
  Delete as DeleteIcon,
  Refresh as RefreshIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  CheckCircle as CheckCircleIcon,
  Error as ErrorIcon,
  Warning as WarningIcon,
  Circle as CircleIcon,
  Storage as StorageIcon,
  Computer as ComputerIcon,
  Dashboard as DashboardIcon,
  VpnKey as VpnKeyIcon
} from '@mui/icons-material';
import { DeleteClusterModal } from '../components/clusters/DeleteClusterModal';
import { FixAuthModal } from '../components/clusters/FixAuthModal';
import { useClusters, useDeleteCluster } from '../hooks/useClusterData';

const formatBytes = (bytes) => {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
};

// Calculate cluster status from available data
const getClusterStatus = (cluster) => {
  if (!cluster) return 'offline';
  
  // Check if summary or health exists and has health_status
  const healthStatus = cluster.summary?.health_status || cluster.health?.status;
  
  // If we have health status, cluster is online
  if (healthStatus) return 'online';
  
  // Check if we have any data (hosts, osds, pools)
  const hasData = (cluster.hosts && cluster.hosts.length > 0) ||
                  (cluster.osds && cluster.osds.length > 0) ||
                  (cluster.pools && cluster.pools.length > 0);
  
  if (hasData) return 'online';
  
  // Check if it's an auth error
  if (cluster.summary && typeof cluster.summary === 'object' && 
      (cluster.summary.status || cluster.summary.detail)) {
    return 'auth_failed';
  }
  
  return 'offline';
};

// Extract health status from cluster data
const getHealthStatus = (cluster) => {
  return cluster.summary?.health_status || 
         cluster.health?.status || 
         'N/A';
};

// Extract capacity data
const getCapacity = (cluster) => {
  // Try health.df.stats first
  if (cluster.health?.df?.stats) {
    return {
      total: cluster.health.df.stats.total_bytes || 0,
      used: cluster.health.df.stats.total_used_bytes || 0,
      avail: cluster.health.df.stats.total_avail_bytes || 0
    };
  }
  
  // Fallback to calculating from pools
  if (cluster.pools && Array.isArray(cluster.pools)) {
    const used = cluster.pools.reduce((sum, p) => sum + (p.stats?.bytes_used || 0), 0);
    return {
      total: used * 3, // Rough estimate with replication
      used: used,
      avail: used * 2
    };
  }
  
  return { total: 0, used: 0, avail: 0 };
};

// Extract OSD counts
const getOSDCounts = (cluster) => {
  if (cluster.osds && Array.isArray(cluster.osds)) {
    const up = cluster.osds.filter(osd => osd.up === 1 || osd.up === true).length;
    return {
      total: cluster.osds.length,
      up: up
    };
  }
  
  // Try from summary
  if (cluster.summary) {
    return {
      total: cluster.summary.num_osd || 0,
      up: cluster.summary.osd_up || 0
    };
  }
  
  return { total: 0, up: 0 };
};

// Extract PG count
const getPGCount = (cluster) => {
  return cluster.summary?.num_pg || 0;
};

// Get FSID
const getFSID = (cluster) => {
  // FSID can be in multiple places
  if (cluster.health?.mon_status?.monmap?.fsid) {
    return cluster.health.mon_status.monmap.fsid;
  }
  if (cluster.health?.osd_map?.fsid) {
    return cluster.health.osd_map.fsid;
  }
  return cluster.summary?.fsid || cluster.fsid || 'N/A';
};

// Get pool count
const getPoolCount = (cluster) => {
  if (cluster.pools && Array.isArray(cluster.pools)) {
    return cluster.pools.length;
  }
  return cluster.summary?.num_pool || 0;
};

const StatusChip = ({ status }) => {
  const theme = useTheme();
  
  const statusConfig = {
    online: {
      label: 'Online',
      color: theme.palette.success.main,
      bgColor: alpha(theme.palette.success.main, 0.1),
      icon: <CheckCircleIcon sx={{ fontSize: 16 }} />
    },
    offline: {
      label: 'Offline',
      color: theme.palette.error.main,
      bgColor: alpha(theme.palette.error.main, 0.1),
      icon: <ErrorIcon sx={{ fontSize: 16 }} />
    },
    unreachable: {
      label: 'Unreachable',
      color: theme.palette.error.main,
      bgColor: alpha(theme.palette.error.main, 0.1),
      icon: <ErrorIcon sx={{ fontSize: 16 }} />
    },
    auth_failed: {
      label: 'Auth Failed',
      color: theme.palette.warning.main,
      bgColor: alpha(theme.palette.warning.main, 0.1),
      icon: <WarningIcon sx={{ fontSize: 16 }} />
    }
  };

  const config = statusConfig[status] || statusConfig.unreachable;

  return (
    <Chip
      icon={config.icon}
      label={config.label}
      size="small"
      sx={{
        color: config.color,
        bgcolor: config.bgColor,
        fontWeight: 600,
        border: `1px solid ${alpha(config.color, 0.3)}`,
        '& .MuiChip-icon': {
          color: config.color
        }
      }}
    />
  );
};

const HealthChip = ({ health }) => {
  const theme = useTheme();
  
  const healthConfig = {
    HEALTH_OK: {
      label: 'Healthy',
      color: theme.palette.success.main,
      bgColor: alpha(theme.palette.success.main, 0.1)
    },
    HEALTH_WARN: {
      label: 'Warning',
      color: theme.palette.warning.main,
      bgColor: alpha(theme.palette.warning.main, 0.1)
    },
    HEALTH_ERR: {
      label: 'Error',
      color: theme.palette.error.main,
      bgColor: alpha(theme.palette.error.main, 0.1)
    }
  };

  const config = healthConfig[health] || {
    label: 'Unknown',
    color: theme.palette.text.disabled,
    bgColor: alpha(theme.palette.text.disabled, 0.1)
  };

  return (
    <Chip
      label={config.label}
      size="small"
      sx={{
        color: config.color,
        bgcolor: config.bgColor,
        fontWeight: 600,
        border: `1px solid ${alpha(config.color, 0.3)}`
      }}
    />
  );
};

const HostStatusIndicator = ({ host }) => {
  const theme = useTheme();
  const isDown = host.status === 'down' || host.status === 'offline';
  
  return (
    <Tooltip title={`${host.hostname || host.addr}: ${isDown ? 'Down' : 'Online'}`}>
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
        <CircleIcon 
          sx={{ 
            fontSize: 8,
            color: isDown ? theme.palette.error.main : theme.palette.success.main
          }} 
        />
        <Typography variant="caption" sx={{ color: isDown ? theme.palette.error.main : 'text.secondary' }}>
          {host.hostname || host.addr}
        </Typography>
      </Box>
    </Tooltip>
  );
};

const ClusterRow = ({ cluster, index, onDelete, onFixAuth, isDeleting }) => {
  const [expanded, setExpanded] = useState(false);
  const theme = useTheme();

  const handleToggle = () => setExpanded(!expanded);

  // Extract data using helper functions
  const status = getClusterStatus(cluster);
  const health = getHealthStatus(cluster);
  const fsid = getFSID(cluster);
  const capacity = getCapacity(cluster);
  const osds = getOSDCounts(cluster);
  const pgCount = getPGCount(cluster);
  const poolCount = getPoolCount(cluster);
  
  const hosts = cluster.hosts || [];
  const downHosts = hosts.filter(h => h.status === 'down' || h.status === 'offline');
  const hasDownHosts = downHosts.length > 0;

  return (
    <>
      <TableRow
        hover
        sx={{
          cursor: 'pointer',
          bgcolor: theme.palette.mode === 'dark' ? 'background.paper' : '#fff',
          '&:hover': {
            bgcolor: theme.palette.mode === 'dark' 
              ? alpha(theme.palette.primary.main, 0.08)
              : alpha(theme.palette.primary.main, 0.04)
          },
          '& .MuiTableCell-root': {
            py: 1.5,
            height: '56px'
          }
        }}
      >
        <TableCell sx={{ width: 50, py: 1.5 }}>
          <IconButton size="small" onClick={handleToggle}>
            {expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
          </IconButton>
        </TableCell>
        
        <TableCell sx={{ py: 1.5 }}>
          <Typography variant="body2" fontWeight={600}>
            {index}
          </Typography>
        </TableCell>
        
        <TableCell>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DashboardIcon sx={{ color: theme.palette.primary.main }} />
            {cluster.summary?.mgr_host ? (
              <Typography
                component="a"
                href={cluster.summary.mgr_host}
                target="_blank"
                rel="noopener noreferrer"
                variant="body2"
                fontWeight={600}
                onClick={(e) => e.stopPropagation()}
                sx={{
                  color: theme.palette.primary.main,
                  textDecoration: 'none',
                  '&:hover': {
                    textDecoration: 'underline'
                  }
                }}
              >
                {cluster.cluster_name}
              </Typography>
            ) : (
              <Typography variant="body2" fontWeight={600}>
                {cluster.cluster_name}
              </Typography>
            )}
          </Box>
        </TableCell>
        
        <TableCell>
          <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
            {fsid}
          </Typography>
        </TableCell>
        
        <TableCell>
          <StatusChip status={status} />
        </TableCell>
        
        <TableCell>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Chip
              icon={<ComputerIcon sx={{ fontSize: 16 }} />}
              label={`${hosts.length} host${hosts.length !== 1 ? 's' : ''}`}
              size="small"
              variant="outlined"
              sx={{
                borderColor: hasDownHosts ? theme.palette.error.main : theme.palette.divider,
                color: hasDownHosts ? theme.palette.error.main : 'text.primary'
              }}
            />
            {hasDownHosts && (
              <Tooltip title={`${downHosts.length} host(s) down`}>
                <ErrorIcon sx={{ fontSize: 18, color: theme.palette.error.main }} />
              </Tooltip>
            )}
          </Box>
        </TableCell>
        
        <TableCell>
          <HealthChip health={health} />
        </TableCell>
        
        <TableCell>
          <Chip
            icon={<StorageIcon sx={{ fontSize: 16 }} />}
            label={`${osds.total} / ${osds.up} up`}
            size="small"
            variant="outlined"
          />
        </TableCell>
        
        <TableCell>
          <Typography variant="body2">
            {pgCount}
          </Typography>
        </TableCell>
        
        <TableCell>
          <Box>
            <Typography variant="body2" fontWeight={600}>
              {formatBytes(capacity.used)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              / {formatBytes(capacity.total)}
            </Typography>
          </Box>
        </TableCell>
        
        <TableCell>
          <Stack direction="row" spacing={1}>
            {isDeleting ? (
              <CircularProgress size={20} />
            ) : (
              <>
                <Tooltip title="Change Dashboard Password">
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFixAuth(cluster.cluster_name, cluster.ips || [], false);
                    }}
                    sx={{
                      color: theme.palette.primary.main,
                      '&:hover': {
                        bgcolor: alpha(theme.palette.primary.main, 0.1)
                      }
                    }}
                  >
                    <VpnKeyIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Delete Cluster">
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(cluster.cluster_name);
                    }}
                    sx={{
                      color: theme.palette.error.main,
                      '&:hover': {
                        bgcolor: alpha(theme.palette.error.main, 0.1)
                      }
                    }}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </>
            )}
          </Stack>
        </TableCell>
      </TableRow>

      <TableRow>
        <TableCell colSpan={11} sx={{ py: 0, borderBottom: expanded ? undefined : 0 }}>
          <Collapse in={expanded} timeout="auto" unmountOnExit>
            <Box sx={{ p: 2 }}>
              <Typography variant="subtitle2" fontWeight="bold" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <ComputerIcon fontSize="small" />
                Hosts ({hosts.length})
              </Typography>
              
              {hosts.length > 0 ? (
                <TableContainer component={Paper} elevation={0} sx={{ border: `1px solid ${theme.palette.divider}` }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ bgcolor: theme.palette.mode === 'dark' ? alpha(theme.palette.primary.main, 0.08) : alpha(theme.palette.primary.main, 0.04) }}>
                        <TableCell sx={{ fontWeight: 'bold', width: '80px' }}>NO.</TableCell>
                        <TableCell sx={{ fontWeight: 'bold' }}>HOSTNAME</TableCell>
                        <TableCell sx={{ fontWeight: 'bold' }}>STATUS</TableCell>
                        <TableCell sx={{ fontWeight: 'bold' }}>HOST IP</TableCell>
                        <TableCell sx={{ fontWeight: 'bold', width: '100px' }}>ACTIONS</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {hosts.map((host, idx) => {
                        const hostStatus = host.status || 'online';
                        const isDown = hostStatus === 'down' || hostStatus === 'offline';
                        
                        return (
                          <TableRow 
                            key={idx}
                            hover
                            sx={{
                              '&:hover': {
                                bgcolor: theme.palette.mode === 'dark' 
                                  ? alpha(theme.palette.primary.main, 0.05)
                                  : alpha(theme.palette.primary.main, 0.02)
                              }
                            }}
                          >
                            <TableCell>
                              <Typography variant="body2">{idx + 1}</Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2" fontWeight={500}>
                                {host.hostname || 'N/A'}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Chip
                                icon={
                                  <CircleIcon 
                                    sx={{ 
                                      fontSize: 10,
                                      color: isDown ? theme.palette.error.main : theme.palette.success.main
                                    }} 
                                  />
                                }
                                label={isDown ? 'Down' : 'Online'}
                                size="small"
                                sx={{
                                  bgcolor: isDown 
                                    ? alpha(theme.palette.error.main, 0.1) 
                                    : alpha(theme.palette.success.main, 0.1),
                                  color: isDown ? theme.palette.error.main : theme.palette.success.main,
                                  fontWeight: 600,
                                  border: `1px solid ${alpha(isDown ? theme.palette.error.main : theme.palette.success.main, 0.3)}`
                                }}
                              />
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                                {host.addr || 'N/A'}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Tooltip title="Remove Host">
                                <IconButton
                                  size="small"
                                  sx={{
                                    color: theme.palette.error.main,
                                    '&:hover': {
                                      bgcolor: alpha(theme.palette.error.main, 0.1)
                                    }
                                  }}
                                >
                                  <DeleteIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                  No hosts configured
                </Typography>
              )}
            </Box>
          </Collapse>
        </TableCell>
      </TableRow>
    </>
  );
};

export default function ClustersView() {
  const theme = useTheme();
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [fixAuthModalOpen, setFixAuthModalOpen] = useState(false);
  const [selectedCluster, setSelectedCluster] = useState(null);
  const [selectedClusterIps, setSelectedClusterIps] = useState([]);
  const [isFixingAuth, setIsFixingAuth] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [authSuccess, setAuthSuccess] = useState(null);
  const [deletingClusters, setDeletingClusters] = useState([]);
  const [deleteSuccess, setDeleteSuccess] = useState(null);
  const [deleteError, setDeleteError] = useState(null);

  const { clusters, isLoading, error, refetch } = useClusters(5000);

  const { deleteCluster, isDeleting } = useDeleteCluster(
    (message) => {
      // Success callback
      setDeleteModalOpen(false);
      setDeleteSuccess(message || `Cluster "${selectedCluster}" deleted successfully`);
      setTimeout(() => setDeleteSuccess(null), 5000);
      setDeletingClusters(prev => prev.filter(c => c !== selectedCluster));
      setSelectedCluster(null);
      setDeleteError(null);
      refetch();
    },
    (errorMessage) => {
      // Error callback
      setDeleteError(errorMessage);
      setTimeout(() => setDeleteError(null), 10000);
      setDeletingClusters(prev => prev.filter(c => c !== selectedCluster));
    }
  );

  const handleDeleteClick = (clusterName) => {
    setSelectedCluster(clusterName);
    setDeleteModalOpen(true);
  };

  const handleDeleteConfirm = (cleanDisks = false) => {
    if (selectedCluster) {
      setDeletingClusters(prev => [...prev, selectedCluster]);
      setDeleteModalOpen(false);
      deleteCluster(selectedCluster, cleanDisks);
    }
  };

  const handleFixAuthClick = (clusterName, clusterIps) => {
    setSelectedCluster(clusterName);
    setSelectedClusterIps(clusterIps || []);
    setFixAuthModalOpen(true);
    setAuthError(null);
    setAuthSuccess(null);
  };

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Box
        sx={{
          p: 3,
          bgcolor: theme.palette.mode === 'dark' ? 'background.paper' : '#fff',
          borderBottom: `1px solid ${theme.palette.divider}`
        }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Box>
            <Typography variant="h5" fontWeight="bold" gutterBottom>
              Cluster Management
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Manage and monitor your Ceph clusters
            </Typography>
          </Box>
          <Tooltip title="Refresh">
            <IconButton onClick={refetch} disabled={isLoading}>
              <RefreshIcon />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>

      {/* Content */}
      <Box
        sx={{
          flex: 1,
          p: 3,
          bgcolor: theme.palette.mode === 'dark' ? '#000000' : '#f5f7fa',
          overflow: 'auto'
        }}
      >
        {/* Alerts */}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {deleteSuccess && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {deleteSuccess}
          </Alert>
        )}

        {deleteError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {deleteError}
          </Alert>
        )}

        {authSuccess && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {authSuccess}
          </Alert>
        )}

        {authError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {authError}
          </Alert>
        )}

        {/* Table */}
        <TableContainer
          component={Paper}
          elevation={0}
          sx={{
            bgcolor: theme.palette.mode === 'dark' ? 'background.paper' : '#fff',
            borderRadius: 2,
            border: `1px solid ${theme.palette.divider}`
          }}
        >
          {isLoading && clusters.length === 0 ? (
            <Box sx={{ p: 4, textAlign: 'center' }}>
              <CircularProgress />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                Loading clusters...
              </Typography>
            </Box>
          ) : clusters.length === 0 ? (
            <Box sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                No clusters found
              </Typography>
            </Box>
          ) : (
            <Table>
              <TableHead>
                <TableRow
                  sx={{
                    bgcolor: theme.palette.mode === 'dark'
                      ? alpha(theme.palette.primary.main, 0.08)
                      : alpha(theme.palette.primary.main, 0.04),
                    '& .MuiTableCell-root': {
                      py: 1.5,
                      height: '48px'
                    }
                  }}
                >
                  <TableCell sx={{ width: 50, py: 1.5 }} />
                  <TableCell sx={{ py: 1.5 }}>
                    <Typography variant="caption" fontWeight="bold" color="text.secondary">
                      NO.
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ py: 1.5 }}>
                    <Typography variant="caption" fontWeight="bold" color="text.secondary">
                      CLUSTER NAME
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ py: 1.5 }}>
                    <Typography variant="caption" fontWeight="bold" color="text.secondary">
                      FSID
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ py: 1.5 }}>
                    <Typography variant="caption" fontWeight="bold" color="text.secondary">
                      STATUS
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ py: 1.5 }}>
                    <Typography variant="caption" fontWeight="bold" color="text.secondary">
                      HOSTS
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ py: 1.5 }}>
                    <Typography variant="caption" fontWeight="bold" color="text.secondary">
                      HEALTH
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ py: 1.5 }}>
                    <Typography variant="caption" fontWeight="bold" color="text.secondary">
                      OSDS
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ py: 1.5 }}>
                    <Typography variant="caption" fontWeight="bold" color="text.secondary">
                      PGS
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ py: 1.5 }}>
                    <Typography variant="caption" fontWeight="bold" color="text.secondary">
                      CAPACITY
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ py: 1.5 }}>
                    <Typography variant="caption" fontWeight="bold" color="text.secondary">
                      ACTIONS
                    </Typography>
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {clusters.map((cluster, index) => (
                  <ClusterRow
                    key={cluster.cluster_name}
                    cluster={cluster}
                    index={index + 1}
                    onDelete={handleDeleteClick}
                    onFixAuth={handleFixAuthClick}
                    isDeleting={deletingClusters.includes(cluster.cluster_name)}
                  />
                ))}
              </TableBody>
            </Table>
          )}
        </TableContainer>
      </Box>

      {/* Modals */}
      <DeleteClusterModal
        isOpen={deleteModalOpen}
        clusterName={selectedCluster}
        onConfirm={handleDeleteConfirm}
        onCancel={() => {
          setDeleteModalOpen(false);
          setSelectedCluster(null);
        }}
        isDeleting={isDeleting}
      />

      <FixAuthModal
        isOpen={fixAuthModalOpen}
        clusterName={selectedCluster}
        clusterIps={selectedClusterIps}
        onConfirm={async (username, password) => {
          setIsFixingAuth(true);
          setAuthError(null);
          setAuthSuccess(null);
          try {
            const response = await apiFetch('/api/clusters/fix-auth', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ clusterName: selectedCluster, username, password })
            });
            
            const data = await response.json();
            
            if (!response.ok) {
              throw new Error(data.error || data.details || 'Failed to update password');
            }
            
            // Success!
            setAuthSuccess(`Password updated successfully for cluster "${selectedCluster}". Authentication tokens refreshed.`);
            setFixAuthModalOpen(false);
            setSelectedCluster(null);
            
            // Clear success message after 5 seconds
            setTimeout(() => setAuthSuccess(null), 5000);
            
            // Refresh cluster data to show updated status
            refetch();
          } catch (err) {
            console.error('Password change error:', err);
            setAuthError(err.message || 'Failed to update password. Please try again.');
          } finally {
            setIsFixingAuth(false);
          }
        }}
        onCancel={() => {
          setFixAuthModalOpen(false);
          setSelectedCluster(null);
          setAuthError(null);
          setAuthSuccess(null);
        }}
        isFixing={isFixingAuth}
      />
    </Box>
  );
}
