import React, { useEffect, useState } from 'react';
import {
    Box,
    Typography,
    Card,
    CardContent,
    IconButton,
    Skeleton,
    Tooltip,
    Paper,
    Divider,
    Grid,
    Chip,
} from '@mui/material';
import {
    Refresh as RefreshIcon,
    Computer as ComputerIcon,
    Memory as MemoryIcon,
    Storage as StorageIcon,
    Speed as CpuIcon,
    ArrowBack as ArrowBackIcon,
    Info as InfoIcon,
    Add as AddIcon,
} from '@mui/icons-material';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    MenuItem,
    CircularProgress,
    Alert
} from '@mui/material';

// Metric Card Component
const MetricCard = ({ icon: Icon, label, value, unit, color = 'primary' }) => (
    <Card
        elevation={0}
        sx={{
            height: '100%',
            background: `linear-gradient(135deg, ${color === 'primary' ? 'rgba(33, 150, 243, 0.08)' : 'rgba(156, 39, 176, 0.08)'} 0%, ${color === 'primary' ? 'rgba(21, 101, 192, 0.12)' : 'rgba(123, 31, 162, 0.12)'} 100%)`,
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 3,
            position: 'relative',
            overflow: 'hidden',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            '&:hover': {
                transform: 'translateY(-4px)',
                boxShadow: 6,
                borderColor: `${color}.main`,
            },
            '&::before': {
                content: '""',
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: '4px',
                background: `linear-gradient(90deg, ${color === 'primary' ? '#2196f3' : '#9c27b0'}, ${color === 'primary' ? '#1976d2' : '#7b1fa2'})`,
            }
        }}
    >
        <CardContent sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                <Box
                    sx={{
                        p: 1.5,
                        borderRadius: 2.5,
                        bgcolor: `${color}.main`,
                        color: `${color}.contrastText`,
                        display: 'flex',
                        boxShadow: 2,
                    }}
                >
                    <Icon sx={{ fontSize: 28 }} />
                </Box>
                <Box sx={{ flex: 1 }}>
                    <Typography
                        variant="overline"
                        color="text.secondary"
                        sx={{
                            fontWeight: 600,
                            letterSpacing: 1.2,
                            fontSize: '0.7rem',
                            display: 'block',
                            mb: 0.5
                        }}
                    >
                        {label}
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
                        <Typography variant="h3" fontWeight={700} color="text.primary">
                            {value}
                        </Typography>
                        {unit && (
                            <Typography variant="h6" color="text.secondary" fontWeight={500}>
                                {unit}
                            </Typography>
                        )}
                    </Box>
                </Box>
            </Box>
        </CardContent>
    </Card>
);

// State configuration
const getStateConfig = (state) => {
    const stateLower = state?.toLowerCase() || '';
    if (stateLower.includes('running')) return { color: 'success', label: 'Running', icon: '●' };
    if (stateLower.includes('stopped') || stateLower.includes('shut')) return { color: 'error', label: 'Stopped', icon: '■' };
    if (stateLower.includes('paused')) return { color: 'warning', label: 'Paused', icon: '❚❚' };
    return { color: 'default', label: state || 'Unknown', icon: '○' };
};

// Backend styling
const getBackendStyle = (backend) => {
    if (backend?.includes('Ceph') || backend?.includes('RBD')) return { color: 'secondary', label: 'Ceph RBD', gradient: 'linear-gradient(135deg, #9c27b0 0%, #7b1fa2 100%)' };
    if (backend?.includes('File')) return { color: 'primary', label: 'File Storage', gradient: 'linear-gradient(135deg, #2196f3 0%, #1976d2 100%)' };
    if (backend?.includes('Network')) return { color: 'info', label: 'Network', gradient: 'linear-gradient(135deg, #00bcd4 0%, #0097a7 100%)' };
    return { color: 'default', label: backend || 'Unknown', gradient: 'linear-gradient(135deg, #757575 0%, #616161 100%)' };
};

// Format capacity
const formatCapacity = (mb) => {
    if (mb == null) return '—';
    return (mb / 1024).toFixed(2);
};

export default function VmDetailsPage({ vm, nodeId, onBack }) {
    const [disks, setDisks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Attach Dialog State
    const [attachOpen, setAttachOpen] = useState(false);
    const [attachLoading, setAttachLoading] = useState(false);
    const [attachError, setAttachError] = useState('');
    const [pools, setPools] = useState([]);
    const [images, setImages] = useState([]);
    const [selectedPool, setSelectedPool] = useState('');
    const [selectedImage, setSelectedImage] = useState('');

    useEffect(() => {
        if (vm) {
            loadDisks();
        }
    }, [vm]);

    useEffect(() => {
        if (attachOpen) {
            loadPools();
        }
    }, [attachOpen]);

    useEffect(() => {
        if (selectedPool) {
            loadImages(selectedPool);
        } else {
            setImages([]);
        }
    }, [selectedPool]);

    const loadPools = async () => {
        try {
            const token = localStorage.getItem('ceph_hub_token');
            const res = await fetch('/api/client/rbd/pools', {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                setPools(await res.json());
            }
        } catch (err) {
            console.error('Failed to load pools', err);
        }
    };

    const loadImages = async (pool) => {
        try {
            setImages([]);
            const token = localStorage.getItem('ceph_hub_token');
            const res = await fetch(`/api/client/nodes/${nodeId}/pools/${pool}/images`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setImages(data.images || []);
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleAttach = async () => {
        if (!selectedPool || !selectedImage) return;
        setAttachLoading(true);
        setAttachError('');
        try {
            const token = localStorage.getItem('ceph_hub_token');
            const res = await fetch(`/api/client/nodes/${nodeId}/vms/${vm.id}/attach-disk`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    pool: selectedPool,
                    image: selectedImage
                })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Attach failed');

            setAttachOpen(false);
            loadDisks();
        } catch (err) {
            setAttachError(err.message);
        } finally {
            setAttachLoading(false);
        }
    };

    const loadDisks = async () => {
        try {
            setLoading(true);
            setError('');
            const token = localStorage.getItem('ceph_hub_token');
            const res = await fetch(`/api/client/nodes/${nodeId}/vms/${vm.id}/disks`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || 'Failed to load disks');
            }
            const data = await res.json();
            setDisks(data.disks || []);
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    };

    const memoryGb = vm?.memory_mb ? (vm.memory_mb / (1024 * 1024)).toFixed(1) : '—';
    const stateConfig = getStateConfig(vm?.state);

    return (
        <Box sx={{ width: '100%', height: '100%' }}>
            {/* Header */}
            <Paper
                elevation={0}
                sx={{
                    p: 2.5,
                    mb: 3,
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: 'divider',
                    background: 'linear-gradient(135deg, rgba(33, 150, 243, 0.05) 0%, rgba(156, 39, 176, 0.05) 100%)',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Tooltip title="Back to VM list">
                        <IconButton
                            onClick={onBack}
                            sx={{
                                bgcolor: 'background.paper',
                                boxShadow: 1,
                                '&:hover': { bgcolor: 'action.hover', transform: 'scale(1.05)' },
                                transition: 'all 0.2s'
                            }}
                        >
                            <ArrowBackIcon />
                        </IconButton>
                    </Tooltip>

                    <Box
                        sx={{
                            p: 1.5,
                            borderRadius: 2,
                            bgcolor: 'primary.main',
                            color: 'primary.contrastText',
                            boxShadow: 2,
                        }}
                    >
                        <ComputerIcon sx={{ fontSize: 28 }} />
                    </Box>

                    <Box sx={{ flex: 1 }}>
                        <Typography variant="h5" fontWeight={700}>
                            {vm?.name || 'Virtual Machine'}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                            VM Configuration & Resource Details
                        </Typography>
                    </Box>

                    <Chip
                        icon={<span style={{ fontSize: 12 }}>{stateConfig.icon}</span>}
                        label={stateConfig.label}
                        color={stateConfig.color}
                        sx={{
                            fontWeight: 600,
                            fontSize: '0.875rem',
                            py: 2.5,
                            px: 1,
                            borderRadius: 2,
                            boxShadow: 1,
                        }}
                    />

                    <Tooltip title="Refresh data">
                        <IconButton
                            onClick={loadDisks}
                            disabled={loading}
                            sx={{
                                bgcolor: 'background.paper',
                                boxShadow: 1,
                                '&:hover': { bgcolor: 'action.hover' }
                            }}
                        >
                            <RefreshIcon />
                        </IconButton>
                    </Tooltip>
                </Box>
            </Paper>

            {/* Compute Resources Section */}
            <Box sx={{ mb: 4 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
                    <InfoIcon color="primary" />
                    <Typography variant="h6" fontWeight={600}>
                        Compute Resources
                    </Typography>
                </Box>

                <Grid container spacing={3}>
                    <Grid item xs={12} md={4}>
                        <MetricCard
                            icon={CpuIcon}
                            label="Virtual CPUs"
                            value={vm?.vcpus ?? '—'}
                            unit="cores"
                            color="primary"
                        />
                    </Grid>
                    <Grid item xs={12} md={4}>
                        <MetricCard
                            icon={MemoryIcon}
                            label="Memory Allocation"
                            value={memoryGb}
                            unit="GiB"
                            color="secondary"
                        />
                    </Grid>
                    <Grid item xs={12} md={4}>
                        <MetricCard
                            icon={StorageIcon}
                            label="Storage Devices"
                            value={disks.length}
                            unit="disks"
                            color="primary"
                        />
                    </Grid>
                </Grid>
            </Box>

            <Divider sx={{ my: 4 }} />

            {/* Storage Section */}
            <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <StorageIcon color="primary" />
                        <Typography variant="h6" fontWeight={600}>
                            Attached Storage Devices
                        </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                            variant="contained"
                            startIcon={<AddIcon />}
                            onClick={() => setAttachOpen(true)}
                            size="small"
                        >
                            Attach Disk
                        </Button>
                        <Chip
                            label={`${disks.length} device${disks.length !== 1 ? 's' : ''}`}
                            size="small"
                            sx={{ fontWeight: 600, height: 32 }}
                        />
                    </Box>
                </Box>

                {error && (
                    <Paper
                        sx={{
                            p: 3,
                            mb: 3,
                            bgcolor: 'error.dark',
                            borderLeft: 4,
                            borderColor: 'error.main',
                            borderRadius: 2
                        }}
                    >
                        <Typography variant="body2" color="error.contrastText" fontWeight={500}>
                            ⚠ {error}
                        </Typography>
                    </Paper>
                )}

                {loading ? (
                    <Grid container spacing={2}>
                        {[1, 2, 3].map((i) => (
                            <Grid item xs={12} md={6} lg={4} key={i}>
                                <Skeleton variant="rectangular" height={180} sx={{ borderRadius: 2 }} />
                            </Grid>
                        ))}
                    </Grid>
                ) : disks.length === 0 ? (
                    <Paper
                        elevation={0}
                        sx={{
                            p: 8,
                            textAlign: 'center',
                            border: '2px dashed',
                            borderColor: 'divider',
                            borderRadius: 3,
                            bgcolor: 'background.paper'
                        }}
                    >
                        <StorageIcon sx={{ fontSize: 72, color: 'text.disabled', mb: 2, opacity: 0.5 }} />
                        <Typography variant="h6" color="text.secondary" gutterBottom>
                            No Storage Devices
                        </Typography>
                        <Typography variant="body2" color="text.disabled">
                            This virtual machine has no attached disks
                        </Typography>
                    </Paper>
                ) : (
                    <Grid container spacing={2}>
                        {disks.map((disk, idx) => {
                            const backendStyle = getBackendStyle(disk.backend_type);
                            return (
                                <Grid item xs={12} md={6} lg={4} key={idx}>
                                    <Card
                                        elevation={0}
                                        sx={{
                                            height: '100%',
                                            border: '1px solid',
                                            borderColor: 'divider',
                                            borderRadius: 3,
                                            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                                            position: 'relative',
                                            overflow: 'hidden',
                                            '&:hover': {
                                                transform: 'translateY(-4px)',
                                                boxShadow: 4,
                                                borderColor: 'primary.main',
                                            },
                                            '&::before': {
                                                content: '""',
                                                position: 'absolute',
                                                top: 0,
                                                left: 0,
                                                right: 0,
                                                height: '4px',
                                                background: backendStyle.gradient,
                                            }
                                        }}
                                    >
                                        <CardContent sx={{ p: 3 }}>
                                            {/* Disk Header */}
                                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                                    <Box
                                                        sx={{
                                                            width: 48,
                                                            height: 48,
                                                            borderRadius: 2,
                                                            background: backendStyle.gradient,
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            color: 'white',
                                                            fontWeight: 700,
                                                            fontSize: '1.1rem',
                                                            boxShadow: 2,
                                                        }}
                                                    >
                                                        {disk.target?.toUpperCase() || '??'}
                                                    </Box>
                                                    <Box>
                                                        <Typography variant="h6" fontWeight={700}>
                                                            {disk.target || 'Unknown'}
                                                        </Typography>
                                                        <Typography variant="caption" color="text.secondary">
                                                            {disk.device_type || 'disk'}
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                                <Chip
                                                    label={backendStyle.label}
                                                    color={backendStyle.color}
                                                    size="small"
                                                    sx={{ fontWeight: 600, borderRadius: 1.5 }}
                                                />
                                            </Box>

                                            {/* Disk Details */}
                                            <Box sx={{ mt: 2, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
                                                <Box sx={{ mb: 1.5 }}>
                                                    <Typography variant="caption" color="text.secondary" fontWeight={600} textTransform="uppercase" letterSpacing={0.5}>
                                                        Source
                                                    </Typography>
                                                    <Tooltip title={disk.source || 'No source'} arrow>
                                                        <Typography
                                                            variant="body2"
                                                            fontFamily="monospace"
                                                            sx={{
                                                                mt: 0.5,
                                                                overflow: 'hidden',
                                                                textOverflow: 'ellipsis',
                                                                whiteSpace: 'nowrap',
                                                                color: 'text.primary'
                                                            }}
                                                        >
                                                            {disk.source || '—'}
                                                        </Typography>
                                                    </Tooltip>
                                                </Box>

                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                                    <Box
                                                        sx={{
                                                            flex: 1,
                                                            p: 1.5,
                                                            borderRadius: 2,
                                                            bgcolor: 'action.hover',
                                                            textAlign: 'center'
                                                        }}
                                                    >
                                                        <Typography variant="caption" color="text.secondary" fontWeight={600}>
                                                            Capacity
                                                        </Typography>
                                                        <Typography variant="h6" fontWeight={700} color="primary.main">
                                                            {formatCapacity(disk.capacity_mb)} <Typography component="span" variant="caption" color="text.secondary">GiB</Typography>
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                            </Box>
                                        </CardContent>
                                    </Card>
                                </Grid>
                            );
                        })}
                    </Grid>
                )}
            </Box>

            {/* Attach Disk Dialog */}
            <Dialog open={attachOpen} onClose={() => !attachLoading && setAttachOpen(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Attach Existing RBD Disk</DialogTitle>
                <DialogContent>
                    <Box sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                        {attachError && <Alert severity="error">{attachError}</Alert>}

                        <Typography variant="body2" color="text.secondary">
                            Select a Ceph RBD image to attach to <b>{vm?.name}</b>.
                            The disk will be attached using the hypervisor's credentials.
                        </Typography>

                        <TextField
                            select
                            label="Ceph Pool"
                            value={selectedPool}
                            onChange={(e) => setSelectedPool(e.target.value)}
                            fullWidth
                        >
                            {pools.map(pool => (
                                <MenuItem key={pool} value={pool}>{pool}</MenuItem>
                            ))}
                        </TextField>

                        <TextField
                            select
                            label="RBD Image Name"
                            value={selectedImage}
                            onChange={(e) => setSelectedImage(e.target.value)}
                            fullWidth
                            helperText="Select an RBD image from the pool"
                            disabled={!selectedPool}
                        >
                            {images.length === 0 ? (
                                <MenuItem disabled value="">
                                    {selectedPool ? 'No images found' : 'Select a pool first'}
                                </MenuItem>
                            ) : (
                                images.map(img => (
                                    <MenuItem key={img.name} value={img.name} disabled={img.attached}>
                                        <Box component="span" sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                                            <span>{img.name}</span>
                                            {img.attached && (
                                                <Typography variant="caption" color="error.main" component="span" sx={{ ml: 1, fontWeight: 500 }}>
                                                    (Attached)
                                                </Typography>
                                            )}
                                        </Box>
                                    </MenuItem>
                                ))
                            )}
                        </TextField>
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setAttachOpen(false)} disabled={attachLoading}>Cancel</Button>
                    <Button
                        onClick={handleAttach}
                        variant="contained"
                        disabled={!selectedPool || !selectedImage || attachLoading}
                    >
                        {attachLoading ? <CircularProgress size={24} /> : 'Attach'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
