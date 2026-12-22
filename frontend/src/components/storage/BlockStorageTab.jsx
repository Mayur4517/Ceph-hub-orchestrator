import { apiFetch } from '../../utils/apiFetch.js';
import React, { useState, useEffect } from 'react';
import {
    Box, Grid, Card, CardContent, Typography, Button, TextField,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Dialog, DialogTitle, DialogContent, DialogActions, Chip, Alert,
    CircularProgress, MenuItem, Select, FormControl, InputLabel, IconButton,
    Paper, Divider
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import LinkIcon from '@mui/icons-material/Link';
import DeleteIcon from '@mui/icons-material/Delete';
import InfoIcon from '@mui/icons-material/Info';
import CopyableCommand from '../common/CopyableCommand';

export default function BlockStorageTab() {
    const [images, setImages] = useState([]);
    const [nodes, setNodes] = useState([]);
    const [pools, setPools] = useState([]);
    const [loading, setLoading] = useState(true);
    const [openDialog, setOpenDialog] = useState(false);
    const [formData, setFormData] = useState({
        pool: '',
        name: '',
        size: '10',
        client_node_id: ''
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [selectedImage, setSelectedImage] = useState(null);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const token = localStorage.getItem('ceph_hub_jwt');

            // Load images
            const imagesRes = await apiFetch('/api/client/rbd/images', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setImages(await imagesRes.json());

            // Load client nodes
            const nodesRes = await apiFetch('/api/client/nodes', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setNodes(await nodesRes.json());

            // Load pools
            const poolsRes = await apiFetch('/api/client/rbd/pools', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setPools(await poolsRes.json());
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
            const response = await apiFetch('/api/client/rbd/images', {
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

            await loadData();
            setOpenDialog(false);
            setFormData({ pool: '', name: '', size: '10', client_node_id: '' });
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleConnect = async (imageId) => {
        try {
            const token = localStorage.getItem('ceph_hub_jwt');
            const response = await apiFetch(`/api/client/rbd/images/${imageId}/connect`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ auto_persist: true })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to connect');
            }

            setSelectedImage(data);
            await loadData();
        } catch (err) {
            setError(err.message);
        }
    };

    const getFilesystemCommands = (device) => {
        return {
            ext4: `sudo mkfs.ext4 ${device}\nsudo mkdir -p /mnt/mydisk\nsudo mount ${device} /mnt/mydisk`,
            xfs: `sudo mkfs.xfs ${device}\nsudo mkdir -p /mnt/mydisk\nsudo mount ${device} /mnt/mydisk`
        };
    };

    if (loading) return <CircularProgress />;

    return (
        <Box>
            <Grid container spacing={3}>
                {/* Header */}
                <Grid item xs={12}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                        <Typography variant="h6">Block Storage (RBD via NVMe-oF)</Typography>
                        <Button
                            variant="contained"
                            startIcon={<AddIcon />}
                            onClick={() => setOpenDialog(true)}
                            disabled={nodes.length === 0}
                        >
                            Create Disk Image
                        </Button>
                    </Box>
                    {nodes.length === 0 && (
                        <Alert severity="warning" sx={{ mb: 2 }}>
                            Please register a client node first in the "Client Nodes" tab.
                        </Alert>
                    )}
                </Grid>

                {error && (
                    <Grid item xs={12}>
                        <Alert severity="error">{error}</Alert>
                    </Grid>
                )}

                {/* Images List */}
                <Grid item xs={12}>
                    {images.length === 0 ? (
                        <Alert severity="info">No disk images created yet.</Alert>
                    ) : (
                        <TableContainer component={Card}>
                            <Table>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Image Name</TableCell>
                                        <TableCell>Pool</TableCell>
                                        <TableCell>Size</TableCell>
                                        <TableCell>Client IP</TableCell>
                                        <TableCell>Device Path</TableCell>
                                        <TableCell>Status</TableCell>
                                        <TableCell>Actions</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {images.map((image) => (
                                        <TableRow key={image.id}>
                                            <TableCell>{image.image_name}</TableCell>
                                            <TableCell>{image.pool_name}</TableCell>
                                            <TableCell>{image.size_gb}G</TableCell>
                                            <TableCell>{image.client_ip || 'N/A'}</TableCell>
                                            <TableCell>
                                                <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                                                    {image.device_path || 'Not connected'}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Chip
                                                    label={image.status}
                                                    color={image.status === 'connected' ? 'success' : 'default'}
                                                    size="small"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                {image.status === 'exported' && (
                                                    <Button
                                                        size="small"
                                                        startIcon={<LinkIcon />}
                                                        onClick={() => handleConnect(image.id)}
                                                    >
                                                        Connect
                                                    </Button>
                                                )}
                                                {image.status === 'connected' && (
                                                    <Button
                                                        size="small"
                                                        startIcon={<InfoIcon />}
                                                        onClick={() => setSelectedImage(image)}
                                                    >
                                                        Commands
                                                    </Button>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    )}
                </Grid>

                {/* Filesystem Commands */}
                {selectedImage && selectedImage.device_path && (
                    <Grid item xs={12}>
                        <Paper sx={{ p: 3 }}>
                            <Typography variant="h6" gutterBottom>
                                Next Steps: Create Filesystem & Mount
                            </Typography>
                            <Divider sx={{ my: 2 }} />

                            <Typography variant="subtitle2" gutterBottom>
                                Option 1: Create ext4 filesystem
                            </Typography>
                            <CopyableCommand command={getFilesystemCommands(selectedImage.device_path).ext4} />

                            <Typography variant="subtitle2" gutterBottom sx={{ mt: 2 }}>
                                Option 2: Create XFS filesystem
                            </Typography>
                            <CopyableCommand command={getFilesystemCommands(selectedImage.device_path).xfs} />

                            <Alert severity="info" sx={{ mt: 2 }}>
                                Run these commands on your client machine ({selectedImage.client_ip}) to format and mount the disk.
                            </Alert>
                        </Paper>
                    </Grid>
                )}
            </Grid>

            {/* Create Dialog */}
            <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Create Block Storage Disk</DialogTitle>
                <DialogContent>
                    <Box sx={{ pt: 2 }}>
                        <FormControl fullWidth sx={{ mb: 2 }}>
                            <InputLabel>Client Node</InputLabel>
                            <Select
                                value={formData.client_node_id}
                                onChange={(e) => setFormData({ ...formData, client_node_id: e.target.value })}
                            >
                                {nodes.map((node) => (
                                    <MenuItem key={node.id} value={node.id}>
                                        {node.ip_address} ({node.ssh_user})
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <FormControl fullWidth sx={{ mb: 2 }}>
                            <InputLabel>Storage Pool</InputLabel>
                            <Select
                                value={formData.pool}
                                onChange={(e) => setFormData({ ...formData, pool: e.target.value })}
                            >
                                {pools.map((pool) => (
                                    <MenuItem key={pool} value={pool}>{pool}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <TextField
                            fullWidth
                            label="Image Name"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            sx={{ mb: 2 }}
                            helperText="Example: mydisk1"
                        />

                        <TextField
                            fullWidth
                            label="Size (GB)"
                            type="number"
                            value={formData.size}
                            onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                            helperText="Example: 10, 20, 100"
                        />
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
                    <Button
                        onClick={handleCreate}
                        variant="contained"
                        disabled={submitting || !formData.pool || !formData.name || !formData.client_node_id}
                    >
                        {submitting ? <CircularProgress size={24} /> : 'Create'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
