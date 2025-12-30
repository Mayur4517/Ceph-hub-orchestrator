import React, { useState, useEffect } from 'react';
import {
    Box, Typography, Button, Tabs, Tab, TextField,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Dialog, DialogTitle, DialogContent, DialogActions,
    Paper, IconButton, Tooltip, Skeleton, CircularProgress, Alert, Snackbar, Chip, Grid
} from '@mui/material';
import {
    Add as AddIcon,
    Refresh as RefreshIcon,
    Delete as DeleteIcon,
    CloudQueue as CloudIcon,
    FolderOpen as FolderIcon,
    ContentCopy as CopyIcon,
    ArrowBack as BackIcon
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';

export default function ObjectStorageTab() {
    const navigate = useNavigate();
    const [view, setView] = useState('users'); // 'users' or 'details'
    const [selectedUser, setSelectedUser] = useState(null);
    const [users, setUsers] = useState([]);
    const [buckets, setBuckets] = useState([]);
    const [credentials, setCredentials] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [activeTab, setActiveTab] = useState(0);

    // Dialogs
    const [openUserDialog, setOpenUserDialog] = useState(false);
    const [openBucketDialog, setOpenBucketDialog] = useState(false);

    // Form data
    const [username, setUsername] = useState('');
    const [bucketName, setBucketName] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');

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

    const handleViewUser = async (user) => {
        setSelectedUser(user);
        setView('details');
        setActiveTab(0);

        // Load credentials
        try {
            const token = localStorage.getItem('ceph_hub_token');
            const credsRes = await fetch(`/api/client/rgw/users/${user.id}/credentials`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const credsData = await credsRes.json();
            setCredentials(credsData);
        } catch (err) {
            console.error('Failed to load credentials:', err);
        }
    };

    const handleBackToUsers = () => {
        setView('users');
        setSelectedUser(null);
        setCredentials(null);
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
            setOpenUserDialog(false);
            setUsername('');
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleCreateBucket = async () => {
        if (!selectedUser) return;

        // Validation
        if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(bucketName) || bucketName.length < 3 || bucketName.length > 63) {
            setError('Bucket name must be 3-63 characters, lowercase, numbers, hyphens only, and start/end with alphanumeric.');
            return;
        }

        setSubmitting(true);
        setError('');

        try {
            const token = localStorage.getItem('ceph_hub_token');
            const response = await fetch('/api/client/rgw/buckets', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    rgw_user_id: selectedUser.id,
                    bucket_name: bucketName
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to create bucket');
            }

            setSuccessMessage(`Bucket "${bucketName}" created successfully`);
            await loadData();
            setOpenBucketDialog(false);
            setBucketName('');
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

    const getUserBuckets = () => {
        if (!selectedUser) return [];
        return buckets.filter(b => b.rgw_uid === selectedUser.rgw_uid);
    };

    if (loading) {
        return (
            <Box sx={{ width: '100%', p: 3 }}>
                <Skeleton variant="rectangular" width="100%" height={400} />
            </Box>
        );
    }

    // USER DETAILS VIEW
    if (view === 'details' && selectedUser) {
        return (
            <Box sx={{ width: '100%', height: '100%' }}>
                {/* Header with Back Button */}
                <Box sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    mb: 3,
                    pb: 2,
                    borderBottom: '1px solid',
                    borderColor: 'divider'
                }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <IconButton onClick={handleBackToUsers} size="small">
                            <BackIcon />
                        </IconButton>
                        <Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                <Typography variant="h5" fontWeight={600} color="text.primary">
                                    {selectedUser.rgw_uid}
                                </Typography>
                                <Chip
                                    label={selectedUser.status?.toUpperCase() || 'ACTIVE'}
                                    color="success"
                                    size="small"
                                />
                            </Box>
                            {credentials && (
                                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontFamily: 'monospace' }}>
                                    Access Key: {credentials.access_key?.substring(0, 8)}•••••
                                </Typography>
                            )}
                        </Box>
                    </Box>
                </Box>

                {/* Error Alert */}
                {error && (
                    <Alert severity="error" onClose={() => setError('')} sx={{ mb: 3 }}>
                        {error}
                    </Alert>
                )}

                {/* Tabs */}
                <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
                    <Tabs value={activeTab} onChange={(e, v) => setActiveTab(v)}>
                        <Tab label="Buckets" />
                        <Tab label="Access Keys" />
                    </Tabs>
                </Box>

                {/* Buckets Tab */}
                {activeTab === 0 && (
                    <Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                            <Typography variant="h6">Buckets</Typography>
                            <Button
                                variant="contained"
                                startIcon={<AddIcon />}
                                onClick={() => {
                                    console.log('[DEBUG] Create Bucket clicked (header)');
                                    setOpenBucketDialog(true);
                                }}
                                size="medium"
                            >
                                Create Bucket
                            </Button>
                        </Box>

                        {getUserBuckets().length === 0 ? (
                            <Paper sx={{
                                width: '100%',
                                p: 6,
                                textAlign: 'center',
                                border: '2px dashed',
                                borderColor: 'divider',
                                bgcolor: 'background.paper'
                            }}>
                                <FolderIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
                                <Typography variant="h6" color="text.secondary" gutterBottom>
                                    No buckets created yet
                                </Typography>
                                <Typography variant="body2" color="text.disabled" sx={{ mb: 3 }}>
                                    Create your first bucket to start uploading files
                                </Typography>
                                <Button
                                    variant="contained"
                                    startIcon={<AddIcon />}
                                    onClick={() => {
                                        console.log('[DEBUG] Create Bucket clicked (empty state)');
                                        setOpenBucketDialog(true);
                                    }}
                                    size="large"
                                >
                                    Create Bucket
                                </Button>
                            </Paper>
                        ) : (
                            <Paper sx={{ width: '100%', overflow: 'hidden' }}>
                                <TableContainer>
                                    <Table>
                                        <TableHead>
                                            <TableRow sx={{ bgcolor: 'background.default' }}>
                                                <TableCell><Typography variant="subtitle2" fontWeight={600}>Bucket Name</Typography></TableCell>
                                                <TableCell><Typography variant="subtitle2" fontWeight={600}>Created</Typography></TableCell>
                                                <TableCell align="right"><Typography variant="subtitle2" fontWeight={600}>Actions</Typography></TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {getUserBuckets().map((bucket) => (
                                                <TableRow
                                                    key={bucket.id}
                                                    sx={{
                                                        '&:hover': { bgcolor: 'action.hover' },
                                                        borderBottom: '1px solid',
                                                        borderColor: 'divider'
                                                    }}
                                                >
                                                    <TableCell>
                                                        <Typography variant="body2" fontWeight={500}>
                                                            {bucket.bucket_name}
                                                        </Typography>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Typography variant="body2" color="text.secondary">
                                                            {new Date(bucket.created_at).toLocaleDateString()}
                                                        </Typography>
                                                    </TableCell>
                                                    <TableCell align="right">
                                                        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                                                            <Button
                                                                size="small"
                                                                variant="outlined"
                                                                onClick={() => navigate(`/client/storage/object/user/${selectedUser.id}/bucket/${bucket.id}`)}
                                                            >
                                                                Open
                                                            </Button>
                                                            <IconButton size="small" color="error">
                                                                <DeleteIcon fontSize="small" />
                                                            </IconButton>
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
                )}

                {/* Access Keys Tab */}
                {activeTab === 1 && credentials && (
                    <Paper sx={{ p: 3 }}>
                        <Typography variant="h6" gutterBottom>
                            S3 Credentials
                        </Typography>
                        <Alert severity="warning" sx={{ mb: 3 }}>
                            Save these credentials securely. The secret key cannot be retrieved later.
                        </Alert>
                        <Grid container spacing={3}>
                            <Grid item xs={12} md={6}>
                                <Typography variant="caption" color="text.secondary">Access Key</Typography>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace', flex: 1 }}>
                                        {credentials.access_key}
                                    </Typography>
                                    <IconButton size="small" onClick={() => copyToClipboard(credentials.access_key, 'Access key')}>
                                        <CopyIcon fontSize="small" />
                                    </IconButton>
                                </Box>
                            </Grid>
                            <Grid item xs={12} md={6}>
                                <Typography variant="caption" color="text.secondary">Secret Key</Typography>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace', flex: 1, wordBreak: 'break-all' }}>
                                        {credentials.secret_key}
                                    </Typography>
                                    <IconButton size="small" onClick={() => copyToClipboard(credentials.secret_key, 'Secret key')}>
                                        <CopyIcon fontSize="small" />
                                    </IconButton>
                                </Box>
                            </Grid>
                            <Grid item xs={12}>
                                <Typography variant="caption" color="text.secondary">Endpoint URL</Typography>
                                <Typography variant="body2" sx={{ fontFamily: 'monospace', mt: 1 }}>
                                    {credentials.endpoint_url}
                                </Typography>
                            </Grid>
                        </Grid>
                    </Paper>
                )}

                {/* Create Bucket Dialog */}
                <Dialog open={openBucketDialog} onClose={() => setOpenBucketDialog(false)} maxWidth="sm" fullWidth>
                    <DialogTitle>Create Bucket</DialogTitle>
                    <DialogContent>
                        <TextField
                            fullWidth
                            label="Bucket Name"
                            value={bucketName}
                            onChange={(e) => setBucketName(e.target.value)}
                            placeholder="e.g., my-data-bucket"
                            sx={{ mt: 2 }}
                            helperText="Lowercase letters, numbers, hyphens only. Must be globally unique."
                        />
                    </DialogContent>
                    <DialogActions sx={{ p: 2 }}>
                        <Button onClick={() => setOpenBucketDialog(false)}>Cancel</Button>
                        <Button
                            onClick={handleCreateBucket}
                            variant="contained"
                            disabled={submitting || !bucketName}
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

    // S3 USERS LIST VIEW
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
                        onClick={() => setOpenUserDialog(true)}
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
                        onClick={() => setOpenUserDialog(true)}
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
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    onClick={() => handleViewUser(user)}
                                                >
                                                    View
                                                </Button>
                                                <IconButton
                                                    size="small"
                                                    color="error"
                                                >
                                                    <DeleteIcon fontSize="small" />
                                                </IconButton>
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Paper>
            )}

            {/* Create User Dialog */}
            <Dialog open={openUserDialog} onClose={() => setOpenUserDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Create S3 User</DialogTitle>
                <DialogContent>
                    <TextField
                        fullWidth
                        label="Username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="e.g., backup-user"
                        sx={{ mt: 2 }}
                        helperText="Lowercase letters, numbers, hyphens, and underscores only"
                    />
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => setOpenUserDialog(false)}>Cancel</Button>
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

            {/* Create Bucket Dialog */}
            <Dialog open={openBucketDialog} onClose={() => setOpenBucketDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Create Bucket</DialogTitle>
                <DialogContent>
                    <TextField
                        fullWidth
                        label="Bucket Name"
                        value={bucketName}
                        onChange={(e) => setBucketName(e.target.value)}
                        placeholder="e.g., my-data-bucket"
                        sx={{ mt: 2 }}
                        helperText="Lowercase letters, numbers, hyphens only. Must be globally unique."
                    />
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => setOpenBucketDialog(false)}>Cancel</Button>
                    <Button
                        onClick={handleCreateBucket}
                        variant="contained"
                        disabled={submitting || !bucketName}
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
