import { apiFetch } from '../../utils/apiFetch.js';
import React, { useState, useEffect } from 'react';
import {
    Box, Grid, Card, CardContent, Typography, Button, TextField,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Dialog, DialogTitle, DialogContent, DialogActions, Chip, Alert,
    CircularProgress, Paper, Divider, IconButton
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import FolderIcon from '@mui/icons-material/Folder';
import VisibilityIcon from '@mui/icons-material/Visibility';
import CopyableCommand from '../common/CopyableCommand';

export default function ObjectStorageTab() {
    const [users, setUsers] = useState([]);
    const [buckets, setBuckets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [openUserDialog, setOpenUserDialog] = useState(false);
    const [openBucketDialog, setOpenBucketDialog] = useState(false);
    const [username, setUsername] = useState('');
    const [bucketName, setBucketName] = useState('');
    const [selectedUser, setSelectedUser] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [credentials, setCredentials] = useState(null);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const token = localStorage.getItem('ceph_hub_jwt');

            const usersRes = await apiFetch('/api/client/rgw/users', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setUsers(await usersRes.json());

            const bucketsRes = await apiFetch('/api/client/rgw/buckets', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            setBuckets(await bucketsRes.json());
        } catch (err) {
            setError('Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    const handleCreateUser = async () => {
        setSubmitting(true);
        setError('');

        try {
            const token = localStorage.getItem('ceph_hub_jwt');
            const response = await apiFetch('/api/client/rgw/users', {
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

            setCredentials(data);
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
        setSubmitting(true);
        setError('');

        try {
            const token = localStorage.getItem('ceph_hub_jwt');
            const response = await apiFetch('/api/client/rgw/buckets', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    rgw_user_id: selectedUser,
                    bucket_name: bucketName
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to create bucket');
            }

            await loadData();
            setOpenBucketDialog(false);
            setBucketName('');
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleViewCredentials = async (userId) => {
        try {
            const token = localStorage.getItem('ceph_hub_jwt');
            const response = await apiFetch(`/api/client/rgw/users/${userId}/credentials`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await response.json();
            setCredentials(data);
        } catch (err) {
            setError('Failed to load credentials');
        }
    };

    const getAwsConfigCommands = (creds) => {
        return `aws configure set aws_access_key_id ${creds.access_key} --profile ceph
aws configure set aws_secret_access_key ${creds.secret_key} --profile ceph
aws configure set region default --profile ceph`;
    };

    const getAwsUsageCommands = (endpoint) => {
        return `# List buckets
aws --profile ceph --endpoint-url ${endpoint} s3 ls

# Create bucket
aws --profile ceph --endpoint-url ${endpoint} s3 mb s3://my-bucket

# Upload file
aws --profile ceph --endpoint-url ${endpoint} s3 cp myfile.txt s3://my-bucket/

# List objects in bucket
aws --profile ceph --endpoint-url ${endpoint} s3 ls s3://my-bucket/`;
    };

    if (loading) return <CircularProgress />;

    return (
        <Box>
            <Grid container spacing={3}>
                {/* Header */}
                <Grid item xs={12}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                        <Typography variant="h6">Object Storage (S3/RGW)</Typography>
                        <Button
                            variant="contained"
                            startIcon={<AddIcon />}
                            onClick={() => setOpenUserDialog(true)}
                        >
                            Create S3 User
                        </Button>
                    </Box>
                </Grid>

                {error && (
                    <Grid item xs={12}>
                        <Alert severity="error">{error}</Alert>
                    </Grid>
                )}

                {/* S3 Users */}
                <Grid item xs={12} md={6}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>S3 Users</Typography>
                            {users.length === 0 ? (
                                <Alert severity="info">No S3 users created yet.</Alert>
                            ) : (
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Username</TableCell>
                                            <TableCell>Status</TableCell>
                                            <TableCell>Actions</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {users.map((user) => (
                                            <TableRow key={user.id}>
                                                <TableCell>{user.rgw_uid}</TableCell>
                                                <TableCell>
                                                    <Chip label={user.status} color="success" size="small" />
                                                </TableCell>
                                                <TableCell>
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => handleViewCredentials(user.id)}
                                                    >
                                                        <VisibilityIcon fontSize="small" />
                                                    </IconButton>
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => {
                                                            setSelectedUser(user.id);
                                                            setOpenBucketDialog(true);
                                                        }}
                                                    >
                                                        <FolderIcon fontSize="small" />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                </Grid>

                {/* Buckets */}
                <Grid item xs={12} md={6}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>S3 Buckets</Typography>
                            {buckets.length === 0 ? (
                                <Alert severity="info">No buckets created yet.</Alert>
                            ) : (
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Bucket Name</TableCell>
                                            <TableCell>Owner</TableCell>
                                            <TableCell>Created</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {buckets.map((bucket) => (
                                            <TableRow key={bucket.id}>
                                                <TableCell>{bucket.bucket_name}</TableCell>
                                                <TableCell>{bucket.rgw_uid}</TableCell>
                                                <TableCell>
                                                    {new Date(bucket.created_at).toLocaleDateString()}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                </Grid>

                {/* Credentials Display */}
                {credentials && (
                    <Grid item xs={12}>
                        <Paper sx={{ p: 3 }}>
                            <Typography variant="h6" gutterBottom>
                                S3 Credentials & Configuration
                            </Typography>
                            <Divider sx={{ my: 2 }} />

                            <Grid container spacing={2} sx={{ mb: 3 }}>
                                <Grid item xs={12} md={4}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Access Key
                                    </Typography>
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
                                        {credentials.access_key}
                                    </Typography>
                                </Grid>
                                <Grid item xs={12} md={4}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Secret Key
                                    </Typography>
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
                                        {credentials.secret_key}
                                    </Typography>
                                </Grid>
                                <Grid item xs={12} md={4}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        Endpoint URL
                                    </Typography>
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                                        {credentials.endpoint_url}
                                    </Typography>
                                </Grid>
                            </Grid>

                            <Typography variant="subtitle2" gutterBottom sx={{ mt: 3 }}>
                                AWS CLI Configuration
                            </Typography>
                            <CopyableCommand command={getAwsConfigCommands(credentials)} />

                            <Typography variant="subtitle2" gutterBottom sx={{ mt: 2 }}>
                                Usage Examples
                            </Typography>
                            <CopyableCommand command={getAwsUsageCommands(credentials.endpoint_url)} />

                            <Alert severity="info" sx={{ mt: 2 }}>
                                Save these credentials securely. You won't be able to retrieve the secret key later.
                            </Alert>
                        </Paper>
                    </Grid>
                )}
            </Grid>

            {/* Create User Dialog */}
            <Dialog open={openUserDialog} onClose={() => setOpenUserDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Create S3 User</DialogTitle>
                <DialogContent>
                    <Box sx={{ pt: 2 }}>
                        <TextField
                            fullWidth
                            label="Username"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            helperText="A unique identifier for this S3 user"
                        />
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenUserDialog(false)}>Cancel</Button>
                    <Button
                        onClick={handleCreateUser}
                        variant="contained"
                        disabled={submitting || !username}
                    >
                        {submitting ? <CircularProgress size={24} /> : 'Create'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Create Bucket Dialog */}
            <Dialog open={openBucketDialog} onClose={() => setOpenBucketDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Create S3 Bucket</DialogTitle>
                <DialogContent>
                    <Box sx={{ pt: 2 }}>
                        <TextField
                            fullWidth
                            label="Bucket Name"
                            value={bucketName}
                            onChange={(e) => setBucketName(e.target.value)}
                            helperText="Bucket name (lowercase, no spaces)"
                        />
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenBucketDialog(false)}>Cancel</Button>
                    <Button
                        onClick={handleCreateBucket}
                        variant="contained"
                        disabled={submitting || !bucketName}
                    >
                        {submitting ? <CircularProgress size={24} /> : 'Create'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
