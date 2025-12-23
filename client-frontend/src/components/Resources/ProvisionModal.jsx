import React, { useState, useEffect, useRef } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    Box,
    Typography,
    Alert,

    ToggleButton,
    ToggleButtonGroup,
    IconButton,
    LinearProgress,
    Select,
    MenuItem,
    FormControl,
    InputLabel
} from '@mui/material';
import { Close as CloseIcon, Refresh as RefreshIcon } from '@mui/icons-material';

const ProvisionModal = ({ isOpen, onClose, type, onProvision, user }) => {
    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState({
        name: '',
        size: 100,
        host: '',
        ip: '',
        username: '',
        password: '',
        sshKey: '',
        protocol: 'nvme',
        node_type: 'client',
        pool: '',
        client_node_id: '',
        fs_name: 'cephfs'
    });
    const [logs, setLogs] = useState([]);
    const [pools, setPools] = useState([]);
    const [clientNodes, setClientNodes] = useState([]);
    const [loading, setLoading] = useState(false);
    const logsInterval = useRef(null);

    useEffect(() => {
        if (isOpen) {
            setStep(1);
            setFormData({
                name: '',
                size: 100,
                host: '',
                ip: '',
                username: '',
                password: '',
                sshKey: '',
                protocol: 'nvme',
                pool: '',
                client_node_id: '',
                fs_name: 'cephfs'
            });
            setLogs([]);

            // Load pools and client nodes for block/cephfs storage
            if (type === 'block') {
                loadPools();
                loadClientNodes();
            } else if (type === 'cephfs') {
                loadClientNodes();
            }
        }
        return () => {
            if (logsInterval.current) clearInterval(logsInterval.current);
        };
    }, [isOpen, type]);

    const loadPools = async () => {
        try {
            const token = localStorage.getItem('ceph_hub_token');
            const res = await fetch('/api/client/rbd/pools', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setPools(data);
                if (data.length > 0) {
                    if (data.length > 0) { setFormData(prev => ({ ...prev, pool: data[0] })); }
                }
            }
        } catch (err) {
            console.error('Failed to load pools:', err);
        }
    };

    const loadClientNodes = async () => {
        try {
            const token = localStorage.getItem('ceph_hub_token');
            const res = await fetch('/api/client/nodes', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setClientNodes(data);
            }
        } catch (err) {
            console.error('Failed to load client nodes:', err);
        }
    };

    const getTitle = () => {
        switch (type) {
            case 'block': return 'Create Block Volume';
            case 'object': return 'Create S3 User';
            case 'cephfs': return 'Create File System Share';
            case 'node': return 'Register Client Machine';
            default: return 'Create Resource';
        }
    };

    const handleCreate = async () => {
        setStep(3);
        setLogs([]);

        try {
            const token = localStorage.getItem('ceph_hub_token');

            if (type === 'node') {
                // Register client node
                setLogs(prev => [...prev, `Connecting to ${formData.ip}...`]);

                const res = await fetch('/api/client/nodes/register', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        ip_address: formData.ip,
                        ssh_user: formData.username,
                        ssh_password: formData.password,
                        node_type: formData.node_type
                    })
                });

                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.error || 'Registration failed');
                }

                const node = await res.json();
                setLogs(prev => [...prev, 'SSH connection verified']);
                setLogs(prev => [...prev, `Retrieved NQN: ${node.nqn?.substring(0, 40)}...`]);
                setLogs(prev => [...prev, 'Node registered successfully']);

                setTimeout(() => {
                    onProvision(node);
                    onClose();
                }, 1000);

            } else if (type === 'block') {
                // Create RBD image
                if (!formData.client_node_id) {
                    throw new Error('Please select a client node first');
                }

                setLogs(prev => [...prev, `Creating ${formData.size}GB RBD image...`]);

                const res = await fetch('/api/client/rbd/images', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        poolName: formData.pool,
                        name: formData.name,
                        size: formData.size.toString(),
                        client_node_id: formData.client_node_id,
                        protocol: formData.protocol || 'nvme'
                    })
                });

                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.error || 'Creation failed');
                }

                const image = await res.json();
                setLogs(prev => [...prev, 'RBD image created']);
                setLogs(prev => [...prev, 'Exported via NVMe-oF']);
                setLogs(prev => [...prev, `Subsystem NQN: ${image.subsystem_nqn?.substring(0, 40)}...`]);

                setTimeout(() => {
                    onProvision({ ...image, protocol: 'nvme', status: 'Ready' });
                    onClose();
                }, 1000);

            } else if (type === 'object') {
                // Create S3 user
                setLogs(prev => [...prev, `Creating S3 user: ${formData.name}...`]);

                const res = await fetch('/api/client/rgw/users', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        username: formData.name
                    })
                });

                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.error || 'Creation failed');
                }

                const s3User = await res.json();
                setLogs(prev => [...prev, 'S3 user created']);
                setLogs(prev => [...prev, `Access Key: ${s3User.access_key}`]);
                setLogs(prev => [...prev, `Endpoint: ${s3User.endpoint_url}`]);

                setTimeout(() => {
                    onProvision({ ...s3User, name: formData.name, status: 'Ready' });
                    onClose();
                }, 1000);

            } else if (type === 'cephfs') {
                // Create CephFS subvolume
                setLogs(prev => [...prev, `Creating CephFS subvolume: ${formData.name}...`]);

                const res = await fetch('/api/client/cephfs/subvolumes', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        name: formData.name,
                        fs_name: formData.fs_name
                    })
                });

                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.error || 'Creation failed');
                }

                const subvol = await res.json();
                setLogs(prev => [...prev, 'Subvolume created']);
                setLogs(prev => [...prev, `Path: ${subvol.subvolume_path}`]);
                setLogs(prev => [...prev, `Client ID: ${subvol.client_id}`]);

                setTimeout(() => {
                    onProvision({ ...subvol, name: formData.name, status: 'Ready' });
                    onClose();
                }, 1000);
            }

        } catch (err) {
            setLogs(prev => [...prev, `Error: ${err.message}`]);
        }
    };

    return (
        <Dialog open={isOpen} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
                <Typography variant="subtitle1" fontWeight={600}>{getTitle()}</Typography>
                <IconButton onClick={onClose} size="small"><CloseIcon /></IconButton>
            </DialogTitle>

            <DialogContent sx={{ p: 3 }}>
                {step === 1 && (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                        {type === 'node' ? (
                            <>
                                <Alert severity="info" sx={{ mb: 1 }}>
                                    Provide SSH credentials for the client machine. The user must have sudo privileges.
                                </Alert>

                                <FormControl fullWidth size="small" sx={{ mb: 2 }}>
                                    <InputLabel>Node Type *</InputLabel>
                                    <Select
                                        value={formData.node_type}
                                        onChange={e => setFormData({ ...formData, node_type: e.target.value })}
                                        label="Node Type *"
                                    >
                                        <MenuItem value="client">Client Node (NVMe/TCP)</MenuItem>
                                        <MenuItem value="hypervisor">Hypervisor (libvirt)</MenuItem>
                                    </Select>
                                </FormControl>

                                <Box>
                                    <Typography variant="caption" fontWeight={600} sx={{ mb: 0.5, display: 'block' }}>IP Address *</Typography>
                                    <TextField
                                        fullWidth size="small" placeholder="10.0.0.x"
                                        value={formData.ip} onChange={e => setFormData({ ...formData, ip: e.target.value })}
                                    />
                                </Box>

                                <Box sx={{ display: 'flex', gap: 2 }}>
                                    <Box sx={{ flex: 1 }}>
                                        <Typography variant="caption" fontWeight={600} sx={{ mb: 0.5, display: 'block' }}>Username *</Typography>
                                        <TextField
                                            fullWidth size="small" placeholder="root"
                                            value={formData.username} onChange={e => setFormData({ ...formData, username: e.target.value })}
                                        />
                                    </Box>
                                    <Box sx={{ flex: 1 }}>
                                        <Typography variant="caption" fontWeight={600} sx={{ mb: 0.5, display: 'block' }}>Password *</Typography>
                                        <TextField
                                            fullWidth size="small" type="password" placeholder="••••••••"
                                            value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })}
                                        />
                                    </Box>
                                </Box>
                            </>
                        ) : type === 'block' ? (
                            <>
                                {clientNodes.length === 0 && (
                                    <Alert severity="warning" sx={{ mb: 1 }}>
                                        Please register a client machine first in the "Compute Nodes" tab.
                                    </Alert>
                                )}

                                <FormControl fullWidth size="small">
                                    <InputLabel>Protocol *</InputLabel>
                                    <Select
                                        value={formData.protocol}
                                        onChange={e => setFormData({ ...formData, protocol: e.target.value })}
                                        label="Protocol *"
                                    >
                                        <MenuItem value="nvme">NVMe/TCP (Direct Access)</MenuItem>
                                        <MenuItem value="native_rbd">Native RBD (Hypervisor/libvirt)</MenuItem>
                                    </Select>
                                </FormControl>

                                <FormControl fullWidth size="small">
                                    <InputLabel>{formData.protocol === 'native_rbd' ? 'Hypervisor Node *' : 'Client Node *'}</InputLabel>
                                    <Select
                                        value={formData.client_node_id}
                                        onChange={e => setFormData({ ...formData, client_node_id: e.target.value })}
                                        label={formData.protocol === 'native_rbd' ? 'Hypervisor Node *' : 'Client Node *'}
                                    >
                                        {clientNodes.filter(node => formData.protocol === 'native_rbd' ? node.has_libvirt : true).map(node => (
                                            <MenuItem key={node.id} value={node.id}>
                                                {node.ip_address} ({node.ssh_user})
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>

                                <FormControl fullWidth size="small">
                                    <InputLabel>Storage Pool *</InputLabel>
                                    <Select
                                        value={formData.pool}
                                        onChange={e => setFormData({ ...formData, pool: e.target.value })}
                                        label="Storage Pool *"
                                    >
                                        {pools.map(pool => (
                                            <MenuItem key={pool} value={pool}>{pool}</MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>

                                <Box>
                                    <Typography variant="caption" fontWeight={600} sx={{ mb: 0.5, display: 'block' }}>Image Name *</Typography>
                                    <TextField
                                        fullWidth size="small" placeholder="my-disk"
                                        value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    />
                                </Box>

                                <Box>
                                    <Typography variant="caption" fontWeight={600} sx={{ mb: 0.5, display: 'block' }}>Size (GB) *</Typography>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="number"
                                        placeholder="Enter size in GB"
                                        value={formData.size}
                                        onChange={(e) => {
                                            const val = parseInt(e.target.value) || 0;
                                            setFormData({ ...formData, size: val });
                                        }}
                                        inputProps={{ min: 1, max: 10000 }}
                                        helperText="Enter the size in GB (e.g., 100 for 100GB)"
                                    />
                                </Box>
                            </>
                        ) : type === 'object' ? (
                            <>
                                <Box>
                                    <Typography variant="caption" fontWeight={600} sx={{ mb: 0.5, display: 'block' }}>S3 Username *</Typography>
                                    <TextField
                                        fullWidth size="small" placeholder="my-s3-user"
                                        value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    />
                                </Box>
                                <Alert severity="info">
                                    Access credentials will be displayed after creation. Save them securely.
                                </Alert>
                            </>
                        ) : type === 'cephfs' ? (
                            <>
                                <Box>
                                    <Typography variant="caption" fontWeight={600} sx={{ mb: 0.5, display: 'block' }}>Share Name *</Typography>
                                    <TextField
                                        fullWidth size="small" placeholder="my-share"
                                        value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    />
                                </Box>
                                <Box>
                                    <Typography variant="caption" fontWeight={600} sx={{ mb: 0.5, display: 'block' }}>Filesystem Name</Typography>
                                    <TextField
                                        fullWidth size="small" placeholder="cephfs"
                                        value={formData.fs_name} onChange={e => setFormData({ ...formData, fs_name: e.target.value })}
                                    />
                                </Box>
                            </>
                        ) : null}
                    </Box>
                )}

                {step === 3 && (
                    <Box sx={{ bgcolor: 'grey.900', borderRadius: 1, p: 2, height: 200, overflowY: 'auto', fontFamily: 'monospace', fontSize: '0.75rem', color: 'grey.300' }}>
                        <Typography variant="caption" color="grey.500" fontWeight={600} sx={{ display: 'block', mb: 1 }}>System Log</Typography>
                        {logs.map((log, i) => (
                            <Box key={i} sx={{ display: 'flex', gap: 1, mb: 0.5 }}>
                                <span style={{ color: '#2563EB' }}>➜</span>
                                <span>{log}</span>
                            </Box>
                        ))}
                        {!logs.some(l => l.includes('Error:')) && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'primary.main', mt: 2, animation: 'pulse 2s infinite' }}>
                                <RefreshIcon sx={{ fontSize: 14, animation: 'spin 1s linear infinite' }} /> Processing...
                            </Box>
                        )}
                    </Box>
                )}
            </DialogContent>

            <DialogActions sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'background.default' }}>
                {step === 1 && (
                    <>
                        <Button onClick={onClose} color="inherit">Cancel</Button>
                        <Button
                            onClick={handleCreate}
                            variant="contained"
                            disableElevation
                            disabled={type === 'node' ? (!formData.ip || !formData.username || !formData.password) : (type === 'block' ? (!formData.client_node_id || !formData.name || !formData.pool) : !formData.name)}
                        >
                            {type === 'node' ? 'Register' : 'Create'}
                        </Button>
                    </>
                )}
            </DialogActions>
        </Dialog>
    );
};

export default ProvisionModal;
