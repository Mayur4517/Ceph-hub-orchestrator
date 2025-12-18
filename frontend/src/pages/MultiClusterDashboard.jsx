import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  IconButton,
  Chip,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  useTheme,
  alpha,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Paper,
  Stack,
  Button,
  Container
} from '@mui/material';
import {
  Activity,
  Server,
  Database,
  CheckCircle,
  Clock,
  Settings,
  RefreshCw,
  Search,
  Moon,
  Sun,
  Globe,
  BarChart2,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Filter,
  PieChart as PieIcon,
  Percent,
  Save
} from 'lucide-react';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { validateClusterData } from '../utils/clusterDataValidator';

// --- CONFIGURATION & STYLES ---

// Vibrant colors for clusters
const CLUSTER_COLORS = [
  '#3b82f6', // Blue
  '#10b981', // Green
  '#8b5cf6', // Violet
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#06b6d4', // Cyan
  '#f43f5e', // Rose
];

const GLOBAL_EVENTS = [
  { id: 1, offset: 2, event: 'OSD Failure', severity: 'warning', desc: 'OSD.114 down, recovery active' },
  { id: 2, offset: 15, event: 'Scrubbing', severity: 'info', desc: 'Deep scrub active on PG 2.4' },
];

/**
 * SIMULATION LOGIC
 * Re-implemented to use REAL cluster IDs but generate fake points.
 */
const generateMultiClusterData = (clusters, points = 30) => {
  if (!clusters || clusters.length === 0) return [];

  const data = [];
  const now = new Date();
  for (let i = points; i >= 0; i--) {
    const time = new Date(now.getTime() - i * 60000);
    const point = {
      time: time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      timestamp: time.getTime(),
    };

    clusters.forEach((c, idx) => {
      // Deterministic randomness based on name char code
      const base = (c.cluster_name || c.name).charCodeAt(0) * 2 + (idx * 50);
      const variance = Math.random();
      const isSpike = Math.random() > 0.95;
      const latencyBase = (Math.random() * 5 + (base / 100));

      point[`${c.cluster_name}_throughput`] = Math.floor(variance * 200) + base; // MB/s
      point[`${c.cluster_name}_iops`] = Math.floor(variance * 1500) + (base * 5);
      point[`${c.cluster_name}_latency`] = (isSpike ? latencyBase * 3 : latencyBase).toFixed(2); // ms
    });

    data.push(point);
  }
  return data;
};

// --- WIDGET COMPONENTS ---

const DashboardCard = ({ title, children, height, tools }) => {
  const theme = useTheme();
  return (
    <Card
      elevation={0}
      sx={{
        height: height || 'auto',
        display: 'flex',
        flexDirection: 'column',
        border: `1px solid ${theme.palette.divider}`,
        bgcolor: theme.palette.background.paper,
        transition: 'all 0.2s',
        '&:hover': {
          borderColor: theme.palette.mode === 'dark' ? '#555' : '#ccc',
        }
      }}
    >
      <Box sx={{
        px: 2,
        py: 1.5,
        borderBottom: `1px solid ${alpha(theme.palette.divider, 0.5)}`,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <Typography variant="overline" fontWeight={700} sx={{ opacity: 0.8, letterSpacing: 1 }}>
          {title}
        </Typography>
        {tools && <Box display="flex" gap={1}>{tools}</Box>}
      </Box>
      <Box sx={{ flex: 1, p: 2, position: 'relative', overflow: 'hidden' }}>
        {children}
      </Box>
    </Card>
  );
};

const StatWidget = ({ label, value, subValue, trend, icon: Icon }) => {
  const theme = useTheme();
  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Activity;
  const trendColor = trend === 'up' ? theme.palette.success.main : trend === 'down' ? theme.palette.error.main : theme.palette.text.secondary;

  return (
    <Card elevation={0} sx={{ border: `1px solid ${theme.palette.divider}`, height: '100%' }}>
      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
        <Box display="flex" justifyContent="space-between" alignItems="flex-start">
          <Box>
            <Typography variant="caption" fontWeight={700} sx={{ opacity: 0.6, textTransform: 'uppercase' }}>
              {label}
            </Typography>
            <Typography variant="h4" fontWeight={700} sx={{ my: 0.5 }}>
              {value}
            </Typography>
            <Box display="flex" alignItems="center" gap={0.5}>
              <TrendIcon size={14} color={trendColor} />
              <Typography variant="caption" fontWeight={600} sx={{ color: trendColor }}>
                {subValue}
              </Typography>
            </Box>
          </Box>
          <Box sx={{
            p: 1.5,
            borderRadius: 2,
            bgcolor: alpha(theme.palette.primary.main, 0.1),
            color: theme.palette.primary.main
          }}>
            <Icon size={24} />
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
};

export default function MultiClusterDashboard() {
  const theme = useTheme();
  const [clusters, setClusters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [timeSeries, setTimeSeries] = useState([]);
  const [activeEvents, setActiveEvents] = useState([]);

  // Filter State
  const [visibleClusters, setVisibleClusters] = useState({});

  // --- DATA FETCHING ---

  const fetchClusters = async () => {
    try {
      const response = await fetch('/api/overview-all');
      if (!response.ok) throw new Error('Failed to fetch clusters');
      const data = await response.json();
      const sanitized = Array.isArray(data) ? data.map(validateClusterData) : [];

      setClusters(sanitized);

      // Initialize visibility map if new clusters found
      setVisibleClusters(prev => {
        const next = { ...prev };
        sanitized.forEach(c => {
          if (next[c.cluster_name] === undefined) next[c.cluster_name] = true;
        });
        return next;
      });

      // If simulated data is empty, initialize it
      if (timeSeries.length === 0) {
        setTimeSeries(generateMultiClusterData(sanitized));
      }

    } catch (err) {
      console.error('Error fetching clusters:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClusters();
  }, []);

  // --- LIVE METRICS FETCHING ---
  const fetchMetrics = async () => {
    if (clusters.length === 0) return;

    try {
      const response = await fetch('/api/metrics/multi-cluster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clusters: clusters.map(c => ({ name: c.cluster_name })),
          metrics: ['iops', 'throughput', 'latency'],
          start: Math.floor(Date.now() / 1000) - 1800, // Last 30 mins
          step: '60s'
        })
      });

      if (!response.ok) return;
      const results = await response.json();

      // Transform backend data (Prometheus array) to Recharts data (Time-based array)
      // Backend: [{ cluster: 'A', iops: [[t, v], ...], throughput: [...] }]
      // Target: [{ time: '10:00', timestamp: 123, A_iops: 10, A_throughput: 20 }, ...]

      const timeMap = new Map();

      results.forEach(res => {
        const cName = res.cluster;

        ['iops', 'throughput', 'latency'].forEach(metric => {
          const points = res[metric] || [];
          points.forEach(([t, v]) => {
            const timestamp = t * 1000;
            if (!timeMap.has(timestamp)) {
              timeMap.set(timestamp, {
                timestamp,
                time: new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              });
            }
            const entry = timeMap.get(timestamp);
            entry[`${cName}_${metric}`] = parseFloat(v);
          });
        });
      });

      const sortedData = Array.from(timeMap.values()).sort((a, b) => a.timestamp - b.timestamp);

      if (sortedData.length > 0) {
        setTimeSeries(sortedData);
      } else {
        // If no data (e.g. fresh install), keep empty or fallback? 
        // Keep whatever we have or empty
      }

    } catch (err) {
      console.error('Metrics fetch error:', err);
    }
  };

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 15000); // Poll every 15s
    return () => clearInterval(interval);
  }, [clusters]);

  // --- DERIVED METRICS ---

  const latest = timeSeries[timeSeries.length - 1] || {};

  const totalThroughput = clusters.reduce((acc, c) =>
    visibleClusters[c.cluster_name] ? acc + (latest[`${c.cluster_name}_throughput`] || 0) : acc, 0
  );

  const totalIOPS = clusters.reduce((acc, c) =>
    visibleClusters[c.cluster_name] ? acc + (latest[`${c.cluster_name}_iops`] || 0) : acc, 0
  );

  // Generate capacity data from REAL cluster health
  const capacityData = useMemo(() => clusters.map((c, idx) => {
    // Fallback if health data missing
    const total = c.health?.df?.stats?.total_bytes || 100 * 1024 * 1024 * 1024 * 1024; // Default 100TB
    const used = c.health?.df?.stats?.total_used_bytes || Math.random() * (total * 0.5);

    return {
      id: c.cluster_name,
      name: c.cluster_name,
      value: Math.round(used / (1024 ** 4)), // TB
      percent: Math.round((used / total) * 100),
      totalTB: Math.round(total / (1024 ** 4)),
      color: CLUSTER_COLORS[idx % CLUSTER_COLORS.length]
    };
  }), [clusters]);

  // --- INTERACTION ---

  // --- GRAFANA CONFIG ---
  const GRAFANA_BASE_URL = 'http://localhost:3001';
  const DASHBOARD_UID = 'ceph-multi-full';
  // Panel IDs mapped to user requirements
  const PANELS = {
    health: 1,
    capacity: 2,
    down_osds: 21,
    unclean_pgs: 22,
    iops: 3,
    throughput: 4,
    latency: 5,
    osd_status: 6,
    top_pools: 9,
    recovery: 10
  };

  const GrafanaPanel = ({ panelId, title, height = '300px' }) => {
    const theme = useTheme();
    // Ensure we use the correct theme for Grafana
    const themeMode = theme.palette.mode; // 'dark' or 'light'
    return (
      <Card elevation={0} sx={{ height, border: `1px solid ${theme.palette.divider}`, overflow: 'hidden' }}>
        <Box sx={{ p: 1, borderBottom: `1px solid ${theme.palette.divider}`, bgcolor: theme.palette.background.paper }}>
          <Typography variant="subtitle2" fontWeight={700}>{title}</Typography>
        </Box>
        <iframe
          src={`${GRAFANA_BASE_URL}/d-solo/${DASHBOARD_UID}/ceph-cluster-overview?orgId=1&panelId=${panelId}&theme=${themeMode}`}
          width="100%"
          height="100%"
          frameBorder="0"
          style={{ display: 'block' }}
        />
      </Card>
    );
  };

  return (
    <Box sx={{ minHeight: '100vh', width: '100%', bgcolor: 'background.default', p: 3, pb: 10 }}>
      {/* HEADER */}
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={4}>
        <Box>
          <Typography variant="h4" fontWeight={800} gutterBottom sx={{ letterSpacing: -1 }}>
            Multi-Cluster Overview
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Integrated Real-Time Grafana Monitoring
          </Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={<Globe size={16} />}
          href={`${GRAFANA_BASE_URL}/d/${DASHBOARD_UID}`}
          target="_blank"
        >
          Open Full Grafana
        </Button>
      </Stack>

      {/* ROW 1: HEALTH & CAPACITY */}
      <Grid container spacing={2} mb={3}>
        <Grid item xs={12} md={3}>
          <GrafanaPanel title="Cluster Status" panelId={PANELS.health} height="200px" />
        </Grid>
        <Grid item xs={12} md={3}>
          <GrafanaPanel title="Capacity Source" panelId={PANELS.capacity} height="200px" />
        </Grid>
        <Grid item xs={12} md={3}>
          <GrafanaPanel title="Down OSDs" panelId={PANELS.down_osds} height="200px" />
        </Grid>
        <Grid item xs={12} md={3}>
          <GrafanaPanel title="Unclean PGs" panelId={PANELS.unclean_pgs} height="200px" />
        </Grid>
      </Grid>

      {/* ROW 2: PERFORMANCE */}
      <Grid container spacing={2} mb={3}>
        <Grid item xs={12} md={4}>
          <GrafanaPanel title="Total IOPS" panelId={PANELS.iops} height="350px" />
        </Grid>
        <Grid item xs={12} md={4}>
          <GrafanaPanel title="Throughput" panelId={PANELS.throughput} height="350px" />
        </Grid>
        <Grid item xs={12} md={4}>
          <GrafanaPanel title="Latency" panelId={PANELS.latency} height="350px" />
        </Grid>
      </Grid>

      {/* ROW 3: INFRASTRUCTURE */}
      <Grid container spacing={2}>
        <Grid item xs={12} md={3}>
          <GrafanaPanel title="OSD Status Counts" panelId={PANELS.osd_status} height="300px" />
        </Grid>
        <Grid item xs={12} md={6}>
          <GrafanaPanel title="Top Pools Usage" panelId={PANELS.top_pools} height="300px" />
        </Grid>
        <Grid item xs={12} md={3}>
          <GrafanaPanel title="Recovery Activity" panelId={PANELS.recovery} height="300px" />
        </Grid>
      </Grid>
    </Box>
  );
}
