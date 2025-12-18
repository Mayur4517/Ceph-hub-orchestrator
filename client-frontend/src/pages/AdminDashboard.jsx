import React, { useState } from 'react';
import {
    Box,
    Typography,
    Button,
    Grid,
    Card,
    LinearProgress,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    Avatar,
    Select,
    MenuItem,
    Chip,
    Dialog,
    DialogContent,
    IconButton,
    Divider,
    Stack,
    alpha,
    useTheme
} from '@mui/material';
import {
    Storage as DatabaseIcon,
    Dns as ServerIcon,
    SdStorage as HardDriveIcon,
    Logout as LogOutIcon,
    Person as UsersIcon,
    CheckCircle as CheckCircleIcon,
    AccessTime as ClockIcon,
    Close as CloseIcon,
    Memory as MemoryIcon,
    Speed as SpeedIcon,
    PieChart as PieChartIcon
} from '@mui/icons-material';

// Helper for formatting bytes
const formatBytes = (bytes, decimals = 2) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

const ClusterDetailsDialog = ({ open, onClose, cluster }) => {
    const theme = useTheme();
    if (!cluster) return null;

    const StatBox = ({ label, value, icon: Icon, color }) => (
        <Paper
            elevation={0}
            sx={{
                p: 2,
                bgcolor: alpha(color, 0.1),
                border: `1px solid ${alpha(color, 0.2)}`,
                borderRadius: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 2
            }}
        >
            <Box sx={{ p: 1, bgcolor: 'background.paper', borderRadius: '50%', color: color, boxShadow: 1 }}>
                <Icon />
            </Box>
            <Box>
                <Typography variant="caption" color="text.secondary" fontWeight={600} textTransform="uppercase">{label}</Typography>
                <Typography variant="h6" fontWeight={700}>{value}</Typography>
            </Box>
        </Paper>
    );

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="md"
            fullWidth
            PaperProps={{
                sx: {
                    borderRadius: 3,
                    backgroundImage: 'none',
                    bgcolor: 'background.paper'
                }
            }}
        >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 3, borderBottom: '1px solid', borderColor: 'divider' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Box sx={{ p: 1.5, bgcolor: 'primary.main', borderRadius: 2, color: 'white', boxShadow: 4 }}>
                        <DatabaseIcon />
                    </Box>
                    <Box>
                        <Typography variant="h5" fontWeight={700}>{cluster.name}</Typography>
                        <Stack direction="row" spacing={1} alignItems="center">
                            <Chip
                                label={cluster.status}
                                size="small"
                                color={cluster.status === 'Healthy' ? 'success' : 'warning'}
                                sx={{ fontWeight: 700, borderRadius: 1 }}
                            />
                            <Typography variant="caption" color="text.secondary" fontFamily="monospace">{cluster.id}</Typography>
                        </Stack>
                    </Box>
                </Box>
                <IconButton onClick={onClose} sx={{ bgcolor: 'grey.100', '&:hover': { bgcolor: 'grey.200' } }}>
                    <CloseIcon />
                </IconButton>
            </Box>

            <DialogContent sx={{ p: 3 }}>
                <Grid container spacing={3}>
                    {/* Key Metrics */}
                    <Grid item xs={12} md={6}>
                        <StatBox
                            label="Total Capacity"
                            value={formatBytes(cluster.rawCapacity)}
                            icon={HardDriveIcon}
                            color={theme.palette.primary.main}
                        />
                    </Grid>
                    <Grid item xs={12} md={6}>
                        <StatBox
                            label="Used Capacity"
                            value={formatBytes(cluster.rawUsed)}
                            icon={PieChartIcon}
                            color={theme.palette.warning.main}
                        />
                    </Grid>
                    <Grid item xs={12} md={4}>
                        <StatBox
                            label="Total OSDs"
                            value={cluster.osds.length}
                            icon={ServerIcon}
                            color={theme.palette.info.main}
                        />
                    </Grid>
                    <Grid item xs={12} md={4}>
                        <StatBox
                            label="Active Pools"
                            value={cluster.pools.length}
                            icon={DatabaseIcon}
                            color={theme.palette.success.main}
                        />
                    </Grid>
                    <Grid item xs={12} md={4}>
                        <StatBox
                            label="Hosts"
                            value={cluster.hosts.length}
                            icon={MemoryIcon}
                            color={theme.palette.secondary.main}
                        />
                    </Grid>

                    {/* Detailed Lists */}
                    <Grid item xs={12}>
                        <Typography variant="h6" fontWeight={700} gutterBottom sx={{ mt: 2 }}>
                            Storage Pools
                        </Typography>
                        <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                            <Table size="small">
                                <TableHead sx={{ bgcolor: 'grey.50' }}>
                                    <TableRow>
                                        <TableCell sx={{ fontWeight: 600 }}>Pool Name</TableCell>
                                        <TableCell sx={{ fontWeight: 600 }}>ID</TableCell>
                                        <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
                                        <TableCell sx={{ fontWeight: 600 }}>Replicas</TableCell>
                                        <TableCell sx={{ fontWeight: 600 }}>Application</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {cluster.pools.length > 0 ? cluster.pools.map((pool) => (
                                        <TableRow key={pool.pool_name} hover>
                                            <TableCell sx={{ fontWeight: 500 }}>{pool.pool_name}</TableCell>
                                            <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{pool.pool}</TableCell>
                                            <TableCell>{pool.type}</TableCell>
                                            <TableCell>{pool.size}</TableCell>
                                            <TableCell>
                                                {pool.application_metadata ? Object.keys(pool.application_metadata).join(', ') : '-'}
                                            </TableCell>
                                        </TableRow>
                                    )) : (
                                        <TableRow>
                                            <TableCell colSpan={5} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                                                No pools found
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Grid>

                    <Grid item xs={12}>
                        <Typography variant="h6" fontWeight={700} gutterBottom sx={{ mt: 2 }}>
                            Hosts
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                            {cluster.hosts.length > 0 ? cluster.hosts.map((host) => (
                                <Paper
                                    key={host.hostname}
                                    elevation={0}
                                    sx={{
                                        p: 2,
                                        border: '1px solid',
                                        borderColor: 'divider',
                                        borderRadius: 2,
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 1.5,
                                        minWidth: 200
                                    }}
                                >
                                    <ServerIcon color="action" />
                                    <Box>
                                        <Typography variant="subtitle2" fontWeight={600}>{host.hostname}</Typography>
                                        <Typography variant="caption" color="text.secondary">{host.addr}</Typography>
                                    </Box>
                                </Paper>
                            )) : (
                                <Typography color="text.secondary">No hosts found</Typography>
                            )}
                        </Box>
                    </Grid>
                </Grid>
            </DialogContent>
        </Dialog>
    );
};

const AdminDashboard = ({ clusters, onLogout }) => {
    const [users, setUsers] = useState([]);
    const [selectedCluster, setSelectedCluster] = useState(null);
    const [loading, setLoading] = useState(false);

    // Fetch tenants on mount
    React.useEffect(() => {
        fetchTenants();
    }, []);

    const fetchTenants = async () => {
        try {
            const res = await fetch('/api/admin/tenants');
            if (res.ok) {
                const data = await res.json();
                setUsers(data);
            }
        } catch (err) {
            console.error('Failed to fetch tenants:', err);
        }
    };

    const assignCluster = async (userId, clusterId) => {
        try {
            setLoading(true);
            const res = await fetch(`/api/admin/tenants/${userId}/assign-cluster`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cluster_id: clusterId })
            });

            if (res.ok) {
                // Refresh list
                await fetchTenants();
            } else {
                console.error('Failed to assign cluster');
            }
        } catch (err) {
            console.error('Error assigning cluster:', err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
            {/* Header */}
            <Box sx={{ height: 64, bgcolor: '#111827', color: 'white', px: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 1100, boxShadow: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <DatabaseIcon sx={{ color: 'primary.main' }} />
                    <Typography variant="subtitle1" fontWeight={700}>Zoho Ceph Admin</Typography>
                </Box>
                <Button
                    onClick={onLogout}
                    startIcon={<LogOutIcon sx={{ fontSize: 16 }} />}
                    sx={{ color: 'grey.400', borderColor: 'grey.700', '&:hover': { color: 'white', borderColor: 'white' } }}
                    variant="outlined"
                    size="small"
                >
                    Sign Out
                </Button>
            </Box>

            <Box sx={{ maxWidth: 1200, mx: 'auto', p: 4 }}>
                {/* Clusters Section */}
                <Box sx={{ mb: 6 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <ServerIcon sx={{ color: 'text.secondary' }} />
                            <Typography variant="h6" fontWeight={600}>Storage Clusters</Typography>
                        </Box>
                    </Box>

                    <Grid container spacing={3}>
                        {clusters.map(c => (
                            <Grid item xs={12} md={4} key={c.id}>
                                <Card
                                    onClick={() => setSelectedCluster(c)}
                                    sx={{
                                        p: 3,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 2,
                                        cursor: 'pointer',
                                        transition: 'all 0.2s ease-in-out',
                                        '&:hover': {
                                            transform: 'translateY(-4px)',
                                            boxShadow: 6,
                                            borderColor: 'primary.main'
                                        },
                                        border: '1px solid',
                                        borderColor: 'divider'
                                    }}
                                >
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                        <Box sx={{ display: 'flex', gap: 2 }}>
                                            <Box sx={{ p: 1, bgcolor: 'primary.light', borderRadius: 1, color: 'primary.main', display: 'flex' }}>
                                                <HardDriveIcon fontSize="small" />
                                            </Box>
                                            <Box>
                                                <Typography variant="subtitle2" fontWeight={700}>{c.name}</Typography>
                                                <Typography variant="caption" fontFamily="monospace" color="text.secondary">{c.id}</Typography>
                                            </Box>
                                        </Box>
                                        <Chip
                                            label={c.status}
                                            size="small"
                                            color={c.status === 'Healthy' ? 'success' : 'warning'}
                                            variant="outlined"
                                            sx={{ borderRadius: 1, fontWeight: 700, fontSize: '0.65rem', textTransform: 'uppercase' }}
                                        />
                                    </Box>

                                    <Box>
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                            <Typography variant="caption" fontWeight={600} color="text.secondary">Utilization</Typography>
                                            <Typography variant="caption" fontWeight={600}>{c.used} of {c.capacity}</Typography>
                                        </Box>
                                        <LinearProgress
                                            variant="determinate"
                                            value={parseInt(c.used)}
                                            color={parseInt(c.used) > 80 ? 'warning' : 'primary'}
                                            sx={{ height: 6, borderRadius: 3, bgcolor: 'grey.100' }}
                                        />
                                    </Box>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                </Box>

                {/* Users Section */}
                <Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
                        <UsersIcon sx={{ color: 'text.secondary' }} />
                        <Typography variant="h6" fontWeight={600}>Client Provisioning</Typography>
                    </Box>

                    <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
                        <Table>
                            <TableHead>
                                <TableRow>
                                    <TableCell>Client Name</TableCell>
                                    <TableCell>Status</TableCell>
                                    <TableCell>Assigned Cluster</TableCell>
                                    <TableCell align="right">Actions</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {users.map(u => (
                                    <TableRow key={u.id} hover>
                                        <TableCell>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                                <Avatar sx={{ width: 32, height: 32, bgcolor: 'grey.100', color: 'text.secondary', fontSize: '0.75rem', fontWeight: 700 }}>
                                                    {u.name.substring(0, 1)}
                                                </Avatar>
                                                <Box>
                                                    <Typography variant="body2" fontWeight={500}>{u.name}</Typography>
                                                    <Typography variant="caption" color="text.secondary">{u.email}</Typography>
                                                </Box>
                                            </Box>
                                        </TableCell>
                                        <TableCell>
                                            {u.assigned_cluster_id ? (
                                                <Chip icon={<CheckCircleIcon />} label="Active" size="small" color="success" variant="outlined" sx={{ borderRadius: 10 }} />
                                            ) : (
                                                <Chip icon={<ClockIcon />} label="Pending" size="small" color="default" variant="outlined" sx={{ borderRadius: 10 }} />
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            {u.assigned_cluster_id ? (
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    <DatabaseIcon fontSize="small" color="primary" />
                                                    <Typography variant="body2">{clusters.find(c => c.id === u.assigned_cluster_id)?.name || u.assigned_cluster_id}</Typography>
                                                </Box>
                                            ) : (
                                                <Select
                                                    value=""
                                                    onChange={(e) => assignCluster(u.id, e.target.value)}
                                                    displayEmpty
                                                    size="small"
                                                    disabled={loading}
                                                    sx={{ minWidth: 200, fontSize: '0.875rem' }}
                                                >
                                                    <MenuItem value="" disabled>Select Cluster...</MenuItem>
                                                    {clusters.map(c => (
                                                        <MenuItem key={c.id} value={c.id}>{c.name} ({c.capacity})</MenuItem>
                                                    ))}
                                                </Select>
                                            )}
                                        </TableCell>
                                        <TableCell align="right">
                                            <Button size="small" disabled={!u.assigned_cluster_id}>Edit Config</Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Box>
            </Box>

            {/* Cluster Details Modal */}
            <ClusterDetailsDialog
                open={!!selectedCluster}
                onClose={() => setSelectedCluster(null)}
                cluster={selectedCluster}
            />
        </Box>
    );
};

export default AdminDashboard;
