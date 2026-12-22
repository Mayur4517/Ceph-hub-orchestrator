import { apiFetch } from '../../utils/apiFetch.js';
import React, { useState, useEffect } from 'react';
import {
    Box, Grid, Card, CardContent, Typography, Button, TextField,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Dialog, DialogTitle, DialogContent, DialogActions, Chip, Alert,
    CircularProgress, MenuItem, Select, FormControl, InputLabel, IconButton
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DeleteIcon from '@mui/icons-material/Delete';
import CopyableCommand from '../common/CopyableCommand';

export default function ClientNodesTab() {
    const [nodes, setNodes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [openDialog, setOpenDialog] = useState(false);
    const [formData, setFormData] = useState({
        ip_address: '',
        ssh_user: 'root',
        ssh_password: ''
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        loadNodes();
    }, []);

    const loadNodes = async () => {
        try {
            const token = localStorage.getItem('ceph_hub_jwt');
            const response = await apiFetch('/api/client/nodes', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await response.json();
            setNodes(data);
        } catch (err) {
            setError('Failed to load client nodes');
        } finally {
            setLoading(false);
        }
    };

    const handleRegister = async () => {
        setSubmitting(true);
        setError('');

        try {
            const token = localStorage.getItem('ceph_hub_jwt');
            const response = await apiFetch('/api/client/nodes/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Registration failed');
            }

            await loadNodes();
            setOpenDialog(false);
            setFormData({ ip_address: '', ssh_user: 'root', ssh_password: '' });
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure you want to remove this client node?')) return;

        try {
            const token = localStorage.getItem('ceph_hub_jwt');
            await apiFetch(`/api/client/nodes/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            await loadNodes();
        } catch (err) {
            setError('Failed to delete node');
        }
    };

    if (loading) return <CircularProgress />;

    return (
        <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
                <Typography variant="h6">Registered Client Machines</Typography>
                <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={() => setOpenDialog(true)}
                >
                    Register Client Node
                </Button>
            </Box>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            {nodes.length === 0 ? (
                <Alert severity="info">
                    No client machines registered. Click "Register Client Node" to add your first machine.
                </Alert>
            ) : (
                <TableContainer component={Card}>
                    <Table>
                        <TableHead>
                            <TableRow>
                                <TableCell>IP Address</TableCell>
                                <TableCell>SSH User</TableCell>
                                <TableCell>NQN</TableCell>
                                <TableCell>Status</TableCell>
                                <TableCell>Created</TableCell>
                                <TableCell>Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {nodes.map((node) => (
                                <TableRow key={node.id}>
                                    <TableCell>{node.ip_address}</TableCell>
                                    <TableCell>{node.ssh_user}</TableCell>
                                    <TableCell>
                                        <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                                            {node.nqn ? node.nqn.substring(0, 40) + '...' : 'N/A'}
                                        </Typography>
                                    </TableCell>
                                    <TableCell>
                                        <Chip
                                            label={node.status}
                                            color={node.status === 'active' ? 'success' : 'default'}
                                            size="small"
                                        />
                                    </TableCell>
                                    <TableCell>{new Date(node.created_at).toLocaleDateString()}</TableCell>
                                    <TableCell>
                                        <IconButton size="small" onClick={() => handleDelete(node.id)}>
                                            <DeleteIcon />
                                        </IconButton>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            {/* Registration Dialog */}
            <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Register Client Machine</DialogTitle>
                <DialogContent>
                    <Box sx={{ pt: 2 }}>
                        <TextField
                            fullWidth
                            label="IP Address"
                            value={formData.ip_address}
                            onChange={(e) => setFormData({ ...formData, ip_address: e.target.value })}
                            sx={{ mb: 2 }}
                        />
                        <TextField
                            fullWidth
                            label="SSH Username"
                            value={formData.ssh_user}
                            onChange={(e) => setFormData({ ...formData, ssh_user: e.target.value })}
                            sx={{ mb: 2 }}
                        />
                        <TextField
                            fullWidth
                            label="SSH Password"
                            type="password"
                            value={formData.ssh_password}
                            onChange={(e) => setFormData({ ...formData, ssh_password: e.target.value })}
                            helperText="Required for SSH connection"
                        />
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
                    <Button
                        onClick={handleRegister}
                        variant="contained"
                        disabled={submitting || !formData.ip_address || !formData.ssh_password}
                    >
                        {submitting ? <CircularProgress size={24} /> : 'Register'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
