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
    DialogTitle,
    DialogActions,
    IconButton,
    Divider,
    Stack,
    alpha,
    useTheme,
    TextField,
    Alert,
    Collapse,
    Snackbar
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
    PieChart as PieChartIcon,
    Add as PlusIcon,
    ExpandMore as ExpandMoreIcon,
    BarChart as MetricsIcon,
    ContentCopy as ContentCopyIcon,
    Info as InfoIcon
} from '@mui/icons-material';

import GrafanaPanels from '../components/dashboard/GrafanaPanels';

import Sidebar from '../components/Layout/Sidebar';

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

const AdminDashboard = ({ clusters, onLogout, mode, toggleTheme }) => {
    const [users, setUsers] = useState([]);
    const [selectedCluster, setSelectedCluster] = useState(null);
    const [loading, setLoading] = useState(false);
    const [metricsExpanded, setMetricsExpanded] = useState(false);
    const [snackbarOpen, setSnackbarOpen] = useState(false);

    // Create User Dialog State
    const [createUserOpen, setCreateUserOpen] = useState(false);
    const [newUser, setNewUser] = useState({
        username: '',
        name: '',
        email: '',
        password: '',
        assigned_cluster_id: ''
    });
    const [createError, setCreateError] = useState('');

    // Edit Cluster Dialog State
    const [editingUser, setEditingUser] = useState(null);
    const [editClusterId, setEditClusterId] = useState('');

    // Fetch tenants on mount
    React.useEffect(() => {
        fetchTenants();
    }, []);

    const fetchTenants = async () => {
        try {
            const token = localStorage.getItem('ceph_hub_token');
            const res = await fetch('/api/admin/tenants', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            if (res.ok) {
                const data = await res.json();
                setUsers(data);
            } else if (res.status === 401 || res.status === 403) {
                console.error('Unauthorized access to admin endpoint');
            }
        } catch (err) {
            console.error('Failed to fetch tenants:', err);
        }
    };

    const assignCluster = async (userId, clusterId) => {
        try {
            setLoading(true);
            const token = localStorage.getItem('ceph_hub_token');
            const res = await fetch(`/api/admin/tenants/${userId}/assign-cluster`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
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

    const createUser = async () => {
        setCreateError('');

        if (!newUser.username || !newUser.name || !newUser.password) {
            setCreateError('Username, name, and password are required');
            return;
        }

        try {
            setLoading(true);
            const token = localStorage.getItem('ceph_hub_token');
            const res = await fetch('/api/admin/users', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(newUser)
            });

            const data = await res.json();

            if (res.ok) {
                // Reset form and close dialog
                setNewUser({ username: '', name: '', email: '', password: '', assigned_cluster_id: '' });
                setCreateUserOpen(false);
                // Refresh list
                await fetchTenants();
            } else {
                setCreateError(data.error || 'Failed to create user');
            }
        } catch (err) {
            setCreateError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleEditCluster = (user) => {
        setEditingUser(user);
        setEditClusterId(user.assigned_cluster_id || '');
    };

    const saveEditCluster = async () => {
        if (!editingUser || !editClusterId) return;

        try {
            setLoading(true);
            await assignCluster(editingUser.id, editClusterId);
            setEditingUser(null);
            setEditClusterId('');
        } catch (err) {
            console.error('Failed to update cluster:', err);
        } finally {
            setLoading(false);
        }
    };

    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text).then(() => {
            setSnackbarOpen(true);
        }).catch(err => {
            console.error('Failed to copy:', err);
        });
    };

    const [activeTab, setActiveTab] = useState('dashboard');

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', display: 'flex', overflow: 'hidden' }}>
            {/* Sidebar */}
            <Sidebar
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                onLogout={onLogout}
                toggleTheme={toggleTheme}
                mode={mode}
            />

            {/* Main Content */}
            <Box sx={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'auto',
                height: '100vh',
                marginLeft: '256px'  // Account for fixed sidebar
            }}>
                <Box sx={{ p: 4, paddingTop: 3 }}>
                    {/* Dashboard Header */}
                    <Box sx={{ mb: 4 }}>
                        <Typography variant="h4" fontWeight={700} gutterBottom>
                            Admin Dashboard
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            Manage clusters and provision users
                        </Typography>
                    </Box>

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

                    {/* Cluster Metrics Section */}
                    <Box sx={{ mb: 6 }}>
                        <Box
                            sx={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                mb: 3,
                                cursor: 'pointer',
                                '&:hover': { opacity: 0.8 }
                            }}
                            onClick={() => setMetricsExpanded(!metricsExpanded)}
                        >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <MetricsIcon sx={{ color: 'text.secondary' }} />
                                <Typography variant="h6" fontWeight={600}>Cluster Metrics</Typography>
                                <Chip
                                    label={metricsExpanded ? 'Collapse' : 'Expand'}
                                    size="small"
                                    sx={{ ml: 1 }}
                                />
                            </Box>
                            <IconButton
                                size="small"
                                sx={{
                                    transform: metricsExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                                    transition: 'transform 0.3s'
                                }}
                            >
                                <ExpandMoreIcon />
                            </IconButton>
                        </Box>

                        <Collapse in={metricsExpanded}>
                            <Paper
                                elevation={0}
                                sx={{
                                    p: 3,
                                    border: '1px solid',
                                    borderColor: 'divider',
                                    borderRadius: 2,
                                    bgcolor: 'background.paper'
                                }}
                            >
                                <GrafanaPanels />
                            </Paper>
                        </Collapse>
                    </Box>

                    {/* Manual Setup Instructions */}
                    <Box sx={{ mb: 6 }}>
                        <Alert
                            severity="info"
                            icon={<InfoIcon />}
                            sx={{
                                mb: 3,
                                borderRadius: 2,
                                border: '1px solid',
                                borderColor: 'info.main',
                                '& .MuiAlert-message': { width: '100%' }
                            }}
                        >
                            <Typography variant="h6" fontWeight={600} gutterBottom>
                                Manual Setup Required Before Creating or Configuring Cluster Node
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                                Complete these steps on each node before adding it to a cluster:
                            </Typography>

                            <Stack spacing={3}>
                                {/* Step 1 */}
                                <Box>
                                    <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                                        1. Switch to root and install required packages
                                    </Typography>
                                    <Paper
                                        elevation={0}
                                        sx={{
                                            p: 2,
                                            bgcolor: 'grey.900',
                                            color: 'grey.100',
                                            borderRadius: 1,
                                            fontFamily: 'monospace',
                                            fontSize: '0.875rem',
                                            position: 'relative',
                                            overflow: 'auto'
                                        }}
                                    >
                                        <IconButton
                                            size="small"
                                            onClick={() => copyToClipboard('sudo -i\napt update\napt install ssh curl vim -y')}
                                            sx={{
                                                position: 'absolute',
                                                top: 8,
                                                right: 8,
                                                color: 'grey.400',
                                                bgcolor: 'grey.800',
                                                '&:hover': { bgcolor: 'grey.700', color: 'white' }
                                            }}
                                        >
                                            <ContentCopyIcon fontSize="small" />
                                        </IconButton>
                                        <Box component="pre" sx={{ m: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                                            sudo -i
                                            apt update
                                            apt install ssh curl vim -y
                                        </Box>
                                    </Paper>
                                </Box>

                                {/* Step 2 */}
                                <Box>
                                    <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                                        2. Add configuration to /etc/ssh/sshd_config
                                    </Typography>
                                    <Paper
                                        elevation={0}
                                        sx={{
                                            p: 2,
                                            bgcolor: 'grey.900',
                                            color: 'grey.100',
                                            borderRadius: 1,
                                            fontFamily: 'monospace',
                                            fontSize: '0.875rem',
                                            position: 'relative',
                                            overflow: 'auto'
                                        }}
                                    >
                                        <IconButton
                                            size="small"
                                            onClick={() => copyToClipboard('PermitRootLogin yes\nPasswordAuthentication yes\nPubkeyAuthentication yes')}
                                            sx={{
                                                position: 'absolute',
                                                top: 8,
                                                right: 8,
                                                color: 'grey.400',
                                                bgcolor: 'grey.800',
                                                '&:hover': { bgcolor: 'grey.700', color: 'white' }
                                            }}
                                        >
                                            <ContentCopyIcon fontSize="small" />
                                        </IconButton>
                                        <Box component="pre" sx={{ m: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                                            PermitRootLogin yes
                                            PasswordAuthentication yes
                                            PubkeyAuthentication yes
                                        </Box>
                                    </Paper>
                                </Box>

                                {/* Step 3 */}
                                <Box>
                                    <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                                        3. Restart SSH server
                                    </Typography>
                                    <Paper
                                        elevation={0}
                                        sx={{
                                            p: 2,
                                            bgcolor: 'grey.900',
                                            color: 'grey.100',
                                            borderRadius: 1,
                                            fontFamily: 'monospace',
                                            fontSize: '0.875rem',
                                            position: 'relative',
                                            overflow: 'auto'
                                        }}
                                    >
                                        <IconButton
                                            size="small"
                                            onClick={() => copyToClipboard('systemctl restart ssh')}
                                            sx={{
                                                position: 'absolute',
                                                top: 8,
                                                right: 8,
                                                color: 'grey.400',
                                                bgcolor: 'grey.800',
                                                '&:hover': { bgcolor: 'grey.700', color: 'white' }
                                            }}
                                        >
                                            <ContentCopyIcon fontSize="small" />
                                        </IconButton>
                                        <Box component="pre" sx={{ m: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                                            systemctl restart ssh
                                        </Box>
                                    </Paper>
                                </Box>

                                {/* Step 4 */}
                                <Box>
                                    <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                                        4. Set root password
                                    </Typography>
                                    <Paper
                                        elevation={0}
                                        sx={{
                                            p: 2,
                                            bgcolor: 'grey.900',
                                            color: 'grey.100',
                                            borderRadius: 1,
                                            fontFamily: 'monospace',
                                            fontSize: '0.875rem',
                                            position: 'relative',
                                            overflow: 'auto'
                                        }}
                                    >
                                        <IconButton
                                            size="small"
                                            onClick={() => copyToClipboard('passwd')}
                                            sx={{
                                                position: 'absolute',
                                                top: 8,
                                                right: 8,
                                                color: 'grey.400',
                                                bgcolor: 'grey.800',
                                                '&:hover': { bgcolor: 'grey.700', color: 'white' }
                                            }}
                                        >
                                            <ContentCopyIcon fontSize="small" />
                                        </IconButton>
                                        <Box component="pre" sx={{ m: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                                            passwd
                                        </Box>
                                    </Paper>
                                    <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                                        Enter and confirm your password when prompted
                                    </Typography>
                                </Box>
                            </Stack>
                        </Alert>
                    </Box>

                    {/* Users Section */}
                    <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
                            <UsersIcon sx={{ color: 'text.secondary' }} />
                            <Typography variant="h6" fontWeight={600}>Client Provisioning</Typography>
                            <Box sx={{ flex: 1 }} />
                            <Button
                                variant="contained"
                                size="small"
                                onClick={() => setCreateUserOpen(true)}
                                startIcon={<PlusIcon />}
                                sx={{ textTransform: 'none' }}
                            >
                                Create User
                            </Button>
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
                                                <Button
                                                    size="small"
                                                    disabled={!u.assigned_cluster_id}
                                                    onClick={() => handleEditCluster(u)}
                                                >
                                                    Edit Config
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Box>
                </Box>

                {/* Create User Dialog */}
                <Dialog
                    open={createUserOpen}
                    onClose={() => {
                        setCreateUserOpen(false);
                        setCreateError('');
                        setNewUser({ username: '', name: '', email: '', password: '', assigned_cluster_id: '' });
                    }}
                    maxWidth="sm"
                    fullWidth
                >
                    <DialogTitle>Create New User</DialogTitle>
                    <DialogContent>
                        {createError && (
                            <Alert severity="error" sx={{ mb: 2 }}>
                                {createError}
                            </Alert>
                        )}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                            <TextField
                                label="Username"
                                value={newUser.username}
                                onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                                fullWidth
                                required
                                helperText="Used for login"
                            />
                            <TextField
                                label="Full Name"
                                value={newUser.name}
                                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                                fullWidth
                                required
                            />
                            <TextField
                                label="Email"
                                type="email"
                                value={newUser.email}
                                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                                fullWidth
                                helperText="Optional - auto-generated if empty"
                            />
                            <TextField
                                label="Password"
                                type="password"
                                value={newUser.password}
                                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                                fullWidth
                                required
                            />
                            <Select
                                value={newUser.assigned_cluster_id}
                                onChange={(e) => setNewUser({ ...newUser, assigned_cluster_id: e.target.value })}
                                displayEmpty
                                fullWidth
                            >
                                <MenuItem value="">No Cluster (Assign Later)</MenuItem>
                                {clusters.map(c => (
                                    <MenuItem key={c.id} value={c.id}>{c.name} ({c.capacity})</MenuItem>
                                ))}
                            </Select>
                        </Box>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => {
                            setCreateUserOpen(false);
                            setCreateError('');
                            setNewUser({ username: '', name: '', email: '', password: '', assigned_cluster_id: '' });
                        }}>
                            Cancel
                        </Button>
                        <Button
                            onClick={createUser}
                            variant="contained"
                            disabled={loading}
                        >
                            {loading ? 'Creating...' : 'Create User'}
                        </Button>
                    </DialogActions>
                </Dialog>

                {/* Edit Cluster Dialog */}
                <Dialog
                    open={!!editingUser}
                    onClose={() => {
                        setEditingUser(null);
                        setEditClusterId('');
                    }}
                    maxWidth="sm"
                    fullWidth
                >
                    <DialogTitle>Change Assigned Cluster</DialogTitle>
                    <DialogContent>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                            <Typography variant="body2" color="text.secondary">
                                Changing cluster assignment for: <strong>{editingUser?.name}</strong>
                            </Typography>
                            <Select
                                value={editClusterId}
                                onChange={(e) => setEditClusterId(e.target.value)}
                                fullWidth
                            >
                                {clusters.map(c => (
                                    <MenuItem key={c.id} value={c.id}>
                                        {c.name} ({c.capacity})
                                    </MenuItem>
                                ))}
                            </Select>
                        </Box>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => {
                            setEditingUser(null);
                            setEditClusterId('');
                        }}>
                            Cancel
                        </Button>
                        <Button
                            onClick={saveEditCluster}
                            variant="contained"
                            disabled={loading || !editClusterId}
                        >
                            {loading ? 'Updating...' : 'Update Cluster'}
                        </Button>
                    </DialogActions>
                </Dialog>

                {/* Cluster Details Modal */}
                <ClusterDetailsDialog
                    open={!!selectedCluster}
                    onClose={() => setSelectedCluster(null)}
                    cluster={selectedCluster}
                />

                {/* Copy Notification */}
                <Snackbar
                    open={snackbarOpen}
                    autoHideDuration={2000}
                    onClose={() => setSnackbarOpen(false)}
                    message="Copied to clipboard!"
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                />
            </Box>
        </Box>
    );
};

export default AdminDashboard;
