import React, { useState, useEffect, useRef } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Box,
    Typography,
    IconButton,
    Radio,
    Paper
} from '@mui/material';
import { Close as CloseIcon } from '@mui/icons-material';

const ConnectWizard = ({ resource, type, hosts, rgwEndpoint, isOpen, onClose, onComplete }) => {
    const [step, setStep] = useState(1);
    const [selectedHost, setSelectedHost] = useState(null);
    const [logs, setLogs] = useState([]);
    const logsInterval = useRef(null);

    useEffect(() => {
        if (isOpen) {
            setStep(1);
            setSelectedHost(null);
            setLogs([]);
        }
        return () => {
            if (logsInterval.current) clearInterval(logsInterval.current);
        }
    }, [isOpen]);

    if (!isOpen || !resource) return null;

    const runConnectionScript = () => {
        setStep(2);
        const steps = [`Authenticating...`, `Mapping device...`, `Mounting...`, `Success.`];

        let currentLog = 0;
        logsInterval.current = setInterval(() => {
            if (currentLog >= steps.length) {
                clearInterval(logsInterval.current);
                setTimeout(() => {
                    const host = hosts.find(h => h.id === selectedHost);
                    onComplete(resource.id, host ? host.hostname : 'unknown-host');
                    onClose();
                }, 800);
            } else {
                setLogs(prev => [...prev, steps[currentLog]]);
                currentLog++;
            }
        }, 600);
    };

    return (
        <Dialog open={isOpen} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
                <Typography variant="subtitle1" fontWeight={600}>
                    {type === 'cephfs' ? 'Mount File System' : type === 'object' ? 'S3 Credentials' : 'Attach Volume'}
                </Typography>
                <IconButton onClick={onClose} size="small"><CloseIcon /></IconButton>
            </DialogTitle>

            <DialogContent sx={{ p: 3 }}>
                {type === 'object' ? (
                    <Box>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                            Use these credentials to configure your S3 client (AWS CLI, Cyberduck, etc.).
                        </Typography>
                        <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.50', display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <Box>
                                <Typography variant="caption" fontWeight={600} color="text.secondary" textTransform="uppercase">Endpoint URL</Typography>
                                <Typography variant="body2" fontFamily="monospace" sx={{ bgcolor: 'white', p: 1, border: '1px solid', borderColor: 'divider', borderRadius: 1, mt: 0.5 }}>
                                    {rgwEndpoint || 'http://ceph-node-01:8000'}
                                </Typography>
                            </Box>
                            <Box>
                                <Typography variant="caption" fontWeight={600} color="text.secondary" textTransform="uppercase">Access Key</Typography>
                                <Typography variant="body2" fontFamily="monospace" sx={{ bgcolor: 'white', p: 1, border: '1px solid', borderColor: 'divider', borderRadius: 1, mt: 0.5 }}>
                                    {resource.access_key || 'A8F9D7S6G5H4J3K2L1'}
                                </Typography>
                            </Box>
                            <Box>
                                <Typography variant="caption" fontWeight={600} color="text.secondary" textTransform="uppercase">Secret Key</Typography>
                                <Typography variant="body2" fontFamily="monospace" sx={{ bgcolor: 'white', p: 1, border: '1px solid', borderColor: 'divider', borderRadius: 1, mt: 0.5 }}>
                                    {resource.secret_key || 'zXcVbNm1234567890asdfghjklqwertyuiop'}
                                </Typography>
                            </Box>
                        </Paper>
                    </Box>
                ) : (
                    <>
                        {step === 1 && (
                            <Box>
                                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                                    Select a node to connect <strong>{resource.name}</strong>.
                                </Typography>
                                <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, maxHeight: 200, overflowY: 'auto' }}>
                                    {hosts.map(h => (
                                        <Box
                                            key={h.id}
                                            onClick={() => setSelectedHost(h.id)}
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                p: 1.5,
                                                borderBottom: '1px solid',
                                                borderColor: 'divider',
                                                cursor: 'pointer',
                                                bgcolor: selectedHost === h.id ? 'primary.light' : 'transparent',
                                                '&:hover': { bgcolor: selectedHost === h.id ? 'primary.light' : 'action.hover' },
                                                '&:last-child': { borderBottom: 0 }
                                            }}
                                        >
                                            <Radio checked={selectedHost === h.id} size="small" />
                                            <Box sx={{ flex: 1, ml: 1 }}>
                                                <Typography variant="body2" fontWeight={500}>{h.hostname}</Typography>
                                                <Typography variant="caption" fontFamily="monospace" color="text.secondary">{h.ip}</Typography>
                                            </Box>
                                            <Box sx={{ bgcolor: 'success.light', color: 'success.main', px: 1, borderRadius: 0.5, border: '1px solid', borderColor: 'success.light' }}>
                                                <Typography variant="caption" fontWeight={600} sx={{ textTransform: 'uppercase', fontSize: '0.65rem' }}>Online</Typography>
                                            </Box>
                                        </Box>
                                    ))}
                                </Box>
                            </Box>
                        )}

                        {step === 2 && (
                            <Box sx={{ bgcolor: 'grey.900', borderRadius: 1, p: 2, height: 160, overflowY: 'auto', fontFamily: 'monospace', fontSize: '0.75rem', color: 'grey.300' }}>
                                {logs.map((log, i) => (
                                    <Box key={i}>&gt; {log}</Box>
                                ))}
                                <Box sx={{ animation: 'pulse 1s infinite' }}>&gt; _</Box>
                            </Box>
                        )}
                    </>
                )}
            </DialogContent>

            <DialogActions sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'background.default' }}>
                {type !== 'object' && step === 1 && (
                    <>
                        <Button onClick={onClose} color="inherit">Cancel</Button>
                        <Button
                            onClick={runConnectionScript}
                            disabled={!selectedHost}
                            variant="contained"
                            disableElevation
                        >
                            Connect
                        </Button>
                    </>
                )}
                {type === 'object' && (
                    <Button onClick={onClose} variant="contained">Done</Button>
                )}
            </DialogActions>
        </Dialog>
    );
};

export default ConnectWizard;
