import React, { useState, useEffect } from 'react';
import { Box, Typography, Button, Grid, Chip, IconButton, Collapse, TextField, Checkbox, FormControlLabel, Paper, Alert, Snackbar } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import ImageWizard from './ImageWizard';

const ClusterImages = ({ setSummaryContent }) => {
  const theme = useTheme();
  const [view, setView] = useState('list'); // 'list', 'create', 'deploy'
  const [images, setImages] = useState([]);
  const [selectedImage, setSelectedImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState({ open: false, message: '', type: 'info' });
  const [terminalOutput, setTerminalOutput] = useState('');
  const [terminalVisible, setTerminalVisible] = useState(false);
  const [isTaskRunning, setIsTaskRunning] = useState(false);
  const [expandedImage, setExpandedImage] = useState(null);

  // Image Wizard States
  const [wizardStep, setWizardStep] = useState(1);
  const [imageConfig, setImageConfig] = useState({
    name: '', description: '', tags: [],
    cephVersion: '19.2.3', nodes: 3, networkMode: 'single', publicNetwork: '10.51.0.0/16', clusterNetwork: '', dashboardPort: 8443, monPort: 3300,
    nodeRoles: [],
    storageStrategy: 'auto-detect-type', deviceFilters: { rotational: true }, osdsPerDevice: 1, encryption: false, separateWal: false, separateDb: false,
    services: {
      rgw: { enabled: false, port: 80, instances: 1 },
      mds: { enabled: false, filesystemName: 'cephfs' },
      monitoring: { enabled: true, prometheus: true, grafana: true, alertmanager: true, nodeExporter: true },
      nfs: { enabled: false, instances: 1 },
      iscsi: { enabled: false, pool: '', apiPort: 5000 }
    }
  });

  // Deploy from Image States
  const [deployConfig, setDeployConfig] = useState({
    clusterName: '', dashUser: 'admin', dashPass: '', hosts: [], samePassword: true, commonPassword: ''
  });

  const logToFile = (message) => {
    const timestamp = new Date().toISOString();
    setTerminalOutput(prev => prev + `[${timestamp}] ${message}\n`);
  };

  const appendTerminal = (text) => setTerminalOutput(prev => prev + text);
  const clearTerminal = () => setTerminalOutput('');

  const showNotification = (message, type) => setNotification({ open: true, message, type });
  const handleCloseNotification = () => setNotification({ ...notification, open: false });

  useEffect(() => {
    if (view === 'list') fetchImages();
  }, [view]);

  const fetchImages = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/images');
      if (response.ok) {
        const data = await response.json();
        setImages(data);
      } else {
        throw new Error('Failed to fetch images');
      }
    } catch (err) {
      console.error('Failed to fetch images:', err);
      showNotification('Failed to load cluster images', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Initialize node roles when nodes count changes
  useEffect(() => {
    if (imageConfig.nodes > 0) {
      const currentRoles = imageConfig.nodeRoles;
      const roles = [];
      for (let i = 1; i <= imageConfig.nodes; i++) {
        const existingRole = currentRoles.find(r => r.nodeIndex === i);
        if (existingRole) {
          roles.push(existingRole);
        } else {
          roles.push({
            nodeIndex: i,
            isBootstrap: i === 1,
            roles: i === 1 ? ['mon', 'mgr', 'osd'] : ['mon', 'osd'],
            labels: i === 1 ? ['_admin', 'mon', 'mgr', 'osd'] : ['mon', 'osd']
          });
        }
      }
      if (roles.length !== currentRoles.length) {
        setImageConfig(prev => ({ ...prev, nodeRoles: roles }));
      }
    }
  }, [imageConfig.nodes]);

  const handleCreateImage = async () => {
    setIsTaskRunning(true);
    setTerminalVisible(true);
    clearTerminal();

    try {
      logToFile('=== Creating Cluster Image ===');

      const response = await fetch('/api/images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: imageConfig })
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Failed to create image');
      }

      const data = await response.json();
      logToFile(data.output || 'Image creation started...');

      // In a real app, we'd poll for status or use SSE.
      // For now, we assume the script output is returned or we wait.
      // The backend exec waits for completion, so we should get the result.

      logToFile('\nSuccess!');
      showNotification(`Image "${imageConfig.name}" created successfully!`, 'success');
      setView('list');
      setWizardStep(1);
      fetchImages(); // Refresh list
    } catch (err) {
      logToFile(`\nError: ${err.message}`);
      showNotification(`Failed to create image: ${err.message}`, 'error');
    } finally {
      setIsTaskRunning(false);
    }
  };

  const handleDeployFromImage = async () => {
    if (!selectedImage) return;
    setIsTaskRunning(true);
    setTerminalVisible(true);
    clearTerminal();

    try {
      logToFile('=== Deploying Cluster from Image ===');

      const response = await fetch(`/api/images/${selectedImage.name}/deploy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clusterName: deployConfig.clusterName,
          dashUser: deployConfig.dashUser,
          dashPass: deployConfig.dashPass,
          hosts: deployConfig.hosts,
          commonPassword: deployConfig.samePassword ? deployConfig.commonPassword : ''
        })
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Deployment failed');
      }

      const data = await response.json();
      logToFile(data.output || 'Deployment started...');

      logToFile('\nSuccess!');
      showNotification(`Cluster "${deployConfig.clusterName}" deployed successfully!`, 'success');
      setView('list');
    } catch (err) {
      logToFile(`\nError: ${err.message}`);
      showNotification('Deployment failed', 'error');
    } finally {
      setIsTaskRunning(false);
    }
  };

  const handleDeleteImage = async (imageName) => {
    if (!confirm(`Delete image "${imageName}"?`)) return;
    try {
      const response = await fetch(`/api/images/${imageName}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Failed to delete image');
      }

      showNotification(`Image "${imageName}" deleted`, 'success');
      fetchImages();
    } catch (err) {
      console.error('Delete failed:', err);
      showNotification('Failed to delete image', 'error');
    }
  };

  const renderDeployForm = () => {
    const nodeCount = selectedImage?.cluster_config?.nodes || selectedImage?.nodes || 1;
    
    return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h4">Deploy Cluster from Image: {selectedImage?.name}</Typography>
        <Button variant="outlined" onClick={() => setView('list')} disabled={isTaskRunning}>Cancel</Button>
      </Box>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" gutterBottom>Image Configuration</Typography>
        <Grid container spacing={2}>
          <Grid item xs={4}><Typography variant="body2" color="textSecondary">Ceph Version</Typography><Typography>{selectedImage?.ceph_version}</Typography></Grid>
          <Grid item xs={4}><Typography variant="body2" color="textSecondary">Nodes Required</Typography><Typography>{nodeCount}</Typography></Grid>
          <Grid item xs={4}><Typography variant="body2" color="textSecondary">Services</Typography><Typography>{Object.keys(selectedImage?.services || {}).filter(k => selectedImage.services[k].enabled).join(', ').toUpperCase()}</Typography></Grid>
        </Grid>
      </Paper>

      <TextField label="Cluster Name" value={deployConfig.clusterName} onChange={(e) => setDeployConfig({ ...deployConfig, clusterName: e.target.value })} fullWidth required />

      <Grid container spacing={2}>
        <Grid item xs={6}>
          <TextField label="Dashboard User" value={deployConfig.dashUser} onChange={(e) => setDeployConfig({ ...deployConfig, dashUser: e.target.value })} fullWidth />
        </Grid>
        <Grid item xs={6}>
          <TextField label="Dashboard Password" type="password" value={deployConfig.dashPass} onChange={(e) => setDeployConfig({ ...deployConfig, dashPass: e.target.value })} fullWidth />
        </Grid>
      </Grid>

      <Typography variant="h5">Host Configuration ({deployConfig.hosts.length} nodes)</Typography>
      <FormControlLabel control={<Checkbox checked={deployConfig.samePassword} onChange={(e) => setDeployConfig({ ...deployConfig, samePassword: e.target.checked })} />} label="Use same password for all hosts" />

      {deployConfig.samePassword && (
        <TextField label="Common Password" type="password" value={deployConfig.commonPassword} onChange={(e) => {
          setDeployConfig(prev => ({ ...prev, commonPassword: e.target.value, hosts: prev.hosts.map(h => ({ ...h, password: e.target.value })) }));
        }} fullWidth />
      )}

      {deployConfig.hosts.map((host, index) => (
        <Box key={index} sx={{ p: 2, border: `1px solid ${theme.palette.divider}`, borderRadius: 1 }}>
          <Typography variant="subtitle2" gutterBottom>Node {index + 1} {index === 0 && <Chip label="Bootstrap" size="small" color="primary" />}</Typography>
          <Grid container spacing={2}>
            <Grid item xs={6}>
              <TextField label="IP Address" value={host.ip} onChange={(e) => {
                const newHosts = [...deployConfig.hosts]; newHosts[index].ip = e.target.value; setDeployConfig({ ...deployConfig, hosts: newHosts });
              }} fullWidth size="small" />
            </Grid>
            <Grid item xs={6}>
              <TextField label="Hostname" value={host.hostname} onChange={(e) => {
                const newHosts = [...deployConfig.hosts]; newHosts[index].hostname = e.target.value; setDeployConfig({ ...deployConfig, hosts: newHosts });
              }} fullWidth size="small" />
            </Grid>
            {!deployConfig.samePassword && (
              <Grid item xs={12}>
                <TextField label="Password" type="password" value={host.password} onChange={(e) => {
                  const newHosts = [...deployConfig.hosts]; newHosts[index].password = e.target.value; setDeployConfig({ ...deployConfig, hosts: newHosts });
                }} fullWidth size="small" />
              </Grid>
            )}
          </Grid>
        </Box>
      ))}

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
        <Button variant="contained" size="large" onClick={handleDeployFromImage} disabled={isTaskRunning || !deployConfig.clusterName}>
          {isTaskRunning ? 'Deploying...' : 'Deploy Cluster'}
        </Button>
      </Box>
    </Box>
    );
  };

  const renderImageList = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h4">Cluster Images</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setView('create')}>Create New Image</Button>
      </Box>

      {loading ? <Typography>Loading...</Typography> : images.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 8, color: 'text.secondary' }}>
          <Typography variant="h2">📦</Typography>
          <Typography variant="h6">No Cluster Images</Typography>
          <Button variant="outlined" sx={{ mt: 2 }} onClick={() => setView('create')}>Create Image</Button>
        </Box>
      ) : (
        images.map(image => {
          // Safe access to cluster config with fallback
          const clusterConfig = image.cluster_config || {};
          const nodeCount = clusterConfig.nodes || image.nodes || 1;
          const networkMode = clusterConfig.network_mode || image.networkMode || 'single';
          const publicNetwork = clusterConfig.public_network || image.publicNetwork || 'N/A';
          const storageStrategy = image.storage_config?.strategy || image.storageStrategy || 'auto';
          
          return (
          <Paper key={image.id} variant="outlined" sx={{ overflow: 'hidden' }}>
            <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }} onClick={() => setExpandedImage(expandedImage === image.id ? null : image.id)}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Typography variant="h4">📦</Typography>
                <Box>
                  <Typography variant="h6">{image.name}</Typography>
                  <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                    <Chip label={`Ceph ${image.ceph_version}`} size="small" variant="outlined" />
                    <Chip label={`${nodeCount} Nodes`} size="small" variant="outlined" />
                    {image.tags?.map(t => <Chip key={t} label={t} size="small" />)}
                  </Box>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Button variant="contained" size="small" startIcon={<PlayArrowIcon />} onClick={(e) => {
                  e.stopPropagation();
                  setSelectedImage(image);
                  const hosts = Array(nodeCount).fill().map((_, i) => ({ ip: '', password: '', hostname: `node-${i + 1}` }));
                  setDeployConfig(prev => ({ ...prev, hosts }));
                  setView('deploy');
                }}>Deploy</Button>
                <IconButton size="small" color="error" onClick={(e) => { e.stopPropagation(); handleDeleteImage(image.name); }}><DeleteIcon /></IconButton>
                <IconButton size="small">{expandedImage === image.id ? <ExpandLessIcon /> : <ExpandMoreIcon />}</IconButton>
              </Box>
            </Box>
            <Collapse in={expandedImage === image.id}>
              <Box sx={{ p: 2, bgcolor: 'action.hover', borderTop: `1px solid ${theme.palette.divider}` }}>
                <Grid container spacing={3}>
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" gutterBottom>Configuration</Typography>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 1, fontSize: '0.875rem' }}>
                      <Box color="text.secondary">Network Mode:</Box><Box>{networkMode}</Box>
                      <Box color="text.secondary">Public Network:</Box><Box>{publicNetwork}</Box>
                      <Box color="text.secondary">Storage Strategy:</Box><Box>{storageStrategy}</Box>
                    </Box>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" gutterBottom>Services</Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      {Object.entries(image.services || {}).map(([k, v]) => (
                        <Chip key={k} label={k.toUpperCase()} color={v.enabled ? 'success' : 'default'} size="small" variant={v.enabled ? 'filled' : 'outlined'} />
                      ))}
                    </Box>
                  </Grid>
                </Grid>
              </Box>
            </Collapse>
          </Paper>
          );
        })
      )}
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, height: '100%' }}>
      <Snackbar open={notification.open} autoHideDuration={6000} onClose={handleCloseNotification}>
        <Alert onClose={handleCloseNotification} severity={notification.type} sx={{ width: '100%' }}>{notification.message}</Alert>
      </Snackbar>

      {view === 'list' && renderImageList()}
      {view === 'create' && (
        <ImageWizard
          step={wizardStep}
          config={imageConfig}
          onChange={setImageConfig}
          onNext={() => setWizardStep(s => s + 1)}
          onBack={() => setWizardStep(s => s - 1)}
          onSubmit={handleCreateImage}
          onCancel={() => { setView('list'); setWizardStep(1); }}
          isSubmitting={isTaskRunning}
          setSummaryContent={setSummaryContent}
        />
      )}
      {view === 'deploy' && renderDeployForm()}

      {terminalOutput && (
        <Paper sx={{ mt: 'auto', p: 2, bgcolor: '#1e1e1e', color: '#fff', fontFamily: 'monospace', maxHeight: 200, overflow: 'auto' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="caption">Terminal Output</Typography>
            <Button size="small" onClick={() => setTerminalVisible(!terminalVisible)} sx={{ color: 'inherit' }}>{terminalVisible ? 'Hide' : 'Show'}</Button>
          </Box>
          <Collapse in={terminalVisible}>
            <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{terminalOutput}</pre>
          </Collapse>
        </Paper>
      )}
    </Box>
  );
};

export default ClusterImages;
