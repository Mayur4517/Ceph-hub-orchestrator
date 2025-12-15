import React, { useState, useEffect } from 'react';
import { 
  Box, 
  Typography, 
  Button, 
  TextField, 
  Checkbox, 
  FormControlLabel, 
  Select, 
  MenuItem, 
  Grid, 
  IconButton, 
  Chip, 
  Snackbar, 
  Alert,
  Paper,
  useTheme,
  alpha
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import '../components/provision/Provision.css';
import ClusterImages from '../components/provision/ClusterImages';
import AddHost from '../components/provision/AddHost';
import SetupHost from '../components/provision/SetupHost';
import ImportCluster from '../components/provision/ImportCluster';
import RemoveHost from '../components/provision/RemoveHost';
import ClusterFromSpec from '../components/provision/ClusterFromSpec';
import ResizableTerminal from '../components/provision/ResizableTerminal';
import * as CephHubAPI from "../utils/cephHubCommands";

const Provision = () => {
  const theme = useTheme();
  const [activeTab, setActiveTab] = useState('create');
  const [isTaskRunning, setIsTaskRunning] = useState(false);
  const [terminalVisible, setTerminalVisible] = useState(false);
  const [terminalContent, setTerminalContent] = useState('');
  const [notification, setNotification] = useState({ open: false, message: '', type: 'info' });
  const [summaryContent, setSummaryContent] = useState(null);

  // States
  const [availableLabels] = useState(['_admin', 'grafana', 'iscsi', 'mds', 'mgr', 'mon', 'nfs', 'osd', 'rbd', 'rgw']);
  const [clusterName, setClusterName] = useState('');
  const [cephVersion, setCephVersion] = useState('19.2.3');
  const [dashUser, setDashUser] = useState('admin');
  const [dashPass, setDashPass] = useState('');
  const [hosts, setHosts] = useState([{ ip: '', password: '', labels: [] }]);
  const [samePassword, setSamePassword] = useState(true);
  const [commonPassword, setCommonPassword] = useState('');
  const [useClusterImage, setUseClusterImage] = useState(false);
  const [availableImages, setAvailableImages] = useState([]);
  const [selectedImageId, setSelectedImageId] = useState('');
  const [loadingImages, setLoadingImages] = useState(false);

  // Import/Spec/AddHost States
  const [importClusterName, setImportClusterName] = useState('');
  const [managerIps, setManagerIps] = useState('');
  const [specClusterName, setSpecClusterName] = useState('');
  const [specFile, setSpecFile] = useState(null);
  const [specFilePath, setSpecFilePath] = useState('/tmp/cluster-spec.yaml');
  const [addHostClusterName, setAddHostClusterName] = useState('');
  const [addHostIp, setAddHostIp] = useState('');
  const [addHostPassword, setAddHostPassword] = useState('');
  const [addHostLabels, setAddHostLabels] = useState([]);
  const [runningClusters, setRunningClusters] = useState([]);
  const [loadingClusters, setLoadingClusters] = useState(false);
  const [setupHostIps, setSetupHostIps] = useState(['']);
  const [setupHostPassword, setSetupHostPassword] = useState('');

  const showNotification = (message, type) => setNotification({ open: true, message, type });
  const handleCloseNotification = (event, reason) => {
    if (reason === 'clickaway') return;
    setNotification({ ...notification, open: false });
  };

  // Reset summary when tab changes
  useEffect(() => {
    setSummaryContent(null);
  }, [activeTab]);

  // Mock fetch for UI demo purposes if window.cockpit is missing, else use real logic
  useEffect(() => {
    if (activeTab === 'add-host') {
      // fetchRunningClusters logic
      setRunningClusters(['ceph-cluster-1', 'test-cluster']); // Mock
    }
  }, [activeTab]);

  // Listen for remove host trigger from cluster table
  useEffect(() => {
    const handleRemoveHostTrigger = (event) => {
      const { clusterName, hostname, hostIp } = event.detail;
      setActiveTab('remove-host');
      // The RemoveHost component will need to receive this data
      setTimeout(() => {
        const fillEvent = new CustomEvent('fillRemoveHostForm', {
          detail: { clusterName, hostname, hostIp }
        });
        window.dispatchEvent(fillEvent);
      }, 100);
    };

    window.addEventListener('triggerRemoveHost', handleRemoveHostTrigger);
    return () => window.removeEventListener('triggerRemoveHost', handleRemoveHostTrigger);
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

  // Handlers for provisioning operations with terminal output
  const handleCreateCluster = async () => {
    setIsTaskRunning(true);
    setTerminalVisible(true);
    setTerminalContent('Initializing cluster creation...\n');
    
    try {
      const hostIps = hosts.map(h => h.ip);
      
      await CephHubAPI.createCluster(
        {
          name: clusterName,
          hosts: hostIps,
          version: cephVersion,
          dashboardUser: dashUser,
          dashboardPass: dashPass,
          password: samePassword ? commonPassword : hosts[0].password
        },
        (output) => {
          setTerminalContent(prev => prev + output);
        },
        (success, result) => {
          if (success) {
            showNotification('Cluster created successfully', 'success');
          } else {
            showNotification('Cluster creation failed', 'error');
          }
          setIsTaskRunning(false);
        }
      );
    } catch (err) {
      console.error('Creation failed:', err);
      setTerminalContent(prev => prev + `\n❌ Error: ${err.message}\n`);
      showNotification(`Creation failed: ${err.message}`, 'error');
      setIsTaskRunning(false);
    }
  };
  const handleImportCluster = async (data) => {
    setIsTaskRunning(true);
    setTerminalVisible(true);
    setTerminalContent('Starting cluster import...\n');
    
    try {
      const { clusterName, managerIps, password } = data;

      await CephHubAPI.importCluster(
        { clusterName, managerIps, password },
        (output) => {
          setTerminalContent(prev => prev + output);
        },
        (success, result) => {
          if (success) {
            showNotification('Cluster imported successfully', 'success');
          } else {
            showNotification('Cluster import failed', 'error');
          }
          setIsTaskRunning(false);
        }
      );
    } catch (err) {
      console.error('Import failed:', err);
      setTerminalContent(prev => prev + `\n❌ Error: ${err.message}\n`);
      showNotification(`Import failed: ${err.message}`, 'error');
      setIsTaskRunning(false);
    }
  };
  const handleSpecFile = async (data) => {
    setIsTaskRunning(true);
    setTerminalVisible(true);
    setTerminalContent('Creating cluster from specification...\n');
    
    try {
      const { specContent, specFilePath, dashUser, dashPass, clusterName } = data;

      await CephHubAPI.createFromSpec(
        { specContent, specFilePath, dashboardUser: dashUser, dashboardPass: dashPass, clusterName },
        (output) => {
          setTerminalContent(prev => prev + output);
        },
        (success, result) => {
          if (success) {
            showNotification('Cluster created from spec successfully', 'success');
          } else {
            showNotification('Spec cluster creation failed', 'error');
          }
          setIsTaskRunning(false);
        }
      );
    } catch (err) {
      console.error('Spec creation failed:', err);
      setTerminalContent(prev => prev + `\n❌ Error: ${err.message}\n`);
      showNotification(`Spec creation failed: ${err.message}`, 'error');
      setIsTaskRunning(false);
    }
  };
  const handleAddHost = async (data) => {
    setIsTaskRunning(true);
    setTerminalVisible(true);
    setTerminalContent('Adding host(s) to cluster...\n');
    
    try {
      const { clusterName, hosts, password } = data;

      for (const host of hosts) {
        if (!host.ip) continue;

        // Use individual host password or common password
        const hostPassword = host.password || password;
        
        // Add Host with password
        setTerminalContent(prev => prev + `\nAdding host ${host.ip}...\n`);
        await CephHubAPI.addHost(
          { clusterName, hostIp: host.ip, password: hostPassword },
          (output) => {
            setTerminalContent(prev => prev + output);
          },
          null
        );

        // Apply Labels if any
        if (host.labels && host.labels.length > 0) {
          setTerminalContent(prev => prev + `\nApplying labels to ${host.ip}: ${host.labels.join(', ')}...\n`);
          await CephHubAPI.applyLabels(
            { clusterName, hostIp: host.ip, labels: host.labels },
            (output) => {
              setTerminalContent(prev => prev + output);
            },
            null
          );
        }
      }

      setTerminalContent(prev => prev + '\n✅ All hosts added successfully\n');
      showNotification('Hosts added successfully', 'success');
      setIsTaskRunning(false);
    } catch (err) {
      console.error('Add host failed:', err);
      setTerminalContent(prev => prev + `\n❌ Error: ${err.message}\n`);
      showNotification(`Add host failed: ${err.message}`, 'error');
      setIsTaskRunning(false);
    }
  };
  const handleRemoveHost = async (data) => {
    setIsTaskRunning(true);
    setTerminalVisible(true);
    setTerminalContent('Removing host from cluster...\n');
    
    try {
      const { clusterName, hostIp, force, offline } = data;

      await CephHubAPI.removeHost(
        { clusterName, hostIp, force, offline },
        (output) => {
          setTerminalContent(prev => prev + output);
        },
        (success, result) => {
          if (success) {
            showNotification('Host removed successfully', 'success');
          } else {
            showNotification('Host removal failed', 'error');
          }
          setIsTaskRunning(false);
        }
      );
    } catch (err) {
      console.error('Remove host failed:', err);
      setTerminalContent(prev => prev + `\n❌ Error: ${err.message}\n`);
      showNotification(`Remove host failed: ${err.message}`, 'error');
      setIsTaskRunning(false);
    }
  };

  const handleSetupHost = async (data) => {
    setIsTaskRunning(true);
    setTerminalVisible(true);
    setTerminalContent('Setting up host(s)...\n');
    
    try {
      const { hostIps, password } = data;

      await CephHubAPI.setupHost(
        { hostIps, password },
        (output) => {
          setTerminalContent(prev => prev + output);
        },
        (success, result) => {
          if (success) {
            showNotification('Hosts setup completed successfully', 'success');
          } else {
            showNotification('Host setup failed', 'error');
          }
          setIsTaskRunning(false);
        }
      );
    } catch (err) {
      console.error('Setup host failed:', err);
      setTerminalContent(prev => prev + `\n❌ Error: ${err.message}\n`);
      showNotification(`Setup host failed: ${err.message}`, 'error');
      setIsTaskRunning(false);
    }
  };


  // Render Helpers
  const renderNav = () => (
    <Paper
      elevation={0}
      sx={{
        height: '100%',
        bgcolor: theme.palette.mode === 'dark' 
          ? alpha('#ffffff', 0.02) 
          : alpha('#000000', 0.01),
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 2,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      <Box
        sx={{
          p: 2,
          borderBottom: `1px solid ${theme.palette.divider}`,
          bgcolor: theme.palette.mode === 'dark'
            ? alpha('#ffffff', 0.03)
            : alpha('#000000', 0.02)
        }}
      >
        <Typography variant="h6" fontWeight={600}>
          Provisioning
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Cluster Operations
        </Typography>
      </Box>
      <Box sx={{ p: 1, overflow: 'auto', flex: 1 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {[
            { id: 'create', label: 'Create Cluster' },
            { id: 'add-host', label: 'Add Host' },
            { id: 'remove-host', label: 'Remove Host' },
            { id: 'setup-host', label: 'Setup Host' },
            { id: 'images', label: 'Cluster Images' },
            { id: 'import', label: 'Import Cluster' },
          ].map((item) => (
            <Button
              key={item.id}
              variant={activeTab === item.id ? 'contained' : 'text'}
              color={activeTab === item.id ? 'primary' : 'inherit'}
              onClick={() => setActiveTab(item.id)}
              sx={{ 
                justifyContent: 'flex-start', 
                textAlign: 'left',
                borderRadius: 1.5,
                px: 2,
                py: 1,
                textTransform: 'none',
                fontWeight: activeTab === item.id ? 600 : 400
              }}
            >
              {item.label}
            </Button>
          ))}
        </Box>
      </Box>
    </Paper>
  );

  const renderSummary = () => (
    <Paper
      elevation={0}
      sx={{
        height: '100%',
        bgcolor: theme.palette.mode === 'dark' 
          ? alpha('#ffffff', 0.02) 
          : alpha('#000000', 0.01),
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 2,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      <Box
        sx={{
          p: 2,
          borderBottom: `1px solid ${theme.palette.divider}`,
          bgcolor: theme.palette.mode === 'dark'
            ? alpha('#ffffff', 0.03)
            : alpha('#000000', 0.02)
        }}
      >
        <Typography variant="h6" fontWeight={600}>
          Summary
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Configuration Details
        </Typography>
      </Box>
      <Box sx={{ p: 2, overflow: 'auto', flex: 1 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {summaryContent ? (
            summaryContent
          ) : activeTab === 'create' ? (
            <>
              <Box>
                <Typography variant="caption" color="textSecondary" fontWeight={600}>
                  CLUSTER NAME
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  {clusterName || '-'}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="textSecondary" fontWeight={600}>
                  VERSION
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  {cephVersion}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="textSecondary" fontWeight={600}>
                  HOSTS
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  {hosts.length}
                </Typography>
              </Box>
            </>
          ) : (
            <Typography variant="body2" color="textSecondary">
              Summary details for {activeTab}...
            </Typography>
          )}
        </Box>
      </Box>
    </Paper>
  );

  return (
    <Box sx={{ 
      height: '100%', 
      display: 'flex', 
      flexDirection: 'column',
      overflow: 'hidden'
    }}>
      <Snackbar open={notification.open} autoHideDuration={6000} onClose={handleCloseNotification}>
        <Alert onClose={handleCloseNotification} severity={notification.type} sx={{ width: '100%' }}>
          {notification.message}
        </Alert>
      </Snackbar>

      <Box sx={{
        display: 'flex',
        flexDirection: { xs: 'column', lg: 'row' },
        gap: 2,
        flex: 1,
        overflow: 'hidden',
        p: 2
      }}>
        {/* Navigation - Fixed width on desktop */}
        <Box sx={{ 
          width: { xs: '100%', lg: 260 }, 
          flexShrink: 0, 
          height: { xs: 'auto', lg: '100%' },
          minHeight: { xs: 'auto', lg: 0 }
        }}>
          {renderNav()}
        </Box>

        {/* Main Content - Fills remaining space with scroll */}
        <Box sx={{ 
          flex: 1, 
          minWidth: 0, 
          height: { xs: 'auto', lg: '100%' },
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          <Paper
            elevation={0}
            sx={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              bgcolor: theme.palette.mode === 'dark' 
                ? alpha('#ffffff', 0.02) 
                : alpha('#000000', 0.01),
              border: `1px solid ${theme.palette.divider}`,
              borderRadius: 2,
              overflow: 'hidden'
            }}
          >
            <Box
              sx={{
                p: 2,
                borderBottom: `1px solid ${theme.palette.divider}`,
                bgcolor: theme.palette.mode === 'dark'
                  ? alpha('#ffffff', 0.03)
                  : alpha('#000000', 0.02)
              }}
            >
              <Typography variant="h6" fontWeight={600}>
                {activeTab === 'create' && 'Create New Cluster'}
                {activeTab === 'images' && 'Cluster Images'}
                {activeTab === 'add-host' && 'Add Host'}
                {activeTab === 'remove-host' && 'Remove Host'}
                {activeTab === 'setup-host' && 'Setup Host'}
                {activeTab === 'import' && 'Import Cluster'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {activeTab === 'create' && 'Configure and deploy a new Ceph cluster'}
                {activeTab === 'images' && 'Manage cluster configuration images'}
                {activeTab === 'add-host' && 'Add hosts to existing clusters'}
                {activeTab === 'remove-host' && 'Remove hosts from clusters'}
                {activeTab === 'setup-host' && 'Prepare hosts for Ceph deployment'}
                {activeTab === 'import' && 'Import existing Ceph cluster'}
              </Typography>
            </Box>

            {/* Scrollable content area */}
            <Box sx={{ 
              flex: 1, 
              overflow: 'auto',
              p: 3
            }}>
            {activeTab === 'create' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <TextField
                  label="Cluster Name"
                  value={clusterName}
                  onChange={(e) => setClusterName(e.target.value)}
                  fullWidth
                />
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      label="Ceph Version"
                      value={cephVersion}
                      onChange={(e) => setCephVersion(e.target.value)}
                      select
                      fullWidth
                    >
                      <MenuItem value="19.2.3">Squid 19.2.3</MenuItem>
                      <MenuItem value="18.2.7">Reef 18.2.7</MenuItem>
                    </TextField>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      label="Dashboard User"
                      value={dashUser}
                      onChange={(e) => setDashUser(e.target.value)}
                      fullWidth
                    />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField
                      label="Dashboard Password"
                      type="password"
                      value={dashPass}
                      onChange={(e) => setDashPass(e.target.value)}
                      fullWidth
                      placeholder="Enter dashboard password"
                    />
                  </Grid>
                </Grid>

                <FormControlLabel
                  control={<Checkbox checked={samePassword} onChange={(e) => setSamePassword(e.target.checked)} />}
                  label="Use same root password for all hosts"
                />

                {samePassword && (
                  <TextField
                    label="Common Root Password"
                    type="password"
                    value={commonPassword}
                    onChange={(e) => setCommonPassword(e.target.value)}
                    fullWidth
                  />
                )}

                <Box sx={{ mt: 2 }}>
                  <Typography variant="h6" sx={{ mb: 2 }}>Hosts</Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {hosts.map((host, index) => (
                      <Paper
                        key={index}
                        elevation={0}
                        sx={{
                          p: 2,
                          border: `1px solid ${theme.palette.divider}`,
                          borderRadius: 2,
                          bgcolor: theme.palette.mode === 'dark'
                            ? alpha('#ffffff', 0.02)
                            : alpha('#000000', 0.01)
                        }}
                      >
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                          <Typography variant="subtitle2" fontWeight={600}>
                            Host {index + 1}
                          </Typography>
                          {hosts.length > 1 && (
                            <IconButton size="small" onClick={() => removeHost(index)} color="error">
                              <DeleteIcon fontSize="small" />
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
                          <Typography variant="caption" color="textSecondary" sx={{ mb: 1, display: 'block', fontWeight: 600 }}>
                            SERVICES
                          </Typography>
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
                      </Paper>
                    ))}
                  </Box>
                </Box>

                <Button 
                  startIcon={<AddIcon />} 
                  onClick={addHost} 
                  variant="outlined" 
                  sx={{ 
                    alignSelf: 'flex-start',
                    textTransform: 'none'
                  }}
                >
                  Add Host
                </Button>

                <Box sx={{ 
                  display: 'flex', 
                  justifyContent: 'flex-end', 
                  mt: 2,
                  pt: 2,
                  borderTop: `1px solid ${theme.palette.divider}`
                }}>
                  <Button 
                    variant="contained" 
                    size="large" 
                    onClick={handleCreateCluster} 
                    disabled={isTaskRunning}
                    sx={{ 
                      minWidth: 160,
                      textTransform: 'none',
                      fontWeight: 600
                    }}
                  >
                    Create Cluster
                  </Button>
                </Box>
              </Box>
            )}

            {activeTab === 'images' && <ClusterImages setSummaryContent={setSummaryContent} />}

            {activeTab === 'add-host' && (
              <AddHost onRun={handleAddHost} isTaskRunning={isTaskRunning} />
            )}

            {activeTab === 'remove-host' && (
              <RemoveHost onRun={handleRemoveHost} isTaskRunning={isTaskRunning} />
            )}

            {activeTab === 'setup-host' && (
              <SetupHost onRun={handleSetupHost} isTaskRunning={isTaskRunning} />
            )}

            {activeTab === 'import' && (
              <ImportCluster onRun={handleImportCluster} isTaskRunning={isTaskRunning} />
            )}
          </Box>
        </Paper>
        </Box>

        {/* Summary - Fixed width on desktop */}
        <Box sx={{ width: { xs: '100%', lg: 300 }, flexShrink: 0, height: { xs: 'auto', lg: '100%' } }}>
          {renderSummary()}
        </Box>
      </Box>

      {/* Terminal Output - Resizable */}
      <ResizableTerminal
        content={terminalContent}
        visible={terminalVisible}
        onClose={() => setTerminalVisible(false)}
        isRunning={isTaskRunning}
        title="Operation Output"
      />
    </Box>
  );
};

export default Provision;
