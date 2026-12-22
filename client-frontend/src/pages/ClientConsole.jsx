import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import VmDetailsPage from '../components/storage/VmDetailsPage';
import { Box, Typography, Button, Grid, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import {
    Add as PlusIcon,
    Dns as ServerIcon,
    Settings as SettingsIcon,
    Info as InfoIcon,
    Lock as LockIcon,
    Timeline as ActivityIcon,
    FlashOn as ZapIcon,
    Storage as DatabaseIcon,
    BarChart as MetricsIcon
} from '@mui/icons-material';

import Sidebar from '../components/Layout/Sidebar';
import StatCard from '../components/Dashboard/StatCard';
import ClusterHealth from '../components/Dashboard/ClusterHealth';
import ResourceTable from '../components/Resources/ResourceTable';
import ProvisionModal from '../components/Resources/ProvisionModal';
import ConnectWizard from '../components/Resources/ConnectWizard';
import OSDListDialog from '../components/Dashboard/OSDListDialog';
import GrafanaClusterPanels from '../components/dashboard/GrafanaClusterPanels';
import ClientNodesTab from '../components/storage/ClientNodesTab';
import BlockStorageTab from '../components/storage/BlockStorageTab';
import ObjectStorageTab from '../components/storage/ObjectStorageTab';
import FilesystemTab from '../components/storage/FilesystemTab';
import HypervisorVMsTab from '../components/storage/HypervisorVMsTab';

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
}

const ClientConsole = ({ user, cluster, onLogout, toggleTheme, mode }) => {
    const location = useLocation();
    const [activeTab, setActiveTab] = useState('overview');

    useEffect(() => {
        if (location.state?.activeTab) {
            setActiveTab(location.state.activeTab);
        }
    }, [location.state]);
    const [clusterInfo, setClusterInfo] = useState(null);
    const [stats, setStats] = useState(null);

    // Hypervisor VMs view state
    const [showHypervisorVMs, setShowHypervisorVMs] = useState(false);
    const [selectedHypervisorId, setSelectedHypervisorId] = useState(null);
    const [disks, setDisks] = useState([]);
    const [buckets, setBuckets] = useState([]);
    const [fileSystems, setFileSystems] = useState([]);
    // New state for VM details drawer
    const [selectedVM, setSelectedVM] = useState(null);
    const [showVmDetails, setShowVmDetails] = useState(false);

    // Load cluster data from API
    React.useEffect(() => {
        const loadClusterData = async () => {
            try {
                const token = localStorage.getItem('ceph_hub_token');
                const res = await fetch('/api/users/me/cluster', {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    console.log('[ClientConsole] Cluster data loaded:', data);
                    // API returns { cluster: {...} } so extract .cluster
                    // Cluster is now a prop, not state
                } else {
                    console.error('[ClientConsole] Failed to load cluster, status:', res.status);
                }
            } catch (err) {
                console.error('[ClientConsole] Error loading cluster:', err);
            } finally {
                setLoading(false);
            }
        };
        loadClusterData();
    }, []);

    // Extract cluster metrics from cluster prop
    const formatBytes = (bytes, decimals = 2) => {
        if (!bytes) return '0 B';
        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
    };

    // State for real metrics
    const [metrics, setMetrics] = useState({ iops: 0, throughput: 0, latency: 0 });
    const [osdDialogOpen, setOsdDialogOpen] = useState(false);

    // Initial hosts should be empty (Client nodes only), independent of cluster nodes
    // React.useEffect(() => {
    //     if (cluster?.hosts) {
    //         setHosts(cluster.hosts.map(h => ({
    //             id: h.hostname,
    //             hostname: h.hostname,
    //             ip: h.addr,
    //             status: 'Online'
    //         })));
    //     }
    // }, [cluster]);

    // Fetch Metrics
    React.useEffect(() => {
        if (!cluster?.name) return;

        const fetchMetrics = async () => {
            try {
                // Determine API endpoint - use prometheus wrapper or standard metrics
                const res = await fetch('/api/v1/users/me/metrics', {
                    headers: { Authorization: `Bearer ${localStorage.getItem('ceph_hub_token')}` }
                });
                if (res.ok) {
                    const data = await res.json();

                    // Parse metric values - assuming standard prometheus vector response format
                    const getVal = (arr) => {
                        if (Array.isArray(arr) && arr.length > 0 &&
                            arr[0].value && Array.isArray(arr[0].value)) {
                            return parseFloat(arr[0].value[1]) || 0;
                        }
                        return 0;
                    };

                    // Note: Adjust parsing logic based on actual API response structure
                    // If API returns direct values, simplify this.
                    // For now, using placeholders or simple parse attempt
                    setMetrics({
                        iops: getVal(data.iops), // Placeholder keys
                        throughput: getVal(data.throughput),
                        latency: getVal(data.latency)
                    });
                }
            } catch (err) {
                console.error("Failed to fetch metrics", err);
            }
        };

        fetchMetrics();
        const interval = setInterval(fetchMetrics, 15000);
        return () => clearInterval(interval);
    }, [cluster]);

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
            const token = localStorage.getItem('ceph_hub_token');
            const res = await fetch('/api/volumes', {
                headers: { Authorization: `Bearer ${token}` }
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
                        <Grid item xs={12} md={6} lg={3}>
                            <StatCard
                                title="IOPS"
                                value={metrics.iops > 0 ? metrics.iops.toFixed(0) : "0"}
                                trend={0}
                                icon={ActivityIcon}
                            />
                        </Grid>
                        <Grid item xs={12} md={6} lg={3}>
                            <StatCard
                                title="Latency"
                                value={metrics.latency > 0 ? `${metrics.latency.toFixed(1)} ms` : "0 ms"}
                                trend={0}
                                icon={ZapIcon}
                            />
                        </Grid>
                        <Grid item xs={12} md={6} lg={3}>
                            <StatCard
                                title="Capacity"
                                value={formatBytes(cluster?.rawCapacity || 0)}
                                subtitle={`Used: ${formatBytes(cluster?.rawUsed || 0)} / Available: ${formatBytes(Math.max(0, (cluster?.rawCapacity || 0) - (cluster?.rawUsed || 0)))}`}
                                showProgress={true}
                                progressValue={cluster?.rawCapacity > 0 ? Math.round((cluster.rawUsed / cluster.rawCapacity) * 100) : 0}
                                trend={0}
                                icon={DatabaseIcon}
                                color="primary"
                            />
                        </Grid>
                        <Grid item xs={12} md={6} lg={3}>
                            <Box
                                onClick={() => setOsdDialogOpen(true)}
                                sx={{ cursor: 'pointer', height: '100%' }}
                            >
                                <StatCard
                                    title="Total OSDs"
                                    value={cluster?.osds?.length || 0}
                                    subtitle="Click for details"
                                    trend={0}
                                    icon={ServerIcon}
                                    color="info"
                                />
                            </Box>
                        </Grid>
                    </Grid>

                    <ClusterHealth health={{
                        status: cluster?.status || 'Unknown',
                        uptime: '99.9',
                        osds: cluster?.osds?.length ? `${cluster.osds.filter(o => o.up).length}/${cluster.osds.length}` : '0/0',
                        pgs: cluster?.pools?.reduce((acc, p) => acc + (p.pg_num || 0), 0) || 'Unknown',
                        latency: 'N/A'
                    }} />
                </Box>
            );
        }

        if (activeTab === 'metrics') {
            return <GrafanaClusterPanels clusterName={cluster?.name || cluster?.id} />;
        }

        if (activeTab === 'block') {
            return <BlockStorageTab />;
        }

        if (activeTab === 'object') {
            return <ObjectStorageTab />;
        }

        if (activeTab === 'nodes') {
            if (showHypervisorVMs) {
                return (
                    <>
                        {showVmDetails && selectedVM ? (
                            <VmDetailsPage
                                vm={selectedVM}
                                nodeId={selectedHypervisorId}
                                onBack={() => setShowVmDetails(false)}
                            />
                        ) : (
                            <HypervisorVMsTab
                                nodeId={selectedHypervisorId}
                                onBack={() => {
                                    setShowHypervisorVMs(false);
                                    setSelectedHypervisorId(null);
                                }}
                                onSelectVM={(vm) => {
                                    setSelectedVM(vm);
                                    setShowVmDetails(true);
                                }}
                            />
                        )}
                    </>
                );
            }
            return (
                <ClientNodesTab
                    onSelectHypervisor={(nodeId) => {
                        setSelectedHypervisorId(nodeId);
                        setShowHypervisorVMs(true);
                    }}
                />
            );
        }

        if (activeTab === 'cephfs') {
            return <FilesystemTab />;
        }

        if (activeTab === 'compute') {
            console.log('[DEBUG] Compute tab - showHypervisorVMs:', showHypervisorVMs, 'selectedId:', selectedHypervisorId);
            if (showHypervisorVMs) {
                return (
                    <>
                        {showVmDetails && selectedVM ? (
                            <VmDetailsPage
                                vm={selectedVM}
                                nodeId={selectedHypervisorId}
                                onBack={() => setShowVmDetails(false)}
                            />
                        ) : (
                            <HypervisorVMsTab
                                nodeId={selectedHypervisorId}
                                onBack={() => {
                                    console.log('[DEBUG] Back button clicked from VMs - returning to compute nodes');
                                    setShowHypervisorVMs(false);
                                    setSelectedHypervisorId(null);
                                }}
                                onSelectVM={(vm) => {
                                    setSelectedVM(vm);
                                    setShowVmDetails(true);
                                }}
                            />
                        )}
                    </>
                );
            }
            return (
                <ClientNodesTab
                    onSelectHypervisor={(nodeId) => {
                        console.log('[DEBUG] Hypervisor selected from compute tab, nodeId:', nodeId);
                        setSelectedHypervisorId(nodeId);
                        setShowHypervisorVMs(true);
                    }}
                />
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
        <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default', overflow: 'hidden' }}>
            <Sidebar
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                onLogout={() => {
                    localStorage.removeItem('ceph_hub_token');
                    window.location.href = '/client/';
                }}
                user={user}
                toggleTheme={toggleTheme}
                mode={mode}
            />

            <Box sx={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'auto',
                height: '100vh',
                marginLeft: '256px'  // Account for fixed sidebar
            }}>
                <Box sx={{ p: 4, flex: 1, maxWidth: 1600, width: '100%', mx: 'auto' }}>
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
                    // Compute nodes managed by ClientNodesTab
                }}
            />

            <ConnectWizard
                resource={connectResource}
                type={activeTab}
                rgwEndpoint={cluster?.rgw_endpoint_url}
                isOpen={!!connectResource}
                onClose={() => setConnectResource(null)}
                onComplete={handleConnect}
            />

            <OSDListDialog
                open={osdDialogOpen}
                onClose={() => setOsdDialogOpen(false)}
                osds={cluster?.osds || []}
            />
        </Box>
    );
};

export default ClientConsole;
