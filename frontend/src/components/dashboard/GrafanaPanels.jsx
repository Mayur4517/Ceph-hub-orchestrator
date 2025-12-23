import React, { useState } from 'react';
import { Box, Typography, useTheme, Grid, Skeleton, Alert, Button } from '@mui/material';
import { RefreshCcw, ExternalLink } from 'lucide-react';

const GRAFANA_BASE_URL = '/grafana';
const DASHBOARD_UID = 'ceph-multi-full';

// Define individual panels to embed (Cluster Health Status removed per user request)
const PANELS = [
  { id: 2, title: 'Capacity Utilization', height: '300px' },
  { id: 3, title: 'Total IOPS', height: '350px' },
  { id: 4, title: 'Total Throughput', height: '350px' },
  { id: 5, title: 'Average Latency', height: '350px' },
  { id: 6, title: 'OSD Status Counts', height: '300px' },
  { id: 9, title: 'Top Storage Consumers', height: '400px' },
];

const GrafanaPanel = ({ panel }) => {
  const theme = useTheme();
  const themeMode = theme.palette.mode;
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  // d-solo URL for individual panel
  const panelUrl = `${GRAFANA_BASE_URL}/d-solo/${DASHBOARD_UID}/ceph-cluster-overview?orgId=1&panelId=${panel.id}&theme=${themeMode}&refresh=10s&from=now-1h&to=now&var-cluster=All`;

  return (
    <Box
      sx={{
        height: panel.height,
        width: '750px',
        position: 'relative',
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 1,
        overflow: 'hidden',
        bgcolor: theme.palette.background.paper,
      }}
    >
      {!loaded && !error && (
        <Skeleton variant="rectangular" width="100%" height="100%" animation="wave" />
      )}

      {error ? (
        <Box display="flex" alignItems="center" justifyContent="center" height="100%" flexDirection="column" gap={2}>
          <Alert severity="error">Failed to load panel: {panel.title}</Alert>
          <Button startIcon={<RefreshCcw />} onClick={() => { setError(false); setLoaded(false); }}>
            Retry
          </Button>
        </Box>
      ) : (
        <iframe
          src={panelUrl}
          width="100%"
          height="100%"
          frameBorder="0"
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
          style={{ display: loaded ? 'block' : 'none', border: 'none' }}
          title={panel.title}
        />
      )}
    </Box>
  );
};

export default function GrafanaPanels() {
  return (
    <Box sx={{ width: '100%', pt: 2 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h5" fontWeight={700}>
          Cluster Metrics
        </Typography>
        <Button
          variant="outlined"
          endIcon={<ExternalLink size={16} />}
          href={`${GRAFANA_BASE_URL}/d/${DASHBOARD_UID}/ceph-cluster-overview?var-cluster=All&from=now-1h&to=now`}
          target="_blank"
        >
          Open Full Dashboard
        </Button>
      </Box>

      <Grid container spacing={3}>
        {PANELS.map((panel) => (
          <Grid item xs={12} key={panel.id}>
            <GrafanaPanel panel={panel} />
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
