import React, { useEffect, useState } from 'react';
import {
    Drawer,
    Box,
    Typography,
    Card,
    CardContent,
    Table,
    TableHead,
    TableRow,
    TableCell,
    TableBody,
    Chip,
    IconButton,
    Skeleton,
    Tooltip,
    Paper,
    Divider,
    Grid,
} from '@mui/material';
import {
    Refresh as RefreshIcon,
    Computer as ComputerIcon,
    Close as CloseIcon,
    Memory as MemoryIcon,
    Storage as StorageIcon,
    Speed as CpuIcon,
    Circle as CircleIcon,
} from '@mui/icons-material';

// Stat Card Component
const StatCard = ({ icon: Icon, label, value, unit }) => (
    <Card sx={{
        background: 'linear-gradient(135deg, rgba(33, 150, 243, 0.05) 0%, rgba(156, 39, 176, 0.05) 100%)',
        borderLeft: '3px solid',
        borderColor: 'primary.main',
        transition: 'all 0.3s ease',
        '&:hover': {
            transform: 'translateY(-2px)',
            boxShadow: 3,
        }
    }}>
        <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box sx={{
                    p: 1,
                    borderRadius: 2,
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                    display: 'flex'
                }}>
                    <Icon fontSize="small" />
                </Box>
                <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                        {label}
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5 }}>
                        <Typography variant="h6" fontWeight={600}>
                            {value}
                        </Typography>
                        {unit && (
                            <Typography variant="caption" color="text.secondary">
                                {unit}
                            </Typography>
                        )}
                    </Box>
                </Box>
            </Box>
        </CardContent>
    </Card>
);

// State badge colors
const getStateColor = (state) => {
    const stateLower = state?.toLowerCase() || '';
    if (stateLower.includes('running')) return 'success';
    if (stateLower.includes('stopped') || stateLower.includes('shut')) return 'error';
    if (stateLower.includes('paused')) return 'warning';
    return 'default';
};

// Backend type icons/colors
const getBackendStyle = (backend) => {
    if (backend?.includes('Ceph') || backend?.includes('RBD')) return { color: 'secondary', label: 'Ceph RBD' };
    if (backend?.includes('File')) return { color: 'primary', label: 'File' };
    if (backend?.includes('Network')) return { color: 'info', label: 'Network' };
    if (backend?.includes('Block')) return { color: 'default', label: 'Block' };
    return { color: 'default', label: backend || 'Unknown' };
};

// Format capacity to GiB
const formatCapacity = (mb) => {
    if (mb == null) return '—';
    const gb = (mb / 1024).toFixed(2);
    return gb;
};

export default function VmDetailsDrawer({ open, onClose, vm, nodeId }) {
    const [disks, setDisks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        if (open && vm) {
            loadDisks();
        }
    }, [open, vm]);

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

    // Calculate memory in GiB
    const memoryGb = vm?.memory_mb ? (vm.memory_mb / 1024).toFixed(1) : '—';

    return (
        <Drawer
            anchor="right"
            open={open}
            onClose={onClose}
            sx={{
                '& .MuiDrawer-paper': {
                    width: { xs: '100%', sm: 480, md: 520 },
                    bgcolor: 'background.default',
                }
            }}
        >
            {/* Header */}
            <Box sx={{
                p: 2,
                borderBottom: 1,
                borderColor: 'divider',
                bgcolor: 'background.paper',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
            }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box sx={{
                        p: 1,
                        borderRadius: 2,
                        bgcolor: 'primary.main',
                        color: 'primary.contrastText',
                        display: 'flex'
                    }}>
                        <ComputerIcon />
                    </Box>
                    <Box>
                        <Typography variant="h6" fontWeight={600}>
                            {vm?.name || 'VM Details'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            Virtual Machine Configuration
                        </Typography>
                    </Box>
                </Box>
                <IconButton onClick={onClose} size="small">
                    <CloseIcon />
                </IconButton>
            </Box>

            {/* Content */}
            <Box sx={{ p: 2.5, height: '100%', overflow: 'auto' }}>
                {/* VM Overview Card */}
                <Paper
                    elevation={0}
                    sx={{
                        p: 2.5,
                        mb: 2.5,
                        background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.08) 0%, rgba(168, 85, 247, 0.08) 100%)',
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 2
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                        <Typography variant="subtitle2" color="text.secondary" fontWeight={600} textTransform="uppercase" letterSpacing={0.5}>
                            Overview
                        </Typography>
                        <Chip
                            label={vm?.state || 'Unknown'}
                            color={getStateColor(vm?.state)}
                            size="small"
                            icon={<CircleIcon sx={{ fontSize: 8 }} />}
                            sx={{ fontWeight: 600, borderRadius: 1.5 }}
                        />
                    </Box>

                    <Grid container spacing={1.5}>
                        <Grid item xs={6}>
                            <StatCard
                                icon={CpuIcon}
                                label="vCPU Cores"
                                value={vm?.vcpus ?? '—'}
                            />
                        </Grid>
                        <Grid item xs={6}>
                            <StatCard
                                icon={MemoryIcon}
                                label="Memory"
                                value={memoryGb}
                                unit="GiB"
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <StatCard
                                icon={StorageIcon}
                                label="Attached Disks"
                                value={vm?.disk_count ?? disks.length}
                            />
                        </Grid>
                    </Grid>
                </Paper>

                <Divider sx={{ my: 2.5 }} />

                {/* Disks Section Header */}
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                    <Typography variant="subtitle2" fontWeight={600} textTransform="uppercase" letterSpacing={0.5}>
                        Attached Disks
                    </Typography>
                    <Tooltip title="Refresh disk information">
                        <IconButton
                            onClick={loadDisks}
                            size="small"
                            disabled={loading}
                            sx={{
                                bgcolor: 'action.hover',
                                '&:hover': { bgcolor: 'action.selected' }
                            }}
                        >
                            <RefreshIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Box>

                {/* Error State */}
                {error && (
                    <Paper sx={{ p: 2, mb: 2, bgcolor: 'error.dark', borderLeft: 3, borderColor: 'error.main' }}>
                        <Typography variant="body2" color="error.contrastText">
                            {error}
                        </Typography>
                    </Paper>
                )}

                {/* Disks Table */}
                {loading ? (
                    <Box>
                        {[1, 2, 3].map((i) => (
                            <Skeleton key={i} variant="rectangular" height={48} sx={{ mb: 1, borderRadius: 1 }} />
                        ))}
                    </Box>
                ) : disks.length === 0 ? (
                    <Paper sx={{
                        p: 4,
                        textAlign: 'center',
                        border: '2px dashed',
                        borderColor: 'divider',
                        borderRadius: 2
                    }}>
                        <StorageIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
                        <Typography variant="body2" color="text.secondary">
                            No disks attached to this VM
                        </Typography>
                    </Paper>
                ) : (
                    <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
                        <Table size="small">
                            <TableHead>
                                <TableRow sx={{ bgcolor: 'background.paper' }}>
                                    <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Target</TableCell>
                                    <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Backend</TableCell>
                                    <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Source</TableCell>
                                    <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Capacity</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {disks.map((disk, idx) => {
                                    const backendStyle = getBackendStyle(disk.backend_type);
                                    const truncatedSource = disk.source?.length > 30
                                        ? `...${disk.source.slice(-27)}`
                                        : disk.source;

                                    return (
                                        <TableRow
                                            key={idx}
                                            hover
                                            sx={{
                                                transition: 'all 0.2s ease',
                                                '&:hover': {
                                                    bgcolor: 'action.hover',
                                                    cursor: 'pointer'
                                                },
                                                borderBottom: idx === disks.length - 1 ? 'none' : 1,
                                                borderColor: 'divider'
                                            }}
                                        >
                                            <TableCell>
                                                <Typography variant="body2" fontFamily="monospace" fontWeight={600}>
                                                    {disk.target || '—'}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {disk.device_type || 'disk'}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Chip
                                                    label={backendStyle.label}
                                                    color={backendStyle.color}
                                                    size="small"
                                                    sx={{ fontWeight: 500, fontSize: '0.7rem', borderRadius: 1 }}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Tooltip title={disk.source || 'No source'} arrow>
                                                    <Typography
                                                        variant="caption"
                                                        fontFamily="monospace"
                                                        sx={{
                                                            display: 'block',
                                                            color: 'text.secondary',
                                                            overflow: 'hidden',
                                                            textOverflow: 'ellipsis',
                                                            whiteSpace: 'nowrap'
                                                        }}
                                                    >
                                                        {truncatedSource || '—'}
                                                    </Typography>
                                                </Tooltip>
                                            </TableCell>
                                            <TableCell align="right">
                                                <Typography variant="body2" fontWeight={600}>
                                                    {formatCapacity(disk.capacity_mb)}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    GiB
                                                </Typography>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </Paper>
                )}
            </Box>
        </Drawer>
    );
}
