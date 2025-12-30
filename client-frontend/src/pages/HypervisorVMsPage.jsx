import React, { useState, useEffect } from 'react';
import {
    Box, Typography, Button,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Paper, IconButton, Tooltip, Skeleton, Alert, Chip
} from '@mui/material';
import {
    Add as AddIcon,
    Refresh as RefreshIcon,
    Delete as DeleteIcon,
    Computer as ComputerIcon
} from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';

export default function HypervisorVMsPage() {
    const { nodeId } = useParams();
    const navigate = useNavigate();
    const [node, setNode] = useState(null);
    const [vms, setVms] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        loadData();
    }, [nodeId]);

    const loadData = async () => {
        try {
            const token = localStorage.getItem('ceph_hub_token');

            // Get node details
            const nodesRes = await fetch('/api/client/nodes', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const allNodes = await nodesRes.json();
            const currentNode = allNodes.find(n => n.id === parseInt(nodeId));

            if (!currentNode) {
                setError('Hypervisor node not found');
                setLoading(false);
                return;
            }

            setNode(currentNode);

            // Load VMs
            const vmsRes = await fetch(`/api/client/nodes/${nodeId}/vms`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!vmsRes.ok) {
                throw new Error('Failed to load VMs');
            }

            const vmsData = await vmsRes.json();
            setVms(vmsData.vms || []);
            setError('');
        } catch (err) {
            setError('Failed to load VMs: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <Box sx={{ width: '100%', p: 3 }}>
                <Skeleton variant="rectangular" width="100%" height={400} />
            </Box>
        );
    }

    if (!node) {
        return (
            <Box sx={{ width: '100%', p: 3 }}>
                <Alert severity="error">{error || 'Node not found'}</Alert>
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
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <IconButton onClick={() => navigate('/client')} size="small">
                            <Typography>←</Typography>
                        </IconButton>
                        <Typography variant="h5" fontWeight={600} color="text.primary">
                            Virtual Machines
                        </Typography>
                        <Chip label="Hypervisor" color="secondary" size="small" />
                    </Box>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, ml: 5 }}>
                        {node.hostname || node.ip_address} ({node.ip_address})
                    </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                    <Tooltip title="Refresh">
                        <IconButton onClick={() => loadData()} size="large">
                            <RefreshIcon />
                        </IconButton>
                    </Tooltip>
                </Box>
            </Box>

            {/* Error Alert */}
            {error && (
                <Alert severity="error" onClose={() => setError('')} sx={{ mb: 3 }}>
                    {error}
                </Alert>
            )}

            {/* VMs List */}
            {vms.length === 0 ? (
                <Paper sx={{
                    width: '100%',
                    p: 8,
                    textAlign: 'center',
                    border: '2px dashed',
                    borderColor: 'divider',
                    bgcolor: 'background.paper'
                }}>
                    <ComputerIcon sx={{ fontSize: 72, color: 'text.disabled', mb: 2 }} />
                    <Typography variant="h6" color="text.secondary" gutterBottom>
                        No virtual machines found
                    </Typography>
                    <Typography variant="body2" color="text.disabled">
                        No VMs are currently running on this hypervisor
                    </Typography>
                </Paper>
            ) : (
                <Paper sx={{ width: '100%', overflow: 'hidden' }}>
                    <TableContainer>
                        <Table>
                            <TableHead>
                                <TableRow sx={{ bgcolor: 'background.default' }}>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>VM Name</Typography></TableCell>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>ID</Typography></TableCell>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>State</Typography></TableCell>
                                    <TableCell align="right"><Typography variant="subtitle2" fontWeight={600}>Actions</Typography></TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {vms.map((vm, index) => (
                                    <TableRow
                                        key={index}
                                        sx={{
                                            '&:hover': { bgcolor: 'action.hover' },
                                            borderBottom: '1px solid',
                                            borderColor: 'divider'
                                        }}
                                    >
                                        <TableCell>
                                            <Typography variant="body2" fontWeight={500}>
                                                {vm.name}
                                            </Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="body2" color="text.secondary">
                                                {vm.id || 'N/A'}
                                            </Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Chip
                                                label={vm.state}
                                                size="small"
                                                color={vm.state.includes('running') ? 'success' : 'default'}
                                                sx={{ fontWeight: 500 }}
                                            />
                                        </TableCell>
                                        <TableCell align="right">
                                            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                                                <Tooltip title="Manage VM">
                                                    <IconButton size="small">
                                                        <ComputerIcon fontSize="small" />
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
        </Box>
    );
}
