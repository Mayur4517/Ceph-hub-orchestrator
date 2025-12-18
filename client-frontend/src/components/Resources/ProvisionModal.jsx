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
    Slider,
    ToggleButton,
    ToggleButtonGroup,
    IconButton,
    LinearProgress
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
        protocol: 'rbd',
    });
    const [logs, setLogs] = useState([]);
    const logsInterval = useRef(null);

    useEffect(() => {
        if (isOpen) {
            setStep(1);
            setFormData({ name: '', size: 100, host: '', ip: '', username: '', password: '', sshKey: '', protocol: 'rbd' });
            setLogs([]);
        }
        return () => {
            if (logsInterval.current) clearInterval(logsInterval.current);
        };
    }, [isOpen]);

    const getTitle = () => {
        switch (type) {
            case 'block': return 'Create Block Volume';
            case 'object': return 'Create S3 Bucket';
            case 'cephfs': return 'Create File System';
            case 'node': return 'Register Compute Node';
            default: return 'Create Resource';
        }
    };

    const handleCreate = async () => {
        setStep(3);
        const steps = [];

        if (type === 'node') {
            // ... existing node logic (simulation for now) ...
            steps.push(`Connecting to ${formData.ip}...`);
            steps.push(`Authenticating as user '${formData.username}'...`);
            steps.push("Verifying sudo privileges...");
            steps.push("Installing Ceph common packages...");
            steps.push("Configuring keyring...");
            steps.push("Node registered successfully.");

            // Simulate delay for node
            let currentLog = 0;
            logsInterval.current = setInterval(() => {
                if (currentLog >= steps.length) {
                    clearInterval(logsInterval.current);
                    setTimeout(() => {
                        onProvision({ ...formData, id: Math.random().toString(36).substr(2, 9), status: 'Online' });
                        onClose();
                    }, 800);
                } else {
                    setLogs(prev => [...prev, steps[currentLog]]);
                    currentLog++;
                }
            }, 600);
            return;
        }

        // Real API call for Block Volumes
        if (type === 'block') {
            steps.push("Initializing volume creation...");
            setLogs(prev => [...prev, "Initializing volume creation..."]);

            try {
                const token = localStorage.getItem('token');
                // We need to get the user ID from somewhere, assuming it's stored or passed
                // For now, we'll rely on the backend to handle auth or pass a header if needed
                // But ClientConsole passes 'user' prop, we might need to pass it down here or use context
                // Let's assume we can get it from localStorage or context. 
                // Since we don't have user context here easily without prop drilling, 
                // we'll assume the parent component handles the actual API call? 
                // No, onProvision expects the result item.

                // Let's make the API call here.
                // We need the user ID for the header 'x-user-id' as per current backend implementation
                // We'll try to get it from localStorage if available, or we might need to update props.
                // For now, let's assume 'test-user-id' or similar if not found, but better to fix props.

                // Actually, let's update the component to accept 'user' prop or similar.
                // But for now, let's just fetch.

                setLogs(prev => [...prev, `Requesting allocation (${formData.size} GB)...`]);

                const res = await fetch('/api/volumes', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-user-id': user?.id || localStorage.getItem('userId')
                    },
                    body: JSON.stringify({
                        name: formData.name,
                        size: formData.size
                    })
                });

                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.error || 'Creation failed');
                }

                const newVolume = await res.json();

                setLogs(prev => [...prev, "Volume created successfully on Ceph cluster."]);
                setLogs(prev => [...prev, "Database record updated."]);

                setTimeout(() => {
                    onProvision(newVolume);
                    onClose();
                }, 1000);

            } catch (err) {
                setLogs(prev => [...prev, `Error: ${err.message}`]);
                // Keep modal open to show error
            }
        } else {
            // Fallback for other types (object, fs) - keep simulation
            steps.push("Initializing resource...");
            steps.push(`Allocating capacity (${formData.size || 'Standard'} GB)...`);
            steps.push("Updating CRUSH map...");
            steps.push("Resource created successfully.");

            let currentLog = 0;
            logsInterval.current = setInterval(() => {
                if (currentLog >= steps.length) {
                    clearInterval(logsInterval.current);
                    setTimeout(() => {
                        onProvision({ ...formData, id: Math.random().toString(36).substr(2, 9), status: 'Ready' });
                        onClose();
                    }, 800);
                } else {
                    setLogs(prev => [...prev, steps[currentLog]]);
                    currentLog++;
                }
            }, 600);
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
                                    The provided user must be a <strong>sudo user</strong>. We will use the password to elevate privileges for installing drivers.
                                </Alert>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                                    <strong>Note:</strong> If you are using Native RBD with QEMU/KVM, please register the host (Hypervisor), not the guest VM.
                                </Typography>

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
                                            fullWidth size="small" placeholder="e.g. admin"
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

                                <Box>
                                    <Typography variant="caption" fontWeight={600} sx={{ mb: 0.5, display: 'block' }}>Hostname (Optional)</Typography>
                                    <TextField
                                        fullWidth size="small" placeholder="Auto-detect if empty"
                                        value={formData.host} onChange={e => setFormData({ ...formData, host: e.target.value })}
                                    />
                                </Box>
                            </>
                        ) : (
                            <>
                                <Box>
                                    <Typography variant="caption" fontWeight={600} sx={{ mb: 0.5, display: 'block' }}>Name</Typography>
                                    <TextField
                                        fullWidth size="small" placeholder="resource-name"
                                        value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    />
                                </Box>

                                {type === 'block' && (
                                    <>
                                        <Box>
                                            <Typography variant="caption" fontWeight={600} sx={{ mb: 1, display: 'block' }}>Protocol</Typography>
                                            <ToggleButtonGroup
                                                value={formData.protocol}
                                                exclusive
                                                onChange={(e, newProto) => newProto && setFormData({ ...formData, protocol: newProto })}
                                                fullWidth
                                                size="small"
                                            >
                                                <ToggleButton value="rbd">RBD</ToggleButton>
                                                <ToggleButton value="nvme">NVMe</ToggleButton>
                                                <ToggleButton value="iscsi">iSCSI</ToggleButton>
                                            </ToggleButtonGroup>
                                        </Box>
                                        <Box>
                                            <Typography variant="caption" fontWeight={600} sx={{ mb: 0.5, display: 'block' }}>Size (GB)</Typography>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                                <Slider
                                                    value={formData.size}
                                                    min={10} max={2000}
                                                    onChange={(e, v) => setFormData({ ...formData, size: v })}
                                                    sx={{ flex: 1 }}
                                                />
                                                <Box sx={{ border: '1px solid', borderColor: 'divider', px: 1, py: 0.5, borderRadius: 1, minWidth: 80, textAlign: 'center' }}>
                                                    <Typography variant="body2" fontFamily="monospace">{formData.size} GB</Typography>
                                                </Box>
                                            </Box>
                                        </Box>
                                    </>
                                )}
                            </>
                        )}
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
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'primary.main', mt: 2, animation: 'pulse 2s infinite' }}>
                            <RefreshIcon sx={{ fontSize: 14, animation: 'spin 1s linear infinite' }} /> Processing...
                        </Box>
                    </Box>
                )}
            </DialogContent>

            <DialogActions sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'background.default' }}>
                {step === 1 && (
                    <>
                        <Button onClick={onClose} color="inherit">Cancel</Button>
                        <Button onClick={handleCreate} variant="contained" disableElevation>
                            {type === 'node' ? 'Register Node' : 'Create'}
                        </Button>
                    </>
                )}
            </DialogActions>
        </Dialog>
    );
};

export default ProvisionModal;
