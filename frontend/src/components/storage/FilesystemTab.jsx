import { apiFetch } from '../../utils/apiFetch.js';
import React, { useState, useEffect } from 'react';
import {
    Box, Grid, Card, CardContent, Typography, Button, TextField,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Dialog, DialogTitle, DialogContent, DialogActions, Chip, Alert,
    CircularProgress, Paper, Divider, IconButton, MenuItem, Select,
    FormControl, InputLabel
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import LinkIcon from '@mui/icons-material/Link';
import InfoIcon from '@mui/icons-material/Info';
import CopyableCommand from '../common/CopyableCommand';

export default function FilesystemTab() {
    const [subvolumes, setSubvolumes] = useState([]);
    const [nodes, setNodes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [openDialog, setOpenDialog] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        fs_name: 'cephfs'
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [selectedSubvol, setSelectedSubvol] = useState(null);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const token = localStorage.getItem('ceph_hub_jwt');

            const subvolRes = await apiFetch('/api/client/cephfs/subvolumes', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setSubvolumes(await subvolRes.json());

            const nodesRes = await apiFetch('/api/client/nodes', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setNodes(await nodesRes.json());
        } catch (err) {
            setError('Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = async () => {
        setSubmitting(true);
        setError('');

        try {
            const token = localStorage.getItem('ceph_hub_jwt');
            const response = await apiFetch('/api/client/cephfs/subvolumes', {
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

            await loadData();
            setOpenDialog(false);
            setFormData({ name: '', fs_name: 'cephfs' });
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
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

    const getFstabEntry = (subvol) => {
        return `${subvol.mon_ip}:${subvol.subvolume_path} /mnt/${subvol.subvolume_name} ceph name=${subvol.subvolume_name},secretfile=/etc/ceph/ceph.client.${subvol.subvolume_name}.secret,noatime,_netdev 0 0`;
    };

    if (loading) return <CircularProgress />;

    return (
        <Box>
            <Grid container spacing={3}>
                {/* Header */}
                <Grid item xs={12}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                        <Typography variant="h6">File System (CephFS)</Typography>
                        <Button
                            variant="contained"
                            startIcon={<AddIcon />}
                            onClick={() => setOpenDialog(true)}
                        >
                            Create Subvolume
                        </Button>
                    </Box>
                </Grid>

                {error && (
                    <Grid item xs={12}>
                        <Alert severity="error">{error}</Alert>
                    </Grid>
                )}

                {/* Subvolumes List */}
                <Grid item xs={12}>
                    {subvolumes.length === 0 ? (
                        <Alert severity="info">No CephFS subvolumes created yet.</Alert>
                    ) : (
                        <TableContainer component={Card}>
                            <Table>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Share Name</TableCell>
                                        <TableCell>Filesystem</TableCell>
                                        <TableCell>Path</TableCell>
                                        <TableCell>Mount Point</TableCell>
                                        <TableCell>Status</TableCell>
                                        <TableCell>Actions</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {subvolumes.map((subvol) => (
                                        <TableRow key={subvol.id}>
                                            <TableCell>{subvol.subvolume_name}</TableCell>
                                            <TableCell>{subvol.fs_name}</TableCell>
                                            <TableCell>
                                                <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                                                    {subvol.subvolume_path}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                {subvol.mount_point || 'Not mounted'}
                                            </TableCell>
                                            <TableCell>
                                                <Chip
                                                    label={subvol.status}
                                                    color={subvol.status === 'mounted' ? 'success' : 'default'}
                                                    size="small"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Button
                                                    size="small"
                                                    startIcon={<InfoIcon />}
                                                    onClick={() => setSelectedSubvol(subvol)}
                                                >
                                                    Mount Commands
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    )}
                </Grid>

                {/* Mount Instructions */}
                {selectedSubvol && (
                    <Grid item xs={12}>
                        <Paper sx={{ p: 3 }}>
                            <Typography variant="h6" gutterBottom>
                                Mount Instructions for {selectedSubvol.subvolume_name}
                            </Typography>
                            <Divider sx={{ my: 2 }} />

                            <Grid container spacing={2} sx={{ mb: 3 }}>
                                <Grid item xs={12} md={4}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Monitor IP
                                    </Typography>
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                                        {selectedSubvol.mon_ip}
                                    </Typography>
                                </Grid>
                                <Grid item xs={12} md={4}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Remote Path
                                    </Typography>
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                                        {selectedSubvol.subvolume_path}
                                    </Typography>
                                </Grid>
                                <Grid item xs={12} md={4}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Client ID
                                    </Typography>
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                                        {selectedSubvol.client_id}
                                    </Typography>
                                </Grid>
                            </Grid>

                            <Typography variant="subtitle2" gutterBottom>
                                Mount Commands
                            </Typography>
                            <CopyableCommand command={getMountCommands(selectedSubvol)} />

                            <Typography variant="subtitle2" gutterBottom sx={{ mt: 3 }}>
                                For Persistent Mounting (add to /etc/fstab)
                            </Typography>
                            <CopyableCommand command={getFstabEntry(selectedSubvol)} />

                            <Alert severity="info" sx={{ mt: 2 }}>
                                Run these commands on your client machine to mount the CephFS share.
                                After mounting, the share will be available at /mnt/{selectedSubvol.subvolume_name}
                            </Alert>
                        </Paper>
                    </Grid>
                )}
            </Grid>

            {/* Create Dialog */}
            <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Create CephFS Subvolume</DialogTitle>
                <DialogContent>
                    <Box sx={{ pt: 2 }}>
                        <TextField
                            fullWidth
                            label="Share Name"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            sx={{ mb: 2 }}
                            helperText="A unique name for this share (e.g., my_share)"
                        />

                        <TextField
                            fullWidth
                            label="Filesystem Name"
                            value={formData.fs_name}
                            onChange={(e) => setFormData({ ...formData, fs_name: e.target.value })}
                            helperText="Usually 'cephfs' (default)"
                        />
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
                    <Button
                        onClick={handleCreate}
                        variant="contained"
                        disabled={submitting || !formData.name}
                    >
                        {submitting ? <CircularProgress size={24} /> : 'Create'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
