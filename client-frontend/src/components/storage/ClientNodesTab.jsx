import React, { useState, useEffect } from 'react';
import {
    Box, Typography, Button, TextField, MenuItem, Select, FormControl, InputLabel,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Dialog, DialogTitle, DialogContent, DialogActions, CircularProgress, Alert, Paper, Chip, IconButton
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DeleteIcon from '@mui/icons-material/Delete';
import CopyableCommand from '../common/CopyableCommand';

export default function ClientNodesTab(props) {
    const [nodes, setNodes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [openDialog, setOpenDialog] = useState(false);
    const [formData, setFormData] = useState({
        ip_address: '',
        ssh_user: 'root',
        ssh_password: '',
        node_type: 'client'
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        loadNodes();
    }, []);

    const loadNodes = async () => {
        try {
            const token = localStorage.getItem('ceph_hub_token');
            const response = await fetch('/api/client/nodes', {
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
            const token = localStorage.getItem('ceph_hub_token');
            const response = await fetch('/api/client/nodes/register', {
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
            setFormData({ ip_address: '', ssh_user: 'root', ssh_password: '', node_type: 'client' });
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure you want to remove this client node?')) return;

        try {
            const token = localStorage.getItem('ceph_hub_token');
            await fetch(`/api/client/nodes/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            await loadNodes();
        } catch (err) {
            setError('Failed to delete node');
        }
    };

    const handleNodeClick = (node) => {
        console.log('[DEBUG] Node clicked:', node.ip_address, 'type:', node.node_type, 'has_libvirt:', node.has_libvirt);
        console.log('[DEBUG] onSelectHypervisor callback exists?', !!props.onSelectHypervisor);
        if ((node.node_type === 'hypervisor' || node.has_libvirt) && props.onSelectHypervisor) {
            console.log('[DEBUG] Calling onSelectHypervisor with nodeId:', node.id);
            props.onSelectHypervisor(node.id);
        } else {
            console.log('[DEBUG] Not calling callback - either not hypervisor/libvirt or callback missing');
        }
    };

    if (loading) return <CircularProgress />;

    return (
        <Box sx={{ width: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                <Typography variant="h6">Compute Nodes</Typography>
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
                <Paper sx={{ p: 4, textAlign: 'center' }}>
                    <Typography color="text.secondary">No client nodes registered yet</Typography>
                </Paper>
            ) : (
                <TableContainer component={Paper}>
                    <Table>
                        <TableHead>
                            <TableRow>
                                <TableCell>IP Address</TableCell>
                                <TableCell>SSH User</TableCell>
                                <TableCell>Node Type</TableCell>
                                <TableCell>NQN</TableCell>
                                <TableCell>Status</TableCell>
                                <TableCell>Created</TableCell>
                                <TableCell>Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {nodes.map((node) => (
                                <TableRow
                                    key={node.id}
                                    onClick={() => handleNodeClick(node)}
                                    sx={{
                                        cursor: node.node_type === 'hypervisor' ? 'pointer' : 'default',
                                        '&:hover': node.node_type === 'hypervisor' ? { bgcolor: 'action.hover' } : {}
                                    }}
                                >
                                    <TableCell>{node.ip_address}</TableCell>
                                    <TableCell>{node.ssh_user}</TableCell>
                                    <TableCell>
                                        <Chip
                                            label={node.node_type === 'hypervisor' ? 'Hypervisor' : 'Client'}
                                            color={node.node_type === 'hypervisor' ? 'secondary' : 'primary'}
                                            size="small"
                                        />
                                    </TableCell>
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
                                        <IconButton
                                            size="small"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleDelete(node.id);
                                            }}
                                        >
                                            <DeleteIcon />
                                        </IconButton>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Register Client Node</DialogTitle>
                <DialogContent>
                    <Box sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <TextField
                            fullWidth
                            label="IP Address"
                            value={formData.ip_address}
                            onChange={(e) => setFormData({ ...formData, ip_address: e.target.value })}
                        />
                        <TextField
                            fullWidth
                            label="SSH User"
                            value={formData.ssh_user}
                            onChange={(e) => setFormData({ ...formData, ssh_user: e.target.value })}
                        />
                        <TextField
                            fullWidth
                            type="password"
                            label="SSH Password"
                            value={formData.ssh_password}
                            onChange={(e) => setFormData({ ...formData, ssh_password: e.target.value })}
                        />
                        <FormControl fullWidth>
                            <InputLabel>Node Type</InputLabel>
                            <Select
                                value={formData.node_type}
                                onChange={(e) => setFormData({ ...formData, node_type: e.target.value })}
                                label="Node Type"
                            >
                                <MenuItem value="client">Normal Client (NVMe/TCP)</MenuItem>
                                <MenuItem value="hypervisor">Hypervisor (KVM/QEMU)</MenuItem>
                            </Select>
                        </FormControl>
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
                    <Button
                        onClick={handleRegister}
                        variant="contained"
                        disabled={submitting || !formData.ip_address}
                    >
                        {submitting ? <CircularProgress size={20} /> : 'Register'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
