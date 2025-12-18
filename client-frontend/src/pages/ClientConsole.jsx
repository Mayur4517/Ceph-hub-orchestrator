import React, { useState } from 'react';
import { Box, Typography, Button, Grid, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import {
    Add as PlusIcon,
    Dns as ServerIcon,
    Settings as SettingsIcon,
    Info as InfoIcon,
    Lock as LockIcon,
    Timeline as ActivityIcon,
    FlashOn as ZapIcon,
    Storage as DatabaseIcon
} from '@mui/icons-material';

import Sidebar from '../components/Layout/Sidebar';
import StatCard from '../components/Dashboard/StatCard';
import ClusterHealth from '../components/Dashboard/ClusterHealth';
import ResourceTable from '../components/Resources/ResourceTable';
import ProvisionModal from '../components/Resources/ProvisionModal';
import ConnectWizard from '../components/Resources/ConnectWizard';

import { useTheme } from '@mui/material/styles';

const NoClusterState = () => {
    const theme = useTheme();
    const mode = theme.palette.mode;

    return (
        <Box sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            minHeight: '80vh',
            gap: 2,
            textAlign: 'center',
            p: 3
        }}>
            <Box
                component="img"
                src={mode === 'dark' ? "/client/searching-dark.png" : "/client/searching-light.png"}
                alt="Searching for Cluster"
                sx={{
                    width: '100%',
                    maxWidth: 400,
                    height: 'auto',
                    mb: 2,
                    opacity: mode === 'dark' ? 0.9 : 1,
                    transition: 'opacity 0.3s ease'
                }}
            />
            <Box sx={{ maxWidth: 450 }}>
                <Typography variant="h5" fontWeight={600} color="text.primary" gutterBottom>
                    No Cluster Assigned
                </Typography>
                <Typography variant="body1" color="text.secondary" sx={{ mb: 3, lineHeight: 1.6 }}>
                    We couldn't find a storage cluster linked to your account. <br />
                    Please contact your administrator to provision your workspace.
                </Typography>

                <Button
                    variant="contained"
                    disableElevation
                    size="medium"
                    sx={{
                        textTransform: 'none',
                        fontWeight: 500,
                        px: 3,
                        py: 1,
                        bgcolor: 'primary.main',
                        '&:hover': { bgcolor: 'primary.dark' }
                    }}
                >
                    Contact Support
                </Button>
            </Box>
        </Box>
    );
};

const ClientConsole = ({ user, cluster, onLogout, toggleTheme, mode }) => {
    const [activeTab, setActiveTab] = useState('dashboard');
    const [hosts, setHosts] = useState([]);
    const [disks, setDisks] = useState([]);
    const [buckets, setBuckets] = useState([]);
    const [fileSystems, setFileSystems] = useState([]);

    const [modalOpen, setModalOpen] = useState(false);
    const [connectResource, setConnectResource] = useState(null);

    // Fetch volumes on mount or when active tab changes to 'block'
    React.useEffect(() => {
        if (activeTab === 'block' && cluster) {
            fetchVolumes();
        }
    }, [activeTab, cluster]);

    const fetchVolumes = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await fetch('/api/volumes', {
                headers: { 'x-user-id': user.id } // Using x-user-id for now as per current auth
            });
            if (res.ok) {
                const data = await res.json();
                setDisks(data);
            }
        } catch (err) {
            console.error('Failed to fetch volumes:', err);
        }
    };

    const handleConnect = (resId, hostname) => {
        if (activeTab === 'block') {
            setDisks(prev => prev.map(d => d.id === resId ? { ...d, status: 'Attached', attachedTo: hostname } : d));
        } else if (activeTab === 'cephfs') {
            setFileSystems(prev => prev.map(fs => fs.id === resId ? { ...fs, status: 'Mounted', attachedTo: hostname } : fs));
        }
    };

    const renderContent = () => {
        if (!cluster) return <NoClusterState />;

        if (activeTab === 'dashboard') {
            return (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <Box>
                        <Typography variant="h5" fontWeight={600}>Overview</Typography>
                        <Typography variant="body2" color="text.secondary">Real-time telemetry and cluster health.</Typography>
                    </Box>

                    <Grid container spacing={2}>
                        <Grid item xs={12} md={6} lg={3}><StatCard title="IOPS" value="0" trend={0} icon={ActivityIcon} /></Grid>
                        <Grid item xs={12} md={6} lg={3}><StatCard title="Throughput" value="0 GB/s" trend={0} icon={ZapIcon} /></Grid>
                        <Grid item xs={12} md={6} lg={3}><StatCard title="Capacity" value="0 TB" trend={0} icon={DatabaseIcon} /></Grid>
                        <Grid item xs={12} md={6} lg={3}><StatCard title="Compute Nodes" value={`${hosts.length}`} trend={0} icon={ServerIcon} /></Grid>
                    </Grid>

                    <ClusterHealth />
                </Box>
            );
        }

        if (['block', 'object', 'cephfs'].includes(activeTab)) {
            const items = activeTab === 'block' ? disks : activeTab === 'object' ? buckets : fileSystems;
            const title = activeTab === 'block' ? 'Block Volumes' : activeTab === 'object' ? 'Object Store' : 'File Systems';
            const desc = activeTab === 'block' ? 'Manage RBD images and NVMe namespaces.' : activeTab === 'object' ? 'S3-compatible buckets.' : 'Distributed POSIX file systems.';

            return (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
                        <Box>
                            <Typography variant="h6" fontWeight={600}>{title}</Typography>
                            <Typography variant="body2" color="text.secondary">{desc}</Typography>
                        </Box>
                        <Button variant="contained" startIcon={<PlusIcon />} onClick={() => setModalOpen(true)} disableElevation>
                            Create
                        </Button>
                    </Box>

                    <ResourceTable
                        mode={activeTab}
                        items={items}
                        onConnect={(item) => setConnectResource(item)}
                    />
                </Box>
            );
        }

        if (activeTab === 'compute') {
            return (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
                        <Box>
                            <Typography variant="h6" fontWeight={600}>Compute Nodes</Typography>
                            <Typography variant="body2" color="text.secondary">Manage infrastructure clients and storage nodes.</Typography>
                        </Box>
                        <Button variant="contained" startIcon={<PlusIcon />} onClick={() => setModalOpen(true)} disableElevation>
                            Register Node
                        </Button>
                    </Box>

                    <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider' }}>
                        <Table>
                            <TableHead>
                                <TableRow>
                                    <TableCell>Hostname</TableCell>
                                    <TableCell>IP Address</TableCell>
                                    <TableCell>Status</TableCell>
                                    <TableCell>Resources</TableCell>
                                    <TableCell align="right">Actions</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {hosts.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={5} align="center" sx={{ py: 8, color: 'text.secondary' }}>
                                            No compute nodes registered.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    hosts.map(host => (
                                        <TableRow key={host.id} hover>
                                            <TableCell>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                                    <Box sx={{ p: 0.5, bgcolor: 'grey.100', borderRadius: 1, color: 'text.secondary' }}>
                                                        <ServerIcon fontSize="small" />
                                                    </Box>
                                                    <Typography variant="body2" fontWeight={500}>{host.hostname}</Typography>
                                                </Box>
                                            </TableCell>
                                            <TableCell><Typography variant="body2" fontFamily="monospace">{host.ip}</Typography></TableCell>
                                            <TableCell>
                                                <Box sx={{ bgcolor: 'success.light', color: 'success.main', px: 1, py: 0.5, borderRadius: 1, display: 'inline-block' }}>
                                                    <Typography variant="caption" fontWeight={600}>Online</Typography>
                                                </Box>
                                            </TableCell>
                                            <TableCell>
                                                <Box sx={{ display: 'flex', gap: 2 }}>
                                                    <Typography variant="caption">CPU: <strong>12%</strong></Typography>
                                                    <Typography variant="caption">Mem: <strong>8GB</strong></Typography>
                                                </Box>
                                            </TableCell>
                                            <TableCell align="right">
                                                <Button size="small">Manage</Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Box>
            );
        }

        if (activeTab === 'settings') {
            return (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 400, border: '2px dashed', borderColor: 'divider', borderRadius: 2, bgcolor: 'background.default', color: 'text.disabled' }}>
                    <SettingsIcon sx={{ fontSize: 48, mb: 2, color: 'grey.300' }} />
                    <Typography variant="h6" fontWeight={500} color="text.secondary">Global Configuration</Typography>
                    <Typography variant="body2">Manage CRUSH maps and IAM policies.</Typography>
                </Box>
            );
        }

        return null;
    };

    return (
        <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
            <Sidebar
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                onLogout={onLogout}
                user={user}
                toggleTheme={toggleTheme}
                mode={mode}
            />

            <Box sx={{ flex: 1, ml: '256px', display: 'flex', flexDirection: 'column' }}>
                <Box sx={{ p: 4, flex: 1, overflowY: 'auto', maxWidth: 1600, width: '100%', mx: 'auto' }}>
                    {renderContent()}
                </Box>
            </Box>

            <ProvisionModal
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                type={activeTab === 'compute' ? 'node' : activeTab}
                user={user}
                onProvision={(item) => {
                    if (activeTab === 'block') setDisks([...disks, item]);
                    if (activeTab === 'object') setBuckets([...buckets, item]);
                    if (activeTab === 'cephfs') setFileSystems([...fileSystems, item]);
                    if (activeTab === 'compute') setHosts([...hosts, item]);
                }}
            />

            <ConnectWizard
                resource={connectResource}
                type={activeTab}
                hosts={hosts}
                rgwEndpoint={cluster?.rgw_endpoint_url}
                isOpen={!!connectResource}
                onClose={() => setConnectResource(null)}
                onComplete={handleConnect}
            />
        </Box>
    );
};

export default ClientConsole;
