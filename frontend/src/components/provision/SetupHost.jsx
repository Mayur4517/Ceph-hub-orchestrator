import React, { useState } from 'react';
import { Box, TextField, Button, Typography, Chip, IconButton } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';

const SetupHost = ({ onRun, isTaskRunning }) => {
    const theme = useTheme();
    const [hosts, setHosts] = useState([{ ip: '', password: '' }]);
    const [rootPassword, setRootPassword] = useState(''); // Common password if needed, but per host is better for flexibility or we can add a toggle.
    // For simplicity and matching previous logic, let's assume per-host or common. 
    // The previous ConfigForm had a "same password" toggle. Let's implement that.
    const [samePassword, setSamePassword] = useState(true);

    const addHost = () => setHosts([...hosts, { ip: '', password: '' }]);

    const removeHost = (index) => {
        if (hosts.length > 1) setHosts(hosts.filter((_, i) => i !== index));
    };

    const updateHost = (index, field, value) => {
        const newHosts = [...hosts];
        newHosts[index][field] = value;
        setHosts(newHosts);
    };

    const handleSubmit = () => {
        onRun({
            hostIps: hosts.map(h => h.ip),
            password: samePassword ? rootPassword : hosts[0].password, // Simplified for now
            operation: 'setup-host'
        });
    };

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Typography variant="body1" color="textSecondary">
                Prepare hosts for Ceph deployment by setting up SSH keys and prerequisites.
            </Typography>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Button
                    variant={samePassword ? "contained" : "outlined"}
                    onClick={() => setSamePassword(true)}
                    size="small"
                >
                    Same Password
                </Button>
                <Button
                    variant={!samePassword ? "contained" : "outlined"}
                    onClick={() => setSamePassword(false)}
                    size="small"
                >
                    Different Passwords
                </Button>
            </Box>

            {samePassword && (
                <TextField
                    label="Common Root Password"
                    type="password"
                    value={rootPassword}
                    onChange={(e) => setRootPassword(e.target.value)}
                    fullWidth
                />
            )}

            <Typography variant="h3">Hosts to Setup</Typography>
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
                    <Box sx={{ display: 'flex', gap: 2, flexDirection: { xs: 'column', sm: 'row' } }}>
                        <TextField
                            label="IP Address / FQDN"
                            value={host.ip}
                            onChange={(e) => updateHost(index, 'ip', e.target.value)}
                            fullWidth
                            size="small"
                        />
                        {!samePassword && (
                            <TextField
                                label="Root Password"
                                type="password"
                                value={host.password}
                                onChange={(e) => updateHost(index, 'password', e.target.value)}
                                fullWidth
                                size="small"
                            />
                        )}
                    </Box>
                </Box>
            ))}

            <Button startIcon={<AddIcon />} onClick={addHost} variant="outlined" sx={{ alignSelf: 'flex-start' }}>
                Add Host
            </Button>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
                <Button variant="contained" size="large" onClick={handleSubmit} disabled={isTaskRunning}>
                    Setup Hosts
                </Button>
            </Box>
        </Box>
    );
};

export default SetupHost;
