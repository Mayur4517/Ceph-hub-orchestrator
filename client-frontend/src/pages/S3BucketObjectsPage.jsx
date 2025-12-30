import React, { useState, useCallback } from 'react';
import {
    Box, Typography, Button, IconButton, Tooltip,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Paper, Chip, Alert, CircularProgress, Dialog, DialogTitle,
    DialogContent, DialogActions, TextField, Snackbar
} from '@mui/material';
import {
    CloudUpload as UploadIcon,
    CreateNewFolder as FolderIcon,
    Folder as FolderOpenIcon,
    InsertDriveFile as FileIcon,
    Delete as DeleteIcon,
    Download as DownloadIcon,
    ArrowBack as BackIcon,
    Refresh as RefreshIcon
} from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';
import Breadcrumb from '../components/common/Breadcrumb';

export default function S3BucketObjectsPage() {
    const { userId, bucketId } = useParams();
    const navigate = useNavigate();

    const [objects, setObjects] = useState([]);
    const [bucket, setBucket] = useState(null);
    const [user, setUser] = useState(null);
    const [currentPrefix, setCurrentPrefix] = useState('');
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [openFolderDialog, setOpenFolderDialog] = useState(false);
    const [folderName, setFolderName] = useState('');
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [isDragging, setIsDragging] = useState(false);

    React.useEffect(() => {
        loadData();
    }, [bucketId, currentPrefix]);

    const loadData = async () => {
        try {
            setLoading(true);
            const token = localStorage.getItem('ceph_hub_token');

            // Load bucket and user info
            const bucketsRes = await fetch('/api/client/rgw/buckets', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const allBuckets = await bucketsRes.json();
            const currentBucket = allBuckets.find(b => b.id === parseInt(bucketId));
            setBucket(currentBucket);

            const usersRes = await fetch('/api/client/rgw/users', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const allUsers = await usersRes.json();
            const currentUser = allUsers.find(u => u.id === parseInt(userId));
            setUser(currentUser);

            // Load objects
            const objectsRes = await fetch(
                `/api/client/rgw/buckets/${bucketId}/objects?prefix=${encodeURIComponent(currentPrefix)}`,
                { headers: { 'Authorization': `Bearer ${token}` } }
            );
            const objectsData = await objectsRes.json();
            setObjects(objectsData.objects || []);

        } catch (err) {
            setError('Failed to load objects: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleFileUpload = async (files) => {
        if (!files || files.length === 0) return;

        setUploading(true);
        const token = localStorage.getItem('ceph_hub_token');

        try {
            for (const file of files) {
                const formData = new FormData();
                formData.append('file', file);
                formData.append('key', currentPrefix + file.name);

                await fetch(`/api/client/rgw/buckets/${bucketId}/upload`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}` },
                    body: formData
                });
            }

            setSuccessMessage(`Uploaded ${files.length} file(s) successfully`);
            await loadData();
        } catch (err) {
            setError('Upload failed: ' + err.message);
        } finally {
            setUploading(false);
            setIsDragging(false);
        }
    };

    const handleCreateFolder = async () => {
        try {
            const token = localStorage.getItem('ceph_hub_token');
            await fetch(`/api/client/rgw/buckets/${bucketId}/folder`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ prefix: currentPrefix + folderName + '/' })
            });

            setSuccessMessage(`Folder "${folderName}" created`);
            setOpenFolderDialog(false);
            setFolderName('');
            await loadData();
        } catch (err) {
            setError('Failed to create folder: ' + err.message);
        }
    };

    const handleNavigateToFolder = (folderKey) => {
        setCurrentPrefix(folderKey);
    };

    const handleNavigateUp = () => {
        const parts = currentPrefix.split('/').filter(p => p);
        parts.pop();
        setCurrentPrefix(parts.length > 0 ? parts.join('/') + '/' : '');
    };

    const handleDragOver = useCallback((e) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback((e) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    const handleDrop = useCallback((e) => {
        e.preventDefault();
        const files = Array.from(e.dataTransfer.files);
        handleFileUpload(files);
    }, [bucketId, currentPrefix]);

    const formatBytes = (bytes) => {
        if (!bytes) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    const getBreadcrumbPath = () => {
        const items = [
            { label: 'Storage', to: '/client' },
            { label: 'Object Storage', to: '/client/storage/object' },
            { label: user?.rgw_uid || 'User', to: `/client/storage/object/user/${userId}` },
            { label: bucket?.bucket_name || 'Bucket' }
        ];

        if (currentPrefix) {
            const parts = currentPrefix.split('/').filter(p => p);
            parts.forEach((part, idx) => {
                items.push({
                    label: part,
                    to: null // Current path, not clickable
                });
            });
        }

        return items;
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Box sx={{ width: '100%', height: '100%' }}>
            {/* Breadcrumb */}
            <Breadcrumb items={getBreadcrumbPath()} />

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
                        {currentPrefix && (
                            <IconButton onClick={handleNavigateUp} size="small">
                                <BackIcon />
                            </IconButton>
                        )}
                        <Typography variant="h5" fontWeight={600} color="text.primary">
                            {bucket?.bucket_name}
                        </Typography>
                    </Box>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontFamily: 'monospace' }}>
                        s3://{bucket?.bucket_name}/{currentPrefix}
                    </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                    <Tooltip title="Refresh">
                        <IconButton onClick={loadData} size="large">
                            <RefreshIcon />
                        </IconButton>
                    </Tooltip>
                    <Button
                        variant="outlined"
                        startIcon={<FolderIcon />}
                        onClick={() => setOpenFolderDialog(true)}
                        size="large"
                    >
                        New Folder
                    </Button>
                    <Button
                        variant="contained"
                        component="label"
                        startIcon={uploading ? <CircularProgress size={20} /> : <UploadIcon />}
                        disabled={uploading}
                        size="large"
                    >
                        {uploading ? 'Uploading...' : 'Upload Files'}
                        <input
                            type="file"
                            hidden
                            multiple
                            onChange={(e) => handleFileUpload(Array.from(e.target.files))}
                        />
                    </Button>
                </Box>
            </Box>

            {/* Error Alert */}
            {error && (
                <Alert severity="error" onClose={() => setError('')} sx={{ mb: 3 }}>
                    {error}
                </Alert>
            )}

            {/* Drag & Drop Zone */}
            <Paper
                sx={{
                    width: '100%',
                    p: 3,
                    mb: 3,
                    border: '2px dashed',
                    borderColor: isDragging ? 'primary.main' : 'divider',
                    bgcolor: isDragging ? 'primary.light' : 'background.default',
                    transition: 'all 0.2s',
                    cursor: 'pointer'
                }}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
            >
                <Box sx={{ textAlign: 'center' }}>
                    <UploadIcon sx={{ fontSize: 48, color: isDragging ? 'primary.main' : 'text.disabled', mb: 1 }} />
                    <Typography variant="body1" color={isDragging ? 'primary.main' : 'text.secondary'}>
                        {isDragging ? 'Drop files here' : 'Drag & drop files here or click Upload Files button'}
                    </Typography>
                </Box>
            </Paper>

            {/* Objects Table */}
            {objects.length === 0 ? (
                <Paper sx={{
                    width: '100%',
                    p: 6,
                    textAlign: 'center',
                    bgcolor: 'background.paper'
                }}>
                    <FileIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
                    <Typography variant="h6" color="text.secondary" gutterBottom>
                        This {currentPrefix ? 'folder' : 'bucket'} is empty
                    </Typography>
                    <Typography variant="body2" color="text.disabled">
                        Upload files or create folders to get started
                    </Typography>
                </Paper>
            ) : (
                <Paper sx={{ width: '100%', overflow: 'hidden' }}>
                    <TableContainer>
                        <Table>
                            <TableHead>
                                <TableRow sx={{ bgcolor: 'background.default' }}>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Name</Typography></TableCell>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Type</Typography></TableCell>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Size</Typography></TableCell>
                                    <TableCell><Typography variant="subtitle2" fontWeight={600}>Modified</Typography></TableCell>
                                    <TableCell align="right"><Typography variant="subtitle2" fontWeight={600}>Actions</Typography></TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {objects.map((obj, idx) => {
                                    const isFolder = obj.key.endsWith('/');
                                    const displayName = obj.key.replace(currentPrefix, '').replace(/\/$/, '');

                                    return (
                                        <TableRow
                                            key={idx}
                                            sx={{
                                                '&:hover': { bgcolor: 'action.hover' },
                                                cursor: isFolder ? 'pointer' : 'default'
                                            }}
                                            onClick={() => isFolder && handleNavigateToFolder(obj.key)}
                                        >
                                            <TableCell>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    {isFolder ? <FolderOpenIcon color="primary" /> : <FileIcon />}
                                                    <Typography variant="body2" fontWeight={500}>
                                                        {displayName}
                                                    </Typography>
                                                </Box>
                                            </TableCell>
                                            <TableCell>
                                                <Chip
                                                    label={isFolder ? 'Folder' : 'File'}
                                                    size="small"
                                                    color={isFolder ? 'primary' : 'default'}
                                                    variant="outlined"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="body2">
                                                    {isFolder ? '-' : formatBytes(obj.size)}
                                                </Typography>
                                            </TableCell>
                                            <TableCell>
                                                <Typography variant="body2" color="text.secondary">
                                                    {obj.last_modified ? new Date(obj.last_modified).toLocaleString() : '-'}
                                                </Typography>
                                            </TableCell>
                                            <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                                                <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                                                    {!isFolder && (
                                                        <Tooltip title="Download">
                                                            <IconButton size="small">
                                                                <DownloadIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}
                                                    <Tooltip title="Delete">
                                                        <IconButton size="small" color="error">
                                                            <DeleteIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                </Box>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Paper>
            )}

            {/* Create Folder Dialog */}
            <Dialog open={openFolderDialog} onClose={() => setOpenFolderDialog(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Create New Folder</DialogTitle>
                <DialogContent>
                    <TextField
                        fullWidth
                        label="Folder Name"
                        value={folderName}
                        onChange={(e) => setFolderName(e.target.value)}
                        placeholder="e.g., documents"
                        sx={{ mt: 2 }}
                        helperText={`Will be created at: ${currentPrefix}${folderName}/`}
                    />
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => setOpenFolderDialog(false)}>Cancel</Button>
                    <Button
                        onClick={handleCreateFolder}
                        variant="contained"
                        disabled={!folderName}
                    >
                        Create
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
