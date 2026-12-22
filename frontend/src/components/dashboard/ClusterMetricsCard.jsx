import { apiFetch } from '../../utils/apiFetch.js';
import React, { useState, useEffect } from 'react';
import { 
  Card, 
  CardContent, 
  Typography, 
  Box, 
  Grid, 
  LinearProgress,
  Chip,
  Divider
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import StorageIcon from '@mui/icons-material/Storage';
import SpeedIcon from '@mui/icons-material/Speed';
import TimerIcon from '@mui/icons-material/Timer';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';

const formatBytes = (bytes, decimals = 2) => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

const MetricBox = ({ title, value, subtitle, icon, color }) => {
  const theme = useTheme();
  
  return (
    <Box sx={{ 
      p: 2, 
      border: `1px solid ${theme.palette.divider}`,
      borderRadius: 1,
      backgroundColor: theme.palette.background.paper
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
        {icon}
        <Typography variant="caption" sx={{ ml: 1, color: 'text.secondary' }}>
          {title}
        </Typography>
      </Box>
      <Typography variant="h5" sx={{ color: color || 'primary.main', fontWeight: 600 }}>
        {value}
      </Typography>
      {subtitle && (
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          {subtitle}
        </Typography>
      )}
    </Box>
  );
};

// Use React.memo to prevent unnecessary re-renders
const ClusterMetricsCard = React.memo(({ clusterName }) => {
  const theme = useTheme();
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const response = await apiFetch('/api/metrics/realtime');
        const data = await response.json();
        const clusterMetrics = data.find(m => m.cluster === clusterName);
        setMetrics(clusterMetrics);
      } catch (err) {
        console.error('Error fetching metrics:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchMetrics();
    const interval = setInterval(fetchMetrics, 10000); // Refresh every 10 seconds (reduced from 5)

    return () => clearInterval(interval);
  }, [clusterName]);

  if (loading || !metrics || metrics.status !== 'success') {
    return (
      <Card>
        <CardContent>
          <Typography>Loading metrics...</Typography>
        </CardContent>
      </Card>
    );
  }

  const m = metrics.metrics;
  const usedPercent = m.capacity > 0 ? (m.used_raw / m.capacity * 100).toFixed(2) : 0;

  return (
    <Card elevation={2}>
      <CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Real-time Metrics
          </Typography>
          <Chip 
            label="Live" 
            size="small" 
            color="success" 
            sx={{ animation: 'pulse 2s infinite' }}
          />
        </Box>

        {/* Used Capacity */}
        <Box sx={{ mb: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <StorageIcon sx={{ color: 'primary.main', mr: 1 }} />
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                Used Capacity (RAW)
              </Typography>
            </Box>
            <Typography variant="body2" color="text.secondary">
              {usedPercent}%
            </Typography>
          </Box>
          <LinearProgress 
            variant="determinate" 
            value={parseFloat(usedPercent)} 
            sx={{ height: 8, borderRadius: 1, mb: 1 }}
          />
          <Typography variant="h6" sx={{ color: 'primary.main' }}>
            {formatBytes(m.used_raw)}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            used of {formatBytes(m.capacity)}
          </Typography>
        </Box>

        <Divider sx={{ my: 2 }} />

        {/* IOPS */}
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid item xs={6}>
            <MetricBox
              title="IOPS Reads"
              value={m.iops_read}
              icon={<TrendingUpIcon sx={{ color: 'success.main', fontSize: 20 }} />}
              color="success.main"
            />
          </Grid>
          <Grid item xs={6}>
            <MetricBox
              title="IOPS Writes"
              value={m.iops_write}
              icon={<TrendingDownIcon sx={{ color: 'warning.main', fontSize: 20 }} />}
              color="warning.main"
            />
          </Grid>
        </Grid>

        {/* Client Throughput */}
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid item xs={6}>
            <MetricBox
              title="Read Throughput"
              value={formatBytes(m.throughput_read) + '/s'}
              icon={<SpeedIcon sx={{ color: 'info.main', fontSize: 20 }} />}
              color="info.main"
            />
          </Grid>
          <Grid item xs={6}>
            <MetricBox
              title="Write Throughput"
              value={formatBytes(m.throughput_write) + '/s'}
              icon={<SpeedIcon sx={{ color: 'secondary.main', fontSize: 20 }} />}
              color="secondary.main"
            />
          </Grid>
        </Grid>

        {/* OSD Latencies */}
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid item xs={6}>
            <MetricBox
              title="Apply Latency"
              value={`${m.osd_latency_apply.toFixed(2)} ms`}
              icon={<TimerIcon sx={{ color: 'text.secondary', fontSize: 20 }} />}
            />
          </Grid>
          <Grid item xs={6}>
            <MetricBox
              title="Commit Latency"
              value={`${m.osd_latency_commit.toFixed(2)} ms`}
              icon={<TimerIcon sx={{ color: 'text.secondary', fontSize: 20 }} />}
            />
          </Grid>
        </Grid>

        {/* Recovery Throughput */}
        {m.recovery_rate > 0 && (
          <Box sx={{ 
            p: 2, 
            backgroundColor: theme.palette.mode === 'dark' ? 'rgba(255, 152, 0, 0.1)' : 'rgba(255, 152, 0, 0.05)',
            borderRadius: 1,
            border: `1px solid ${theme.palette.warning.main}`
          }}>
            <Typography variant="caption" sx={{ color: 'warning.main', fontWeight: 600 }}>
              RECOVERY IN PROGRESS
            </Typography>
            <Typography variant="body2" sx={{ mt: 0.5 }}>
              {formatBytes(m.recovery_rate)}/s
            </Typography>
          </Box>
        )}

        <style>
          {`
            @keyframes pulse {
              0%, 100% { opacity: 1; }
              50% { opacity: 0.5; }
            }
          `}
        </style>
      </CardContent>
    </Card>
  );
});

ClusterMetricsCard.displayName = 'ClusterMetricsCard';

export default ClusterMetricsCard;
