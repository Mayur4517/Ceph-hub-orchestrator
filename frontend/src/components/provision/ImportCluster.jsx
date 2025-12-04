import React, { useState } from 'react';
import { Box, TextField, Button, Typography } from '@mui/material';

const ImportCluster = ({ onRun, isTaskRunning }) => {
    const [clusterName, setClusterName] = useState('');
    const [managerIps, setManagerIps] = useState('');
    const [password, setPassword] = useState('');

    const handleSubmit = () => {
        onRun({
            clusterName,
            managerIps,
            password,
            operation: 'import-cluster'
        });
    };

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Typography variant="body1" color="textSecondary">
                Import an existing Ceph cluster managed by cephadm.
            </Typography>

            <TextField
                label="Cluster Name"
                value={clusterName}
                onChange={(e) => setClusterName(e.target.value)}
                fullWidth
                placeholder="e.g., my-cluster"
            />

            <TextField
                label="Manager IPs (space separated)"
                value={managerIps}
                onChange={(e) => setManagerIps(e.target.value)}
                fullWidth
                placeholder="e.g., 10.10.10.1 10.10.10.2"
                helperText="Enter the IP addresses of the Ceph Managers"
            />

            <TextField
                label="Root Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                fullWidth
                required
                helperText="Password for SSH access to manager nodes"
            />

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
                <Button variant="contained" size="large" onClick={handleSubmit} disabled={isTaskRunning || !clusterName || !managerIps || !password}>
                    Import Cluster
                </Button>
            </Box>
        </Box>
    );
};

export default ImportCluster;
