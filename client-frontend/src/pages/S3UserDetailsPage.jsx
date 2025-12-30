import React, { useState, useEffect } from 'react';
import {
    Box, Typography, Button, Tabs, Tab,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Paper, IconButton, Tooltip, Skeleton, Alert, Snackbar, Chip, Grid,
    Dialog, DialogTitle, DialogContent, DialogActions, TextField, CircularProgress
} from '@mui/material';
import {
    Add as AddIcon,
    Refresh as RefreshIcon,
    Delete as DeleteIcon,
    FolderOpen as FolderIcon,
    ContentCopy as CopyIcon,
    CloudQueue as CloudIcon
} from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';
import Breadcrumb from '../components/common/Breadcrumb';

export default function S3UserDetailsPage() {
    const { userId } = useParams();
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [buckets, setBuckets] = useState([]);
    const [credentials, setCredentials] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState(0);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [openBucketDialog, setOpenBucketDialog] = useState(false);
    const [bucketName, setBucketName] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        loadData();
    }, [userId]);

    const loadData = async () => {
        try {
            const token = localStorage.getItem('ceph_hub_token');

            // Load user details
            const userRes = await fetch(`/api/client/rgw/users`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const allUsers = await userRes.json();
            const currentUser = allUsers.find(u => u.id === parseInt(userId));

            if (!currentUser) {
                setError('User not found');
                return;
            }

            setUser(currentUser);

            // Load user's buckets
            const bucketsRes = await fetch('/api/client/rgw/buckets', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const allBuckets = await bucketsRes.json();
            const userBuckets = allBuckets.filter(b => b.rgw_uid === currentUser.rgw_uid);
            setBuckets(userBuckets);

            // Load credentials
            const credsRes = await fetch(`/api/client/rgw/users/${userId}/credentials`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const credsData = await credsRes.json();
            setCredentials(credsData);

        } catch (err) {
            setError('Failed to load user details: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateBucket = async () => {
        try {
            // Validation
            if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(bucketName) || bucketName.length < 3 || bucketName.length > 63) {
                setError('Bucket name must be 3-63 characters, lowercase, numbers, hyphens only, and start/end with alphanumeric.');
                return;
            }

            setSubmitting(true);
            setError('');
            const token = localStorage.getItem('ceph_hub_token');

            const res = await fetch('/api/client/rgw/buckets', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    rgw_user_id: user.id,
                    bucket_name: bucketName
                })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to create bucket');

            setSuccessMessage(`Bucket ${bucketName} created successfully`);
            setOpenBucketDialog(false);
            setBucketName('');
            loadData(); // Refresh list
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

    if (loading) {
        return (
            <Box sx={{ width: '100%', p: 3 }}>
                <Skeleton variant="rectangular" width="100%" height={400} />
            </Box>
        );
    }

    if (!user) {
        return (
            <Box sx={{ width: '100%', p: 3 }}>
                <Alert severity="error">User not found</Alert>
            </Box>
        );
    }

    return (
        <Box sx={{ width: '100%', height: '100%' }}>
            {/* Breadcrumb */}
            <Breadcrumb items={[
                { label: 'Storage', to: '/client' },
                { label: 'Object Storage', to: '/client/storage/object' },
                { label: user.rgw_uid }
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
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Typography variant="h5" fontWeight={600} color="text.primary">
                            {user.rgw_uid}
                        </Typography>
                        <Chip
                            label={user.status?.toUpperCase() || 'ACTIVE'}
                            color="success"
                            size="small"
                        />
                    </Box>
                    {credentials && (
                        <Grid container spacing={2} sx={{ mt: 1 }}>
                            <Grid item>
                                <Typography variant="caption" color="text.secondary">Access Key</Typography>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                                        {credentials.access_key?.substring(0, 8)}•••••
                                    </Typography>
                                </Box>
                            </Grid>
                        </Grid>
                    )}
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

            {/* Tab Content */}
            {activeTab === 0 && (
                <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                        <Typography variant="h6">Buckets</Typography>
                        <Button
                            variant="contained"
                            startIcon={<AddIcon />}
                            onClick={() => setOpenBucketDialog(true)}
                            size="medium"
                        >
                            Create Bucket
                        </Button>
                    </Box>

                    {buckets.length === 0 ? (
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
                                onClick={() => setOpenBucketDialog(true)}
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
                                        {buckets.map((bucket) => (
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
                                                            onClick={() => navigate(`/client/storage/object/user/${userId}/bucket/${bucket.id}`)}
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
