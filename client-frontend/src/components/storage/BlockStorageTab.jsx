import React, { useState, useEffect } from 'react';
import {
    Box, Typography, Button, TextField, MenuItem, Select, FormControl, InputLabel,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Dialog, DialogTitle, DialogContent, DialogActions, Chip, Alert,
    Paper, IconButton, Tooltip, Skeleton, CircularProgress, Grid, Snackbar
} from '@mui/material';
import {
    Add as AddIcon,
    Refresh as RefreshIcon,
    Info as InfoIcon,
    Delete as DeleteIcon,
    Link as LinkIcon,
    Storage as StorageIcon
} from '@mui/icons-material';

export default function BlockStorageTab() {
    const [images, setImages] = useState([]);
    const [nodes, setNodes] = useState([]);
    const [pools, setPools] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [openDialog, setOpenDialog] = useState(false);
    const [formData, setFormData] = useState({
        poolName: '',
        name: '',
        size: '10',
        client_node_id: '',
        protocol: 'native_rbd'
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [selectedImage, setSelectedImage] = useState(null);

    // Connection dialog states
    const [openConnectDialog, setOpenConnectDialog] = useState(false);
    const [connectStep, setConnectStep] = useState(1); // 1=Select Node, 2=Select VM
    const [selectedNode, setSelectedNode] = useState(null);
    const [vms, setVms] = useState([]);
    const [loadingVms, setLoadingVms] = useState(false);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async (showRefresh = false) => {
        try {
            if (showRefresh) setRefreshing(true);
            const token = localStorage.getItem('ceph_hub_token');

            const [imagesRes, nodesRes, poolsRes] = await Promise.all([
                fetch('/api/client/rbd/images', { headers: { 'Authorization': `Bearer ${token}` } }),
                fetch('/api/client/nodes', { headers: { 'Authorization': `Bearer ${token}` } }),
                fetch('/api/client/rbd/pools', { headers: { 'Authorization': `Bearer ${token}` } })
            ]);

            setImages(await imagesRes.json());
            setNodes(await nodesRes.json());
            setPools(await poolsRes.json());
            setError('');
        } catch (err) {
            setError('Failed to load data: ' + err.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleCreate = async () => {
        setSubmitting(true);
        setError('');

        try {
            const token = localStorage.getItem('ceph_hub_token');
            const response = await fetch('/api/client/rbd/images', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to create image');
            }

            setSuccessMessage(`Block volume "${formData.name}" created successfully`);
            await loadData();
            setOpenDialog(false);
            setFormData({ poolName: '', name: '', size: '10', client_node_id: '', protocol: 'native_rbd' });
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleOpenConnect = (image) => {
        setSelectedImage(image);
        setOpenConnectDialog(true);
        setConnectStep(1);
        setSelectedNode(null);
        setVms([]);
    };

    const handleSelectNode = async (node) => {
        setSelectedNode(node);

        if (node.node_type === 'hypervisor') {
            // Load VMs from hypervisor
            setLoadingVms(true);
            try {
                const token = localStorage.getItem('ceph_hub_token');
                const response = await fetch(`/api/client/nodes/${node.id}/vms`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                const data = await response.json();
                setVms(data.vms || []);
                setConnectStep(2);
            } catch (err) {
                setError('Failed to load VMs: ' + err.message);
            } finally {
                setLoadingVms(false);
            }
        } else {
            // Direct NVMe connection for normal client
            await handleConnectNvme(node);
        }
    };

    const handleConnectNvme = async (node) => {
        setSubmitting(true);
        try {
            const token = localStorage.getItem('ceph_hub_token');
            const response = await fetch(`/api/client/rbd/images/${selectedImage.id}/connect-nvme`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ client_node_id: node.id })
            });

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || 'Connection failed');
            }

            setSuccessMessage(`Connected to ${node.ip_address}. Device: ${data.device_path}`);
            await loadData();
            setOpenConnectDialog(false);
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleAttachVm = async (vmName) => {
        setSubmitting(true);
        try {
            const token = localStorage.getItem('ceph_hub_token');
            const response = await fetch(`/api/client/rbd/images/${selectedImage.id}/attach-vm`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    hypervisor_node_id: selectedNode.id,
                    vm_name: vmName
                })
            });

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || 'Attach failed');
            }

            setSuccessMessage(`Attached to VM ${vmName} on ${selectedNode.ip_address}`);
            await loadData();
            setOpenConnectDialog(false);
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const getStatusColor = (status) => {
        const statusMap = {
            'created': 'success',
            'connected': 'info',
            'exported': 'warning',
            'error': 'error'
        };
        return statusMap[status] || 'default';
    };

    if (loading) {
        return (
            <Box sx={{ width: '100%', p: 3 }}>
                <Skeleton variant="rectangular" width="100%" height={400} />
            </Box>
        );
    }

    return (
        <Box sx={{ width: '100%', height: '100%' }}>
            {/* Page Header */}
            <Box sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                mb: 3,
                pb: 2,
                borderBottom: '1px solid',
                borderColor: 'divider'
            }}>
                <Box>
                    <Typography variant="h5" fontWeight={600} color="text.primary">
                        Block Volumes
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        Manage RBD block devices with native Ceph authentication
                    </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                    <Tooltip title="Refresh">
                        <IconButton
                            onClick={() => loadData(true)}
                            disabled={refreshing}
                            size="large"
                        >
                            <RefreshIcon />
                        </IconButton>
                    </Tooltip>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={() => setOpenDialog(true)}
                        disabled={nodes.length === 0}
                        size="large"
                        sx={{ textTransform: 'none' }}
                    >
                        Create Disk Image
                    </Button>
                </Box>
            </Box>

            {/* Warning for no nodes */}
            {nodes.length === 0 && (
                <Alert severity="warning" sx={{ mb: 3 }}>
                    No compute nodes registered. Please add a node in the Infrastructure → Compute Nodes section.
                </Alert>
            )}

            {/* Error Alert */}
            {error && (
                <Alert severity="error" onClose={() => setError('')} sx={{ mb: 3 }}>
                    {error}
                </Alert>
            )}

            {/* Main Content */}
            {images.length === 0 ? (
                <Paper sx={{
                    width: '100%',
                    p: 8,
                    textAlign: 'center',
                    border: '2px dashed',
                    borderColor: 'divider',
                    bgcolor: 'background.paper'
                }}>
                    <StorageIcon sx={{ fontSize: 72, color: 'text.disabled', mb: 2 }} />
                    <Typography variant="h6" color="text.secondary" gutterBottom>
                        No disk images created yet
                    </Typography>
                    <Typography variant="body2" color="text.disabled" sx={{ mb: 3 }}>
                        Create your first block volume to get started with persistent storage
                    </Typography>
                    {nodes.length > 0 && (
                        <Button
                            variant="contained"
                            startIcon={<AddIcon />}
                            onClick={() => setOpenDialog(true)}
                            size="large"
                        >
                            Create Disk Image
                        </Button>
                    )}
                </Paper>
            ) : (
                <Paper sx={{ width: '100%', overflow: 'hidden' }}>
                    <TableContainer>
                        <Table>
                            <TableHead>
                                <TableRow sx={{ bgcolor: 'background.default' }}>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Name</Typography></TableCell>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Pool</Typography></TableCell>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Size</Typography></TableCell>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Status</Typography></TableCell>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Created</Typography></TableCell>
                                    <TableCell align="right"><Typography variant="subtitle2" fontWeight={600}>Actions</Typography></TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {images.map((image) => (
                                    <TableRow
                                        key={image.id}
                                        sx={{
                                            '&:hover': { bgcolor: 'action.hover' },
                                            borderBottom: '1px solid',
                                            borderColor: 'divider'
                                        }}
                                    >
                                        <TableCell>
                                            <Typography variant="body2" fontWeight={500}>
                                                {image.image_name}
                                            </Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="body2" color="text.secondary">
                                                {image.pool_name}
                                            </Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="body2">
                                                {image.size_gb} GB
                                            </Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Chip
                                                label={image.status?.toUpperCase() || 'UNKNOWN'}
                                                color={getStatusColor(image.status)}
                                                size="small"
                                                sx={{ fontWeight: 500 }}
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="body2" color="text.secondary">
                                                {new Date(image.created_at).toLocaleDateString()}
                                            </Typography>
                                        </TableCell>
                                        <TableCell align="right">
                                            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                                                <Tooltip title="View Details">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => setSelectedImage(image)}
                                                    >
                                                        <InfoIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title="Delete">
                                                    <IconButton
                                                        size="small"
                                                        color="error"
                                                    >
                                                        <DeleteIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Paper>
            )}

            {/* Connection Details Panel */}
            {selectedImage && (
                <Paper sx={{ width: '100%', mt: 3, p: 3 }}>
                    <Typography variant="h6" gutterBottom>
                        Connection Information: {selectedImage.image_name}
                    </Typography>
                    <Grid container spacing={2} sx={{ mt: 1 }}>
                        <Grid item xs={12} md={4}>
                            <Typography variant="caption" color="text.secondary">Ceph User</Typography>
                            <Typography variant="body2" sx={{ fontFamily: 'monospace', mt: 0.5 }}>
                                {selectedImage.ceph_user}
                            </Typography>
                        </Grid>
                        <Grid item xs={12} md={4}>
                            <Typography variant="caption" color="text.secondary">Monitor IP</Typography>
                            <Typography variant="body2" sx={{ fontFamily: 'monospace', mt: 0.5 }}>
                                {selectedImage.mon_ip}
                            </Typography>
                        </Grid>
                        <Grid item xs={12} md={4}>
                            <Typography variant="caption" color="text.secondary">Auth Key</Typography>
                            <Typography variant="body2" sx={{
                                fontFamily: 'monospace',
                                mt: 0.5,
                                wordBreak: 'break-all'
                            }}>
                                {selectedImage.key}
                            </Typography>
                        </Grid>
                    </Grid>
                </Paper>
            )}

            {/* Create Dialog */}
            <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="md" fullWidth>
                <DialogTitle>Create Block Volume</DialogTitle>
                <DialogContent>
                    <Grid container spacing={2} sx={{ mt: 1 }}>
                        <Grid item xs={12}>
                            <FormControl fullWidth>
                                <InputLabel>Client Node</InputLabel>
                                <Select
                                    value={formData.client_node_id}
                                    onChange={(e) => setFormData({ ...formData, client_node_id: e.target.value })}
                                    label="Client Node"
                                >
                                    {nodes.map((node) => (
                                        <MenuItem key={node.id} value={node.id}>
                                            {node.ip_address} ({node.ssh_user})
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <FormControl fullWidth>
                                <InputLabel>Storage Pool</InputLabel>
                                <Select
                                    value={formData.poolName}
                                    onChange={(e) => setFormData({ ...formData, poolName: e.target.value })}
                                    label="Storage Pool"
                                >
                                    {pools.map((pool) => (
                                        <MenuItem key={pool} value={pool}>{pool}</MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField
                                fullWidth
                                label="Image Name"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="e.g., webserver-disk"
                            />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField
                                fullWidth
                                label="Size (GB)"
                                type="number"
                                value={formData.size}
                                onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                            />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <FormControl fullWidth>
                                <InputLabel>Protocol</InputLabel>
                                <Select
                                    value={formData.protocol}
                                    onChange={(e) => setFormData({ ...formData, protocol: e.target.value })}
                                    label="Protocol"
                                >
                                    <MenuItem value="native_rbd">Native RBD (Recommended)</MenuItem>
                                    <MenuItem value="nvme_tcp">NVMe-oF over TCP</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
                    <Button
                        onClick={handleCreate}
                        variant="contained"
                        disabled={submitting || !formData.poolName || !formData.name || !formData.client_node_id}
                        startIcon={submitting ? <CircularProgress size={20} /> : null}
                    >
                        {submitting ? 'Creating...' : 'Create'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Connection Dialog */}
            <Dialog open={openConnectDialog} onClose={() => setOpenConnectDialog(false)} maxWidth="md" fullWidth>
                <DialogTitle>
                    Connect {selectedImage?.image_name}
                    {selectedNode && ` to ${selectedNode.ip_address}`}
                </DialogTitle>
                <DialogContent>
                    {connectStep === 1 ? (
                        /* Step 1: Select Compute Node */
                        <Box sx={{ pt: 2 }}>
                            <Typography variant="subtitle2" gutterBottom>
                                Select target compute node:
                            </Typography>
                            <TableContainer>
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>IP Address</TableCell>
                                            <TableCell>Type</TableCell>
                                            <TableCell>Status</TableCell>
                                            <TableCell></TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {nodes.map((node) => (
                                            <TableRow
                                                key={node.id}
                                                hover
                                                sx={{ cursor: 'pointer' }}
                                                onClick={() => !submitting && handleSelectNode(node)}
                                            >
                                                <TableCell>{node.ip_address}</TableCell>
                                                <TableCell>
                                                    <Chip
                                                        label={node.node_type === 'hypervisor' ? 'Hypervisor' : 'Client'}
                                                        color={node.node_type === 'hypervisor' ? 'secondary' : 'primary'}
                                                        size="small"
                                                    />
                                                </TableCell>
                                                <TableCell>
                                                    <Chip label={node.status} size="small" color="success" />
                                                </TableCell>
                                                <TableCell align="right">
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleSelectNode(node);
                                                        }}
                                                        disabled={submitting}
                                                    >
                                                        {submitting ? <CircularProgress size={20} /> : 'Select'}
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Box>
                    ) : (
                        /* Step 2: Select VM (for hypervisors) */
                        <Box sx={{ pt: 2 }}>
                            <Button
                                size="small"
                                onClick={() => {
                                    setConnectStep(1);
                                    setSelectedNode(null);
                                    setVms([]);
                                }}
                                sx={{ mb: 2 }}
                            >
                                ← Back to nodes
                            </Button>
                            <Typography variant="subtitle2" gutterBottom>
                                Select VM on {selectedNode?.ip_address}:
                            </Typography>
                            {loadingVms ? (
                                <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
                                    <CircularProgress />
                                </Box>
                            ) : vms.length === 0 ? (
                                <Alert severity="info">No VMs found on this hypervisor</Alert>
                            ) : (
                                <TableContainer>
                                    <Table size="small">
                                        <TableHead>
                                            <TableRow>
                                                <TableCell>VM Name</TableCell>
                                                <TableCell>State</TableCell>
                                                <TableCell></TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {vms.map((vm, idx) => (
                                                <TableRow key={idx} hover>
                                                    <TableCell>{vm.name}</TableCell>
                                                    <TableCell>
                                                        <Chip
                                                            label={vm.state}
                                                            size="small"
                                                            color={vm.state.includes('running') ? 'success' : 'default'}
                                                        />
                                                    </TableCell>
                                                    <TableCell align="right">
                                                        <Button
                                                            size="small"
                                                            variant="contained"
                                                            onClick={() => handleAttachVm(vm.name)}
                                                            disabled={submitting}
                                                        >
                                                            {submitting ? <CircularProgress size={20} /> : 'Attach'}
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            )}
                        </Box>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenConnectDialog(false)}>Cancel</Button>
                </DialogActions>
            </Dialog>

            {/* Success Snackbar */}
            <Snackbar
                open={!!successMessage}
                autoHideDuration={6000}
                onClose={() => setSuccessMessage('')}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert onClose={() => setSuccessMessage('')} severity="success">
                    {successMessage}
                </Alert>
            </Snackbar>
        </Box>
    );
}
