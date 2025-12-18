import React from 'react';
import { Box, Card, Typography, Grid } from '@mui/material';
import { VerifiedUser as ShieldCheckIcon } from '@mui/icons-material';

const ClusterHealth = ({ health = {} }) => {
    const {
        status = 'Unknown',
        uptime = '0%',
        osds = '0/0',
        pgs = 'Unknown',
        latency = '0ms'
    } = health;

    return (
        <Card sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                <Box
                    sx={{
                        p: 1,
                        bgcolor: status === 'Healthy' ? 'success.light' : 'grey.100',
                        borderRadius: '50%',
                        border: '1px solid',
                        borderColor: status === 'Healthy' ? 'success.light' : 'grey.300',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <ShieldCheckIcon sx={{ color: status === 'Healthy' ? 'success.main' : 'grey.500', fontSize: 24 }} />
                </Box>
                <Box sx={{ flex: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                        <Typography variant="h6" fontWeight={600}>
                            Cluster {status}
                        </Typography>
                        <Box
                            sx={{
                                bgcolor: 'success.light',
                                color: 'success.main',
                                px: 1.5,
                                py: 0.5,
                                borderRadius: 10,
                                border: '1px solid',
                                borderColor: 'success.light',
                            }}
                        >
                            <Typography variant="caption" fontWeight={600}>
                                {uptime} Uptime
                            </Typography>
                        </Box>
                    </Box>
                    <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>
                        {status === 'Healthy' ? 'All monitors are in quorum. OSDs are active and clean.' : 'Cluster status is currently unknown.'}
                    </Typography>

                    <Grid container spacing={3} sx={{ pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
                        <Grid item xs={4}>
                            <Typography variant="caption" color="textSecondary" fontWeight={600} sx={{ textTransform: 'uppercase', display: 'block', mb: 0.5 }}>
                                OSD Status
                            </Typography>
                            <Typography variant="body1" fontWeight={600} sx={{ fontFamily: 'monospace' }}>
                                {osds}
                            </Typography>
                        </Grid>
                        <Grid item xs={4}>
                            <Typography variant="caption" color="textSecondary" fontWeight={600} sx={{ textTransform: 'uppercase', display: 'block', mb: 0.5 }}>
                                PG State
                            </Typography>
                            <Typography variant="body1" fontWeight={600} sx={{ fontFamily: 'monospace' }}>
                                {pgs}
                            </Typography>
                        </Grid>
                        <Grid item xs={4}>
                            <Typography variant="caption" color="textSecondary" fontWeight={600} sx={{ textTransform: 'uppercase', display: 'block', mb: 0.5 }}>
                                Latency
                            </Typography>
                            <Typography variant="body1" fontWeight={600} sx={{ fontFamily: 'monospace' }}>
                                {latency}
                            </Typography>
                        </Grid>
                    </Grid>
                </Box>
            </Box>
        </Card>
    );
};

export default ClusterHealth;
