import { apiFetch } from '../../utils/apiFetch.js';
import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Select,
  MenuItem,
  FormControl,
  Grid,
  useTheme,
  alpha
} from '@mui/material';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';

const formatBytes = (bytes, decimals = 2) => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

const CLUSTER_COLORS = {
  0: '#25828e',
  1: '#089949',
  2: '#d97706',
  3: '#3b82f6',
  4: '#8b5cf6',
  5: '#ec4899'
};

export default function ClusterUtilizationCharts() {
  const theme = useTheme();
  const [timeRange, setTimeRange] = useState('1h');
  const [timeSeriesData, setTimeSeriesData] = useState([]);
  const [clusters, setClusters] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await apiFetch(`/api/metrics/timeseries?timeRange=${timeRange}`);
        const data = await response.json();
        
        // Get unique cluster names
        const clusterNames = data.filter(d => d.status === 'success').map(d => d.cluster);
        setClusters(clusterNames);
        
        // Build time series by combining all cluster data points
        const now = Date.now();
        
        // Get or initialize existing time series
        setTimeSeriesData(prev => {
          const newPoint = {
            time: new Date().toLocaleTimeString(),
            timestamp: now
          };
          
          // Add data for each cluster
          data.forEach(clusterData => {
            if (clusterData.status === 'success') {
              const clusterName = clusterData.cluster;
              newPoint[`${clusterName}_capacity`] = clusterData.data.capacity / (1024 ** 3); // GB
              newPoint[`${clusterName}_used`] = clusterData.data.used / (1024 ** 3); // GB
              newPoint[`${clusterName}_iops_read`] = clusterData.data.iops_read;
              newPoint[`${clusterName}_iops_write`] = clusterData.data.iops_write;
              newPoint[`${clusterName}_throughput_read`] = clusterData.data.throughput_read / 1024; // KiB/s
              newPoint[`${clusterName}_throughput_write`] = clusterData.data.throughput_write / 1024; // KiB/s
              newPoint[`${clusterName}_latency_apply`] = clusterData.data.osd_latency_apply;
              newPoint[`${clusterName}_latency_commit`] = clusterData.data.osd_latency_commit;
            }
          });
          
          // Keep last 120 points (1 hour at 30s intervals)
          const maxPoints = timeRange === '24h' ? 2880 : timeRange === '6h' ? 720 : 120;
          return [...prev, newPoint].slice(-maxPoints);
        });
      } catch (err) {
        console.error('Error fetching timeseries:', err);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, [timeRange]);

  // Custom tooltip
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <Box sx={{
          bgcolor: alpha(theme.palette.background.paper, 0.95),
          border: `1px solid ${theme.palette.divider}`,
          borderRadius: 1,
          p: 1.5,
          boxShadow: 3
        }}>
          <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
            {label}
          </Typography>
          {payload.map((entry, index) => (
            <Typography key={index} variant="caption" sx={{ color: entry.color, display: 'block' }}>
              {entry.name}: {entry.value.toFixed(2)}
            </Typography>
          ))}
        </Box>
      );
    }
    return null;
  };

  return (
    <Card elevation={2}>
      <CardContent>
        {/* Header */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Cluster Utilization
          </Typography>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <Select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              sx={{ bgcolor: theme.palette.background.default }}
            >
              <MenuItem value="5m">Last 5 min</MenuItem>
              <MenuItem value="15m">Last 15 min</MenuItem>
              <MenuItem value="1h">Last 1 hour</MenuItem>
              <MenuItem value="6h">Last 6 hours</MenuItem>
              <MenuItem value="24h">Last 24 hours</MenuItem>
            </Select>
          </FormControl>
        </Box>

        {/* 2x2 Grid of Charts */}
        <Grid container spacing={3}>
          {/* Chart 1: Used Capacity (RAW) */}
          <Grid item xs={6} sm={6} md={6} lg={6} xl={6}>
            <Box>
              <Box sx={{ mb: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  Used Capacity (RAW)
                </Typography>
                {clusters.map((cluster, idx) => {
                  const latest = timeSeriesData[timeSeriesData.length - 1];
                  const used = latest ? latest[`${cluster}_used`] : 0;
                  const capacity = latest ? latest[`${cluster}_capacity`] : 0;
                  return (
                    <Typography key={cluster} variant="caption" sx={{ color: CLUSTER_COLORS[idx], display: 'block' }}>
                      {cluster}: {used.toFixed(2)} GiB used of {capacity.toFixed(2)} GiB
                    </Typography>
                  );
                })}
              </Box>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={timeSeriesData}>
                  <defs>
                    {clusters.map((cluster, idx) => (
                      <linearGradient key={cluster} id={`colorUsed${idx}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={CLUSTER_COLORS[idx]} stopOpacity={0.3}/>
                        <stop offset="95%" stopColor={CLUSTER_COLORS[idx]} stopOpacity={0}/>
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
                  <XAxis 
                    dataKey="time" 
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    stroke={theme.palette.divider}
                  />
                  <YAxis 
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    stroke={theme.palette.divider}
                    label={{ value: 'GiB', angle: -90, position: 'insideLeft', style: { fontSize: 11 } }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  {clusters.map((cluster, idx) => (
                    <Area
                      key={cluster}
                      type="monotone"
                      dataKey={`${cluster}_used`}
                      name={cluster}
                      stroke={CLUSTER_COLORS[idx]}
                      fillOpacity={1}
                      fill={`url(#colorUsed${idx})`}
                      strokeWidth={2}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </Box>
          </Grid>

          {/* Chart 2: IOPS */}
          <Grid item xs={6} sm={6} md={6} lg={6} xl={6}>
            <Box>
              <Box sx={{ mb: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  IOPS
                </Typography>
                {clusters.map((cluster, idx) => {
                  const latest = timeSeriesData[timeSeriesData.length - 1];
                  const reads = latest ? latest[`${cluster}_iops_read`] : 0;
                  const writes = latest ? latest[`${cluster}_iops_write`] : 0;
                  return (
                    <Typography key={cluster} variant="caption" sx={{ color: CLUSTER_COLORS[idx], display: 'block' }}>
                      {cluster}: Reads: {reads} | Writes: {writes}
                    </Typography>
                  );
                })}
              </Box>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={timeSeriesData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
                  <XAxis 
                    dataKey="time" 
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    stroke={theme.palette.divider}
                  />
                  <YAxis 
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    stroke={theme.palette.divider}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  {clusters.map((cluster, idx) => (
                    <React.Fragment key={cluster}>
                      <Line
                        type="monotone"
                        dataKey={`${cluster}_iops_read`}
                        name={`${cluster} Reads`}
                        stroke={CLUSTER_COLORS[idx]}
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey={`${cluster}_iops_write`}
                        name={`${cluster} Writes`}
                        stroke={CLUSTER_COLORS[idx]}
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        dot={false}
                      />
                    </React.Fragment>
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </Grid>

          {/* Chart 3: OSD Latencies */}
          <Grid item xs={6} sm={6} md={6} lg={6} xl={6}>
            <Box>
              <Box sx={{ mb: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  OSD Latencies
                </Typography>
                {clusters.map((cluster, idx) => {
                  const latest = timeSeriesData[timeSeriesData.length - 1];
                  const apply = latest ? latest[`${cluster}_latency_apply`] : 0;
                  const commit = latest ? latest[`${cluster}_latency_commit`] : 0;
                  return (
                    <Typography key={cluster} variant="caption" sx={{ color: CLUSTER_COLORS[idx], display: 'block' }}>
                      {cluster}: Apply: {apply.toFixed(2)} ms | Commit: {commit.toFixed(2)} ms
                    </Typography>
                  );
                })}
              </Box>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={timeSeriesData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
                  <XAxis 
                    dataKey="time" 
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    stroke={theme.palette.divider}
                  />
                  <YAxis 
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    stroke={theme.palette.divider}
                    label={{ value: 'ms', angle: -90, position: 'insideLeft', style: { fontSize: 11 } }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  {clusters.map((cluster, idx) => (
                    <React.Fragment key={cluster}>
                      <Line
                        type="monotone"
                        dataKey={`${cluster}_latency_apply`}
                        name={`${cluster} Apply`}
                        stroke={CLUSTER_COLORS[idx]}
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey={`${cluster}_latency_commit`}
                        name={`${cluster} Commit`}
                        stroke={CLUSTER_COLORS[idx]}
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        dot={false}
                      />
                    </React.Fragment>
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </Grid>

          {/* Chart 4: Client Throughput */}
          <Grid item xs={6} sm={6} md={6} lg={6} xl={6}>
            <Box>
              <Box sx={{ mb: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  Client Throughput
                </Typography>
                {clusters.map((cluster, idx) => {
                  const latest = timeSeriesData[timeSeriesData.length - 1];
                  const reads = latest ? latest[`${cluster}_throughput_read`] : 0;
                  const writes = latest ? latest[`${cluster}_throughput_write`] : 0;
                  return (
                    <Typography key={cluster} variant="caption" sx={{ color: CLUSTER_COLORS[idx], display: 'block' }}>
                      {cluster}: Reads: {reads.toFixed(2)} KiB/s | Writes: {writes.toFixed(2)} KiB/s
                    </Typography>
                  );
                })}
              </Box>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={timeSeriesData}>
                  <defs>
                    {clusters.map((cluster, idx) => (
                      <React.Fragment key={cluster}>
                        <linearGradient id={`colorThroughputRead${idx}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={CLUSTER_COLORS[idx]} stopOpacity={0.3}/>
                          <stop offset="95%" stopColor={CLUSTER_COLORS[idx]} stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id={`colorThroughputWrite${idx}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={CLUSTER_COLORS[idx]} stopOpacity={0.2}/>
                          <stop offset="95%" stopColor={CLUSTER_COLORS[idx]} stopOpacity={0}/>
                        </linearGradient>
                      </React.Fragment>
                    ))}
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
                  <XAxis 
                    dataKey="time" 
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    stroke={theme.palette.divider}
                  />
                  <YAxis 
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    stroke={theme.palette.divider}
                    label={{ value: 'KiB/s', angle: -90, position: 'insideLeft', style: { fontSize: 11 } }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  {clusters.map((cluster, idx) => (
                    <React.Fragment key={cluster}>
                      <Area
                        type="monotone"
                        dataKey={`${cluster}_throughput_read`}
                        name={`${cluster} Reads`}
                        stroke={CLUSTER_COLORS[idx]}
                        fillOpacity={1}
                        fill={`url(#colorThroughputRead${idx})`}
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey={`${cluster}_throughput_write`}
                        name={`${cluster} Writes`}
                        stroke={CLUSTER_COLORS[idx]}
                        fillOpacity={1}
                        fill={`url(#colorThroughputWrite${idx})`}
                        strokeWidth={2}
                        strokeDasharray="5 5"
                      />
                    </React.Fragment>
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </Box>
          </Grid>
        </Grid>
      </CardContent>
    </Card>
  );
}
