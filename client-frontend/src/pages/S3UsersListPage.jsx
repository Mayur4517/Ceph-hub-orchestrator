import React, { useState, useEffect } from 'react';
import {
    Box, Typography, Button,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Dialog, DialogTitle, DialogContent, DialogActions,
    Paper, IconButton, Tooltip, Skeleton, CircularProgress, Alert, Snackbar, Chip
} from '@mui/material';
import {
    Add as AddIcon,
    Refresh as RefreshIcon,
    Visibility as VisibilityIcon,
    Delete as DeleteIcon,
    CloudQueue as CloudIcon
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import Breadcrumb from '../components/common/Breadcrumb';

export default function S3UsersListPage() {
    const navigate = useNavigate();
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [openDialog, setOpenDialog] = useState(false);
    const [username, setUsername] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState(''); const [buckets, setBuckets] = useState([]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async (showRefresh = false) => {
        try {
            if (showRefresh) setRefreshing(true);
            const token = localStorage.getItem('ceph_hub_token');

            const [usersRes, bucketsRes] = await Promise.all([
                fetch('/api/client/rgw/users', { headers: { 'Authorization': `Bearer ${token}` } }),
                fetch('/api/client/rgw/buckets', { headers: { 'Authorization': `Bearer ${token}` } })
            ]);

            const usersData = await usersRes.json();
            const bucketsData = await bucketsRes.json();

            // Add bucket count to each user
            const usersWithCounts = usersData.map(user => ({
                ...user,
                bucket_count: bucketsData.filter(b => b.rgw_uid === user.rgw_uid).length
            }));

            setUsers(usersWithCounts);
            setBuckets(bucketsData);
            setError('');
        } catch (err) {
            setError('Failed to load data: ' + err.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleCreateUser = async () => {
        setSubmitting(true);
        setError('');

        try {
            const token = localStorage.getItem('ceph_hub_token');
            const response = await fetch('/api/client/rgw/users', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ username })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to create user');
            }

            setSuccessMessage(`S3 user "${username}" created successfully`);
            await loadData();
            setOpenDialog(false);
            setUsername('');
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleViewUser = (user) => {
        navigate(`/client/storage/object/user/${user.id}`);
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
            {/* Breadcrumb */}
            <Breadcrumb items={[
                { label: 'Storage', to: '/client' },
                { label: 'Object Storage' }
            ]} />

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
                        Object Storage
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        S3-compatible object storage powered by RADOS Gateway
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
                        Create S3 User
                    </Button>
                </Box>
            </Box>

            {/* Error Alert */}
            {error && (
                <Alert severity="error" onClose={() => setError('')} sx={{ mb: 3 }}>
                    {error}
                </Alert>
            )}

            {/* Section Title */}
            <Typography variant="h6" fontWeight={600} sx={{ mb: 2 }}>
                S3 Users
            </Typography>

            {/* Main Content */}
            {users.length === 0 ? (
                <Paper sx={{
                    width: '100%',
                    p: 8,
                    textAlign: 'center',
                    border: '2px dashed',
                    borderColor: 'divider',
                    bgcolor: 'background.paper'
                }}>
                    <CloudIcon sx={{ fontSize: 72, color: 'text.disabled', mb: 2 }} />
                    <Typography variant="h6" color="text.secondary" gutterBottom>
                        No S3 users created yet
                    </Typography>
                    <Typography variant="body2" color="text.disabled" sx={{ mb: 3 }}>
                        Create your first S3 user to start using object storage
                    </Typography>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={() => setOpenDialog(true)}
                        size="large"
                    >
                        Create S3 User
                    </Button>
                </Paper>
            ) : (
                <Paper sx={{ width: '100%', overflow: 'hidden' }}>
                    <TableContainer>
                        <Table>
                            <TableHead>
                                <TableRow sx={{ bgcolor: 'background.default' }}>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Username</Typography></TableCell>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Status</Typography></TableCell>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Buckets</Typography></TableCell>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Created</Typography></TableCell>
                                    <TableCell align="right"><Typography variant="subtitle2" fontWeight={600}>Actions</Typography></TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {users.map((user) => (
                                    <TableRow
                                        key={user.id}
                                        sx={{
                                            '&:hover': { bgcolor: 'action.hover' },
                                            borderBottom: '1px solid',
                                            borderColor: 'divider',
                                            cursor: 'pointer'
                                        }}
                                        onClick={() => handleViewUser(user)}
                                    >
                                        <TableCell>
                                            <Typography variant="body2" fontWeight={500}>
                                                {user.rgw_uid}
                                            </Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Chip
                                                label={user.status?.toUpperCase() || 'ACTIVE'}
                                                color="success"
                                                size="small"
                                                sx={{ fontWeight: 500 }}
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Chip
                                                label={user.bucket_count || 0}
                                                size="small"
                                                variant="outlined"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="body2" color="text.secondary">
                                                {new Date(user.created_at).toLocaleDateString()}
                                            </Typography>
                                        </TableCell>
                                        <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                                            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                                                <Tooltip title="View Details">
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        onClick={() => handleViewUser(user)}
                                                    >
                                                        View
                                                    </Button>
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

            {/* Create Dialog */}
            <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Create S3 User</DialogTitle>
                <DialogContent>
                    <Box sx={{ mt: 2 }}>
                        <input
                            type="text"
                            placeholder="Username (e.g., backup-user)"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            style={{
                                width: '100%',
                                padding: '12px',
                                fontSize: '14px',
                                border: '1px solid rgba(255,255,255,0.2)',
                                borderRadius: '4px',
                                backgroundColor: 'rgba(255,255,255,0.05)',
                                color: 'inherit'
                            }}
                        />
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                            Lowercase letters, numbers, hyphens, and underscores only
                        </Typography>
                    </Box>
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
                    <Button
                        onClick={handleCreateUser}
                        variant="contained"
                        disabled={submitting || !username}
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
