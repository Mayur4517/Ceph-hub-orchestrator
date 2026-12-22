import { apiFetch } from '../../utils/apiFetch.js';
import React, { useState, useEffect } from 'react';
import { Box, TextField, Button, Typography, Chip, MenuItem, IconButton, Grid, FormControlLabel, Checkbox } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';

const AddHost = ({ onRun, isTaskRunning }) => {
    const theme = useTheme();
    const [clusterName, setClusterName] = useState('');
    const [clusterOptions, setClusterOptions] = useState([]);
    const [hosts, setHosts] = useState([{ ip: '', password: '', labels: [] }]);
    const [samePassword, setSamePassword] = useState(true);
    const [commonPassword, setCommonPassword] = useState('');
    const [availableLabels, setAvailableLabels] = useState(['_admin', 'grafana', 'iscsi', 'mds', 'mgr', 'mon', 'nfs', 'osd', 'rbd', 'rgw']);

    useEffect(() => {
        const fetchClusters = async () => {
            try {
                const response = await apiFetch('/api/clusters');
                if (response.ok) {
                    const data = await response.json();
                    setClusterOptions(data.map(c => c.name));
                }
            } catch (e) {
                console.error("Failed to fetch clusters", e);
                setClusterOptions(['ceph-cluster-1', 'test-cluster']); // Fallback
            }
        };
        fetchClusters();
    }, []);

    const addHost = () => setHosts([...hosts, { ip: '', password: '', labels: [] }]);

    const removeHost = (index) => {
        if (hosts.length > 1) setHosts(hosts.filter((_, i) => i !== index));
    };

    const updateHost = (index, field, value) => {
        const newHosts = [...hosts];
        newHosts[index][field] = value;
        setHosts(newHosts);
    };

    const toggleLabelForHost = (index, label) => {
        const newHosts = [...hosts];
        const labels = newHosts[index].labels || [];
        newHosts[index].labels = labels.includes(label) ? labels.filter(l => l !== label) : [...labels, label];
        setHosts(newHosts);
    };

    const handleSubmit = () => {
        // Use common password or individual passwords
        const hostsWithPassword = samePassword 
            ? hosts.map(h => ({ ...h, password: commonPassword }))
            : hosts;
            
        onRun({
            clusterName,
            hosts: hostsWithPassword,
            password: samePassword ? commonPassword : null,
            operation: 'add-host'
        });
    };

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <TextField
                label="Select Cluster"
                value={clusterName}
                onChange={(e) => setClusterName(e.target.value)}
                select
                fullWidth
            >
                {clusterOptions.map((c) => (
                    <MenuItem key={c} value={c}>{c}</MenuItem>
                ))}
            </TextField>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <FormControlLabel
                    control={<Checkbox checked={samePassword} onChange={(e) => setSamePassword(e.target.checked)} />}
                    label="Use same password for all hosts"
                />

                {samePassword && (
                    <TextField
                        label="Common Password"
                        type="password"
                        value={commonPassword}
                        onChange={(e) => setCommonPassword(e.target.value)}
                        fullWidth
                        required
                        helperText="Password for SSH access to all hosts"
                    />
                )}
            </Box>

            <Typography variant="h3">Hosts to Add</Typography>
            {hosts.map((host, index) => (
                <Box key={index} sx={{ p: 2, border: `1px solid ${theme.palette.divider}`, borderRadius: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                        <Typography variant="subtitle2">Host {index + 1}</Typography>
                        {hosts.length > 1 && (
                            <IconButton size="small" onClick={() => removeHost(index)} color="error">
                                <DeleteIcon />
                            </IconButton>
                        )}
                    </Box>
                    <Grid container spacing={2}>
                        <Grid item xs={12} sm={samePassword ? 12 : 6}>
                            <TextField
                                label="IP Address / FQDN"
                                value={host.ip}
                                onChange={(e) => updateHost(index, 'ip', e.target.value)}
                                fullWidth
                                size="small"
                            />
                        </Grid>
                        {!samePassword && (
                            <Grid item xs={12} sm={6}>
                                <TextField
                                    label="Password"
                                    type="password"
                                    value={host.password}
                                    onChange={(e) => updateHost(index, 'password', e.target.value)}
                                    fullWidth
                                    size="small"
                                />
                            </Grid>
                        )}
                    </Grid>
                    <Box sx={{ mt: 2 }}>
                        <Typography variant="caption" color="textSecondary" sx={{ mb: 1, display: 'block' }}>LABELS</Typography>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                            {availableLabels.map((label) => (
                                <Chip
                                    key={label}
                                    label={label}
                                    size="small"
                                    onClick={() => toggleLabelForHost(index, label)}
                                    color={host.labels.includes(label) ? 'primary' : 'default'}
                                    variant={host.labels.includes(label) ? 'filled' : 'outlined'}
                                />
                            ))}
                        </Box>
                    </Box>
                </Box>
            ))}

            <Button startIcon={<AddIcon />} onClick={addHost} variant="outlined" sx={{ alignSelf: 'flex-start' }}>
                Add Host
            </Button>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
                <Button 
                    variant="contained" 
                    size="large" 
                    onClick={handleSubmit} 
                    disabled={
                        isTaskRunning || 
                        !clusterName || 
                        (samePassword && !commonPassword) ||
                        (!samePassword && hosts.some(h => !h.password || !h.ip))
                    }
                >
                    Add Hosts to Cluster
                </Button>
            </Box>
        </Box>
    );
};

export default AddHost;
