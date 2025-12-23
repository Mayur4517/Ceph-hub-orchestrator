import React, { useState } from 'react';
import { Box, Typography, useTheme, Grid, Skeleton, Alert, Button } from '@mui/material';
import { RefreshCcw, ExternalLink } from 'lucide-react';

const GRAFANA_BASE_URL = '/grafana';
const DASHBOARD_UID = 'ceph-multi-full';

// Define specific panels requested by user with optimized heights
const PANELS = [
    { id: 2, title: 'Capacity Utilization', height: '280px', gridSize: { xs: 12, md: 6 } },
    { id: 3, title: 'Total IOPS', height: '320px', gridSize: { xs: 12, md: 6 } },
    { id: 4, title: 'Total Throughput', height: '320px', gridSize: { xs: 12, md: 6 } },
    { id: 5, title: 'Average Latency', height: '320px', gridSize: { xs: 12, md: 6 } },
    { id: 6, title: 'OSD Status Counts', height: '280px', gridSize: { xs: 12, md: 6 } },
    { id: 9, title: 'Top Storage Consumers (Pools)', height: '380px', gridSize: { xs: 12, md: 6 } },
];

const GrafanaPanel = ({ panel, clusterName }) => {
    const theme = useTheme();
    const themeMode = theme.palette.mode;
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState(false);

    // d-solo URL for individual panel, filtered by cluster
    const panelUrl = `${GRAFANA_BASE_URL}/d-solo/${DASHBOARD_UID}/ceph-cluster-overview?orgId=1&panelId=${panel.id}&theme=${themeMode}&refresh=10s&from=now-1h&to=now&var-cluster=${encodeURIComponent(clusterName)}`;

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
                boxShadow: theme.palette.mode === 'dark' ? '0 1px 3px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.1)',
            }}
        >
            {!loaded && !error && (
                <Skeleton variant="rectangular" width="100%" height="100%" animation="wave" />
            )}

            {error ? (
                <Box display="flex" alignItems="center" justifyContent="center" height="100%" flexDirection="column" gap={2}>
                    <Alert severity="error" sx={{ maxWidth: '80%' }}>Failed to load: {panel.title}</Alert>
                    <Button
                        startIcon={<RefreshCcw size={16} />}
                        onClick={() => { setError(false); setLoaded(false); }}
                        size="small"
                        variant="outlined"
                    >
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

export default function GrafanaClusterPanels({ clusterName }) {
    const theme = useTheme();

    if (!clusterName) {
        return (
            <Box sx={{ width: '100%', pt: 2 }}>
                <Alert severity="info">No cluster selected. Please assign a cluster to view metrics.</Alert>
            </Box>
        );
    }

    return (
        <Box sx={{ width: '100%', pt: 2 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                <Box>
                    <Typography variant="h5" fontWeight={700}>
                        Cluster Metrics - {clusterName}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        Real-time performance and capacity monitoring
                    </Typography>
                </Box>
                <Button
                    variant="outlined"
                    endIcon={<ExternalLink size={16} />}
                    href={`${GRAFANA_BASE_URL}/d/${DASHBOARD_UID}/ceph-cluster-overview?var-cluster=${encodeURIComponent(clusterName)}&from=now-1h&to=now`}
                    target="_blank"
                    size="small"
                >
                    Open Full Dashboard
                </Button>
            </Box>

            <Grid container spacing={2}>
                {PANELS.map((panel) => (
                    <Grid item {...panel.gridSize} key={panel.id}>
                        <GrafanaPanel panel={panel} clusterName={clusterName} />
                    </Grid>
                ))}
            </Grid>
        </Box>
    );
}
