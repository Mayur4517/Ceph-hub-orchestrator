import React, { useState, useEffect } from 'react';
import {
    Box, Typography, Button, TextField,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Dialog, DialogTitle, DialogContent, DialogActions, Chip, Alert,
    Paper, IconButton, Tooltip, Skeleton, CircularProgress, Grid, Snackbar, Collapse
} from '@mui/material';
import {
    Add as AddIcon,
    Refresh as RefreshIcon,
    Info as InfoIcon,
    Delete as DeleteIcon,
    FolderOpen as FolderIcon,
    ContentCopy as CopyIcon
} from '@mui/icons-material';

export default function FilesystemTab() {
    const [subvolumes, setSubvolumes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [openDialog, setOpenDialog] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        fs_name: 'cephfs'
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [selectedSubvol, setSelectedSubvol] = useState(null);
    const [showMountInfo, setShowMountInfo] = useState(false);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async (showRefresh = false) => {
        try {
            if (showRefresh) setRefreshing(true);
            const token = localStorage.getItem('ceph_hub_token');

            const subvolRes = await fetch('/api/client/cephfs/subvolumes', {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            setSubvolumes(await subvolRes.json());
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
            const response = await fetch('/api/client/cephfs/subvolumes', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to create subvolume');
            }

            setSuccessMessage(`CephFS subvolume "${formData.name}" created successfully`);
            await loadData();
            setOpenDialog(false);
            setFormData({ name: '', fs_name: 'cephfs' });
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const copyToClipboard = async (text, label) => {
        try {
            await navigator.clipboard.writeText(text);
            setSuccessMessage(`${label} copied to clipboard`);
        } catch (err) {
            const textArea = document.createElement('textarea');
            textArea.value = text;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            setSuccessMessage(`${label} copied to clipboard`);
        }
    };

    const handleToggleMountInfo = (subvol) => {
        if (selectedSubvol?.id === subvol.id && showMountInfo) {
            setShowMountInfo(false);
            setSelectedSubvol(null);
        } else {
            setSelectedSubvol(subvol);
            setShowMountInfo(true);
        }
    };

    const getMountCommands = (subvol) => {
        return `# Install ceph-common (if not installed)
sudo apt install -y ceph-common

# Create mount point
sudo mkdir -p /mnt/${subvol.subvolume_name}

# Save secret key
echo "${subvol.secret_key}" | sudo tee /etc/ceph/ceph.client.${subvol.subvolume_name}.secret
sudo chmod 600 /etc/ceph/ceph.client.${subvol.subvolume_name}.secret

# Mount CephFS
sudo mount -t ceph ${subvol.mon_ip}:${subvol.subvolume_path} /mnt/${subvol.subvolume_name} \\
  -o name=${subvol.subvolume_name},secretfile=/etc/ceph/ceph.client.${subvol.subvolume_name}.secret`;
    };

    const getStatusColor = (status) => {
        const statusMap = {
            'created': 'success',
            'mounted': 'info',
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
                        File Systems (CephFS)
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        POSIX-compliant distributed file system with subvolume isolation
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
                        size="large"
                        sx={{ textTransform: 'none' }}
                    >
                        Create Subvolume
                    </Button>
                </Box>
            </Box>

            {/* Error Alert */}
            {error && (
                <Alert severity="error" onClose={() => setError('')} sx={{ mb: 3 }}>
                    {error}
                </Alert>
            )}

            {/* Main Content */}
            {subvolumes.length === 0 ? (
                <Paper sx={{
                    width: '100%',
                    p: 8,
                    textAlign: 'center',
                    border: '2px dashed',
                    borderColor: 'divider',
                    bgcolor: 'background.paper'
                }}>
                    <FolderIcon sx={{ fontSize: 72, color: 'text.disabled', mb: 2 }} />
                    <Typography variant="h6" color="text.secondary" gutterBottom>
                        No CephFS subvolumes created yet
                    </Typography>
                    <Typography variant="body2" color="text.disabled" sx={{ mb: 3 }}>
                        Create your first subvolume to get started with distributed file storage
                    </Typography>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={() => setOpenDialog(true)}
                        size="large"
                    >
                        Create Subvolume
                    </Button>
                </Paper>
            ) : (
                <>
                    <Paper sx={{ width: '100%', overflow: 'hidden' }}>
                        <TableContainer>
                            <Table>
                                <TableHead>
                                    <TableRow sx={{ bgcolor: 'background.default' }}>
                                        <TableCell><Typography variant="subtitle2" fontWeight={600}>Share Name</Typography></TableCell>
                                        <TableCell><Typography variant="subtitle2" fontWeight={600}>Filesystem</Typography></TableCell>
                                        <TableCell><Typography variant="subtitle2" fontWeight={600}>Path</Typography></TableCell>
                                        <TableCell><Typography variant="subtitle2" fontWeight={600}>Status</Typography></TableCell>
                                        <TableCell align="right"><Typography variant="subtitle2" fontWeight={600}>Actions</Typography></TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {subvolumes.map((subvol) => (
                                        <TableRow
                                            key={subvol.id}
                                            sx={{
                                                '&:hover': { bgcolor: 'action.hover' },
                                                borderBottom: '1px solid',
                                                borderColor: 'divider'
                                            }}
                                        >
                                            <TableCell>
                                                <Typography variant="body2" fontWeight={500}>
                                                    {subvol.subvolume_name}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="body2" color="text.secondary">
                                                    {subvol.fs_name}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                                                    {subvol.subvolume_path}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Chip
                                                    label={subvol.status?.toUpperCase() || 'CREATED'}
                                                    color={getStatusColor(subvol.status)}
                                                    size="small"
                                                    sx={{ fontWeight: 500 }}
                                                />
                                            </TableCell>
                                            <TableCell align="right">
                                                <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                                                    <Tooltip title="Mount Instructions">
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => handleToggleMountInfo(subvol)}
                                                            color={selectedSubvol?.id === subvol.id && showMountInfo ? 'primary' : 'default'}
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

                    {/* Mount Instructions Panel */}
                    <Collapse in={showMountInfo && selectedSubvol}>
                        {selectedSubvol && (
                            <Paper sx={{ width: '100%', mt: 3, p: 3 }}>
                                <Typography variant="h6" gutterBottom>
                                    Mount Instructions: {selectedSubvol.subvolume_name}
                                </Typography>

                                <Grid container spacing={2} sx={{ mt: 1, mb: 2 }}>
                                    <Grid item xs={12} md={4}>
                                        <Typography variant="caption" color="text.secondary">Monitor IP</Typography>
                                        <Typography variant="body2" sx={{ fontFamily: 'monospace', mt: 0.5 }}>
                                            {selectedSubvol.mon_ip}
                                        </Typography>
                                    </Grid>
                                    <Grid item xs={12} md={4}>
                                        <Typography variant="caption" color="text.secondary">Remote Path</Typography>
                                        <Typography variant="body2" sx={{ fontFamily: 'monospace', mt: 0.5, wordBreak: 'break-all' }}>
                                            {selectedSubvol.subvolume_path}
                                        </Typography>
                                    </Grid>
                                    <Grid item xs={12} md={4}>
                                        <Typography variant="caption" color="text.secondary">Client ID</Typography>
                                        <Typography variant="body2" sx={{ fontFamily: 'monospace', mt: 0.5 }}>
                                            {selectedSubvol.client_id}
                                        </Typography>
                                    </Grid>
                                </Grid>

                                <Box sx={{
                                    bgcolor: 'background.default',
                                    p: 2,
                                    borderRadius: 1,
                                    position: 'relative',
                                    mt: 2
                                }}>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                                        <Typography variant="subtitle2">Mount Commands</Typography>
                                        <Tooltip title="Copy commands">
                                            <IconButton
                                                size="small"
                                                onClick={() => copyToClipboard(getMountCommands(selectedSubvol), 'Mount commands')}
                                            >
                                                <CopyIcon fontSize="small" />
                                            </IconButton>
                                        </Tooltip>
                                    </Box>
                                    <Typography
                                        component="pre"
                                        sx={{
                                            fontFamily: 'monospace',
                                            fontSize: '0.85rem',
                                            whiteSpace: 'pre-wrap',
                                            wordBreak: 'break-all',
                                            m: 0
                                        }}
                                    >
                                        {getMountCommands(selectedSubvol)}
                                    </Typography>
                                </Box>

                                <Alert severity="info" sx={{ mt: 2 }}>
                                    Run these commands on your client machine to mount the CephFS share at /mnt/{selectedSubvol.subvolume_name}
                                </Alert>
                            </Paper>
                        )}
                    </Collapse>
                </>
            )}

            {/* Create Dialog */}
            <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Create CephFS Subvolume</DialogTitle>
                <DialogContent>
                    <Grid container spacing={2} sx={{ mt: 1 }}>
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Share Name"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="e.g., team-share"
                                helperText="Unique name for this subvolume"
                            />
                        </Grid>

                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Filesystem Name"
                                value={formData.fs_name}
                                onChange={(e) => setFormData({ ...formData, fs_name: e.target.value })}
                                helperText="Usually 'cephfs' (default)"
                            />
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
                    <Button
                        onClick={handleCreate}
                        variant="contained"
                        disabled={submitting || !formData.name}
                        startIcon={submitting ? <CircularProgress size={20} /> : null}
                    >
                        {submitting ? 'Creating...' : 'Create'}
                    </Button>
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
