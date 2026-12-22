import { apiFetch } from '../../utils/apiFetch.js';
import React, { useState, useEffect } from 'react';
import { Box, TextField, Button, Typography, MenuItem, FormControlLabel, Checkbox } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';

const RemoveHost = ({ onRun, isTaskRunning }) => {
    const [clusterName, setClusterName] = useState('');
    const [clusterOptions, setClusterOptions] = useState([]);
    const [hostIp, setHostIp] = useState('');
    const [force, setForce] = useState(false);
    const [offline, setOffline] = useState(false);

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

        // Listen for form fill event from cluster table
        const handleFillForm = (event) => {
            const { clusterName, hostname, hostIp } = event.detail;
            setClusterName(clusterName);
            setHostIp(hostIp);
        };

        window.addEventListener('fillRemoveHostForm', handleFillForm);
        return () => window.removeEventListener('fillRemoveHostForm', handleFillForm);
    }, []);

    const handleSubmit = () => {
        onRun({
            clusterName,
            hostIp,
            force,
            offline,
            operation: 'remove-host'
        });
    };

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Typography variant="body1" color="textSecondary">
                Remove a host from an existing Ceph cluster.
            </Typography>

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

            <TextField
                label="Host IP Address / FQDN"
                value={hostIp}
                onChange={(e) => setHostIp(e.target.value)}
                fullWidth
                placeholder="e.g., 192.168.1.10"
            />

            <Box sx={{ display: 'flex', gap: 2 }}>
                <FormControlLabel
                    control={<Checkbox checked={force} onChange={(e) => setForce(e.target.checked)} />}
                    label="Force Remove"
                />
                <FormControlLabel
                    control={<Checkbox checked={offline} onChange={(e) => setOffline(e.target.checked)} />}
                    label="Offline Host"
                />
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
                <Button
                    variant="contained"
                    color="error"
                    size="large"
                    onClick={handleSubmit}
                    disabled={isTaskRunning || !clusterName || !hostIp}
                    startIcon={<DeleteIcon />}
                >
                    Remove Host
                </Button>
            </Box>
        </Box>
    );
};

export default RemoveHost;
