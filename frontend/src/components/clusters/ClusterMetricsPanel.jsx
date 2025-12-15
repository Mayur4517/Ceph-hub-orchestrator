import React from 'react';
import { Box, Grid, Card, CardContent, Typography, LinearProgress, Chip } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import StorageIcon from '@mui/icons-material/Storage';
import SpeedIcon from '@mui/icons-material/Speed';
import TimerIcon from '@mui/icons-material/Timer';
import SyncIcon from '@mui/icons-material/Sync';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';

// Format bytes to human readable
const formatBytes = (bytes, decimals = 2) => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

export default function ClusterMetricsPanel({ cluster, metrics }) {
  const theme = useTheme();

  if (!metrics || metrics.status !== 'success') {
    return (
      <Box sx={{ p: 2 }}>
        <Typography color="text.secondary">
          {metrics?.error || 'Metrics unavailable'}
        </Typography>
      </Box>
    );
  }

  const m = metrics.metrics;
  const usedPercent = m.capacity > 0 ? (m.used_raw / m.capacity) * 100 : 0;

  return (
    <Grid container spacing={2} sx={{ p: 2 }}>
      {/* Used Capacity (RAW) */}
      <Grid item xs={12} md={6} lg={3}>
        <Card variant="outlined">
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <StorageIcon sx={{ mr: 1, color: theme.palette.primary.main }} />
              <Typography variant="subtitle2" color="text.secondary">
                Used Capacity (RAW)
              </Typography>
            </Box>
            <Typography variant="h4" sx={{ mb: 1 }}>
              {formatBytes(m.used_raw)}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              used of {formatBytes(m.capacity)}
            </Typography>
            <LinearProgress 
              variant="determinate" 
              value={usedPercent} 
              sx={{ 
                height: 8, 
                borderRadius: 4,
                backgroundColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
                '& .MuiLinearProgress-bar': {
                  backgroundColor: usedPercent > 80 ? '#f44336' : usedPercent > 60 ? '#ff9800' : '#4caf50'
                }
              }} 
            />
            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
              {usedPercent.toFixed(1)}% utilized
            </Typography>
          </CardContent>
        </Card>
      </Grid>

      {/* IOPS */}
      <Grid item xs={12} md={6} lg={3}>
        <Card variant="outlined">
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <SpeedIcon sx={{ mr: 1, color: theme.palette.info.main }} />
              <Typography variant="subtitle2" color="text.secondary">
                IOPS
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Box>
                <Typography variant="body2" color="text.secondary">
                  Reads:
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <TrendingUpIcon sx={{ fontSize: 18, mr: 0.5, color: '#2196f3' }} />
                  <Typography variant="h5">
                    {m.iops_read || 0}
                  </Typography>
                </Box>
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary">
                  Writes:
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <TrendingDownIcon sx={{ fontSize: 18, mr: 0.5, color: '#ff9800' }} />
                  <Typography variant="h5">
                    {m.iops_write || 0}
                  </Typography>
                </Box>
              </Box>
            </Box>
            <Typography variant="caption" color="text.secondary">
              Operations per second
            </Typography>
          </CardContent>
        </Card>
      </Grid>

      {/* OSD Latencies */}
      <Grid item xs={12} md={6} lg={3}>
        <Card variant="outlined">
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <TimerIcon sx={{ mr: 1, color: theme.palette.warning.main }} />
              <Typography variant="subtitle2" color="text.secondary">
                OSD Latencies
              </Typography>
            </Box>
            <Box sx={{ mb: 1 }}>
              <Typography variant="body2" color="text.secondary">
                Apply:
              </Typography>
              <Typography variant="h5">
                {m.osd_latency_apply?.toFixed(2) || 0} ms
              </Typography>
            </Box>
            <Box>
              <Typography variant="body2" color="text.secondary">
                Commit:
              </Typography>
              <Typography variant="h5">
                {m.osd_latency_commit?.toFixed(2) || 0} ms
              </Typography>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      {/* Client Throughput */}
      <Grid item xs={12} md={6} lg={3}>
        <Card variant="outlined">
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
              <SyncIcon sx={{ mr: 1, color: theme.palette.success.main }} />
              <Typography variant="subtitle2" color="text.secondary">
                Client Throughput
              </Typography>
            </Box>
            <Box sx={{ mb: 1 }}>
              <Typography variant="body2" color="text.secondary">
                Reads:
              </Typography>
              <Typography variant="h6">
                {formatBytes(m.throughput_read || 0)}/s
              </Typography>
            </Box>
            <Box sx={{ mb: 1 }}>
              <Typography variant="body2" color="text.secondary">
                Writes:
              </Typography>
              <Typography variant="h6">
                {formatBytes(m.throughput_write || 0)}/s
              </Typography>
            </Box>
            <Box sx={{ mt: 2, pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
              <Typography variant="body2" color="text.secondary">
                Recovery Throughput:
              </Typography>
              <Typography variant="body1" fontWeight="medium">
                {formatBytes(m.recovery_rate || 0)}/s
              </Typography>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      {/* Data Source Indicator */}
      <Grid item xs={12}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
          <Chip 
            label="Real-time from Prometheus + Ceph API" 
            size="small" 
            color="success"
            icon={<SpeedIcon />}
          />
        </Box>
      </Grid>
    </Grid>
  );
}
