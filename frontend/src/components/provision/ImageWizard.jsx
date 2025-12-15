import React, { useEffect, useRef } from 'react';
import { 
  Box, 
  Typography, 
  Chip, 
  Divider, 
  TextField, 
  MenuItem, 
  Button, 
  FormControlLabel, 
  Checkbox, 
  Radio, 
  RadioGroup, 
  Grid, 
  Paper, 
  Stepper, 
  Step, 
  StepLabel,
  Alert
} from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import DescriptionIcon from '@mui/icons-material/Description';

const ImageWizard = ({
  step,
  config,
  onChange,
  onNext,
  onBack,
  onSubmit,
  onCancel,
  isSubmitting,
  setSummaryContent,
  useSpecFile,
  setUseSpecFile,
  specFileContent,
  setSpecFileContent,
  specFileName,
  setSpecFileName
}) => {
  const theme = useTheme();
  const fileInputRef = useRef(null);

  // Update parent summary whenever config or step changes
  useEffect(() => {
    if (setSummaryContent) {
      setSummaryContent(
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box>
            <Typography variant="caption" color="textSecondary">IMAGE NAME</Typography>
            <Typography variant="body1" sx={{ wordBreak: 'break-all' }}>{config.name || '-'}</Typography>
          </Box>

          <Divider />

          <Box>
            <Typography variant="caption" color="textSecondary">CONFIGURATION</Typography>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
              <Typography variant="body2">Ceph Version</Typography>
              <Typography variant="body2" fontWeight="bold">{config.cephVersion}</Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
              <Typography variant="body2">Nodes</Typography>
              <Typography variant="body2" fontWeight="bold">{config.nodes}</Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
              <Typography variant="body2">Network</Typography>
              <Typography variant="body2" fontWeight="bold" sx={{ textTransform: 'capitalize' }}>{config.networkMode}</Typography>
            </Box>
          </Box>

          <Divider />

          <Box>
            <Typography variant="caption" color="textSecondary">SERVICES</Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
              {config.services.rgw.enabled && <Chip label="RGW" size="small" color="primary" />}
              {config.services.mds.enabled && <Chip label="MDS" size="small" color="primary" />}
              {config.services.monitoring.enabled && <Chip label="Monitoring" size="small" color="primary" />}
              {!config.services.rgw.enabled && !config.services.mds.enabled && !config.services.monitoring.enabled && (
                <Typography variant="body2" color="textSecondary">None selected</Typography>
              )}
            </Box>
          </Box>
          <Divider />

          <Box>
            <Typography variant="caption" color="textSecondary">PROGRESS</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
              <Box sx={{ flex: 1 }}>
                <Stepper activeStep={step - 1} alternativeLabel sx={{ '.MuiStepIcon-root': { fontSize: '1.2rem' } }}>
                  {steps.map((label) => (
                    <Step key={label.number}>
                      <StepLabel></StepLabel>
                    </Step>
                  ))}
                </Stepper>
              </Box>
              <Typography variant="body2">{step} / 7</Typography>
            </Box>
          </Box>
        </Box>
      );
    }

    // Cleanup on unmount
    return () => {
      if (setSummaryContent) setSummaryContent(null);
    };
  }, [config, step, setSummaryContent]);

  const updateConfig = (field, value) => {
    onChange({ ...config, [field]: value });
  };

  const updateNestedConfig = (parent, field, value) => {
    onChange({
      ...config,
      [parent]: {
        ...config[parent],
        [field]: value
      }
    });
  };

  const toggleNodeRole = (nodeIndex, role) => {
    const nodeRoles = [...config.nodeRoles];
    const nodeRole = nodeRoles.find(n => n.nodeIndex === nodeIndex);

    if (nodeRole.roles.includes(role)) {
      nodeRole.roles = nodeRole.roles.filter(r => r !== role);
      nodeRole.labels = nodeRole.labels.filter(l => l !== role && l !== `_${role}`);
    } else {
      nodeRole.roles.push(role);
      if (!nodeRole.labels.includes(role)) {
        nodeRole.labels.push(role);
      }
    }

    onChange({ ...config, nodeRoles });
  };

  // Spec file handling functions
  const handleFileSelect = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      setSpecFileName(file.name);
      const reader = new FileReader();
      reader.onload = (e) => {
        setSpecFileContent(e.target.result);
      };
      reader.readAsText(file);
    }
  };

  const handleFileDrop = (event) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file && (file.name.endsWith('.yaml') || file.name.endsWith('.yml'))) {
      setSpecFileName(file.name);
      const reader = new FileReader();
      reader.onload = (e) => {
        setSpecFileContent(e.target.result);
      };
      reader.readAsText(file);
    }
  };

  const handleDragOver = (event) => {
    event.preventDefault();
  };

  const renderStep1 = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography variant="h6" gutterBottom>Basic Information</Typography>
        <Typography variant="body2" color="textSecondary">Define the basic details for your cluster image template</Typography>
      </Box>

      <TextField
        label="Image Name"
        value={config.name}
        onChange={(e) => updateConfig('name', e.target.value)}
        placeholder="e.g., production-3node-hdd"
        helperText="3-64 characters, alphanumeric with hyphens and underscores"
        fullWidth
        required
      />

      <TextField
        label="Description"
        value={config.description}
        onChange={(e) => updateConfig('description', e.target.value)}
        placeholder="Describe the purpose and configuration of this cluster image..."
        multiline
        rows={4}
        fullWidth
      />

      <TextField
        label="Tags"
        value={config.tags.join(', ')}
        onChange={(e) => updateConfig('tags', e.target.value.split(',').map(t => t.trim()).filter(t => t))}
        placeholder="production, hdd, monitoring"
        helperText="Comma-separated tags to organize and filter images"
        fullWidth
      />

      {/* Spec File Option */}
      <Divider sx={{ my: 2 }} />

      <FormControlLabel
        control={
          <Checkbox 
            checked={useSpecFile} 
            onChange={(e) => setUseSpecFile(e.target.checked)} 
          />
        }
        label="Create from Specification File (YAML)"
      />

      {useSpecFile && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Import a Ceph spec file to automatically configure the cluster. 
          IPs will be extracted and used during deployment.
        </Alert>
      )}

      {useSpecFile && (
        <Paper
          elevation={0}
          sx={{
            p: 3,
            border: `2px dashed ${theme.palette.divider}`,
            borderRadius: 2,
            bgcolor: theme.palette.mode === 'dark' 
              ? alpha('#ffffff', 0.02) 
              : alpha('#000000', 0.01),
            textAlign: 'center',
            cursor: 'pointer',
            transition: 'all 0.2s',
            '&:hover': {
              borderColor: theme.palette.primary.main,
              bgcolor: theme.palette.mode === 'dark'
                ? alpha('#ffffff', 0.04)
                : alpha('#000000', 0.02)
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          onDrop={handleFileDrop}
          onDragOver={handleDragOver}
        >
          <CloudUploadIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h6" gutterBottom>
            Drag & drop spec file here
          </Typography>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            or click to browse (.yaml, .yml files)
          </Typography>
          {specFileName && (
            <Chip 
              icon={<DescriptionIcon />} 
              label={specFileName} 
              color="primary" 
              sx={{ mt: 2 }} 
            />
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".yaml,.yml"
            style={{ display: 'none' }}
            onChange={handleFileSelect}
          />
        </Paper>
      )}

      {useSpecFile && (
        <>
          <Typography sx={{ my: 2, textAlign: 'center', color: 'text.secondary' }}>
            OR
          </Typography>
          
          <TextField
            multiline
            rows={12}
            fullWidth
            label="Paste Spec File Content"
            value={specFileContent}
            onChange={(e) => setSpecFileContent(e.target.value)}
            placeholder="service_type: host&#10;addr: 10.51.240.100&#10;hostname: node1&#10;---&#10;service_type: host&#10;addr: 10.51.240.101&#10;hostname: node2"
            sx={{
              fontFamily: 'monospace',
              '& textarea': {
                fontFamily: 'monospace',
                fontSize: '0.875rem'
              }
            }}
          />
        </>
      )}
    </Box>
  );

  const renderStep2 = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography variant="h6" gutterBottom>Cluster Configuration</Typography>
        <Typography variant="body2" color="textSecondary">Configure the basic cluster parameters</Typography>
      </Box>

      <TextField
        select
        label="Ceph Version"
        value={config.cephVersion}
        onChange={(e) => updateConfig('cephVersion', e.target.value)}
        fullWidth
      >
        <MenuItem value="20.2.0">20.2.0 (Tentacle - Latest)</MenuItem>
        <MenuItem value="19.2.3">19.2.3 (Squid - Stable) [Recommended]</MenuItem>
        <MenuItem value="18.2.7">18.2.7 (Reef - Stable)</MenuItem>
      </TextField>

      <TextField
        label="Number of Nodes"
        type="number"
        value={config.nodes}
        onChange={(e) => updateConfig('nodes', parseInt(e.target.value) || 3)}
        inputProps={{ min: 3, max: 10 }}
        helperText="⚠️ Minimum 3 nodes recommended for high availability"
        fullWidth
      />

      <Box>
        <Typography variant="subtitle2" gutterBottom>Network Mode</Typography>
        <RadioGroup
          value={config.networkMode}
          onChange={(e) => updateConfig('networkMode', e.target.value)}
        >
          <FormControlLabel value="single" control={<Radio />} label="Single Network (Public only)" />
          <FormControlLabel value="dual" control={<Radio />} label="Dual Network (Public + Cluster)" />
        </RadioGroup>
      </Box>

      <TextField
        label="Public Network CIDR"
        value={config.publicNetwork}
        onChange={(e) => updateConfig('publicNetwork', e.target.value)}
        placeholder="10.51.0.0/16"
        helperText="Network for client traffic (template, actual IPs provided at deployment)"
        fullWidth
      />

      {config.networkMode === 'dual' && (
        <TextField
          label="Cluster Network CIDR"
          value={config.clusterNetwork}
          onChange={(e) => updateConfig('clusterNetwork', e.target.value)}
          placeholder="10.52.0.0/16"
          helperText="Network for OSD replication traffic"
          fullWidth
        />
      )}
    </Box>
  );

  const renderStep3 = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography variant="h6" gutterBottom>Node Roles Configuration</Typography>
        <Typography variant="body2" color="textSecondary">Define which services run on each node</Typography>
      </Box>

      <Grid container spacing={2}>
        {config.nodeRoles.map((node) => (
          <Grid item xs={12} md={6} key={node.nodeIndex}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <Typography variant="subtitle1">Node {node.nodeIndex}</Typography>
                {node.isBootstrap && <Chip label="Bootstrap" size="small" color="primary" />}
              </Box>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {['mon', 'mgr', 'osd', 'mds', 'rgw'].map(role => (
                  <FormControlLabel
                    key={role}
                    control={
                      <Checkbox
                        checked={node.roles.includes(role)}
                        onChange={() => toggleNodeRole(node.nodeIndex, role)}
                        size="small"
                      />
                    }
                    label={role.toUpperCase()}
                  />
                ))}
              </Box>
            </Paper>
          </Grid>
        ))}
      </Grid>

      <Paper sx={{ p: 2, bgcolor: 'warning.light', color: 'warning.contrastText' }}>
        <Typography variant="subtitle2" fontWeight="bold">⚠️ Requirements:</Typography>
        <ul style={{ margin: '8px 0 0 20px', padding: 0 }}>
          <li>At least 3 MON daemons recommended</li>
          <li>At least 2 MGR daemons recommended</li>
          <li>At least 3 OSDs for data replication</li>
        </ul>
      </Paper>
    </Box>
  );

  const renderStep4 = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography variant="h6" gutterBottom>Storage Configuration</Typography>
        <Typography variant="body2" color="textSecondary">Define how storage devices are selected and configured</Typography>
      </Box>

      <TextField
        select
        label="Device Selection Strategy"
        value={config.storageStrategy}
        onChange={(e) => updateConfig('storageStrategy', e.target.value)}
        fullWidth
      >
        <MenuItem value="auto-detect-all">Auto-detect all available devices</MenuItem>
        <MenuItem value="auto-detect-type">Select by device type (HDD/SSD)</MenuItem>
        <MenuItem value="specific-paths">Specify device paths</MenuItem>
        <MenuItem value="by-size">Filter by size</MenuItem>
      </TextField>

      {config.storageStrategy === 'auto-detect-type' && (
        <Box>
          <Typography variant="subtitle2" gutterBottom>Device Type</Typography>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <FormControlLabel
              control={<Checkbox checked={config.deviceFilters.rotational === true} onChange={(e) => updateNestedConfig('deviceFilters', 'rotational', e.target.checked ? true : false)} />}
              label="HDD (Rotational)"
            />
            <FormControlLabel
              control={<Checkbox checked={config.deviceFilters.rotational === false} onChange={(e) => updateNestedConfig('deviceFilters', 'rotational', e.target.checked ? false : true)} />}
              label="SSD (Non-rotational)"
            />
          </Box>
        </Box>
      )}

      <TextField
        label="OSDs per Device"
        type="number"
        value={config.osdsPerDevice}
        onChange={(e) => updateConfig('osdsPerDevice', parseInt(e.target.value) || 1)}
        inputProps={{ min: 1, max: 4 }}
        fullWidth
      />

      <Box>
        <Typography variant="subtitle2" gutterBottom>Advanced Options</Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
          <FormControlLabel
            control={<Checkbox checked={config.encryption} onChange={(e) => updateConfig('encryption', e.target.checked)} />}
            label="Enable Encryption (LUKS)"
          />
          <FormControlLabel
            control={<Checkbox checked={config.separateWal} onChange={(e) => updateConfig('separateWal', e.target.checked)} />}
            label="Separate WAL devices"
          />
          <FormControlLabel
            control={<Checkbox checked={config.separateDb} onChange={(e) => updateConfig('separateDb', e.target.checked)} />}
            label="Separate DB devices"
          />
        </Box>
      </Box>
    </Box>
  );

  const renderStep5 = () => renderStep2(); // Network config is in step 2

  const renderStep6 = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography variant="h6" gutterBottom>Services Configuration</Typography>
        <Typography variant="body2" color="textSecondary">Enable and configure optional services</Typography>
      </Box>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <FormControlLabel
          control={
            <Checkbox
              checked={config.services.rgw.enabled}
              onChange={(e) => updateNestedConfig('services', 'rgw', { ...config.services.rgw, enabled: e.target.checked })}
            />
          }
          label={<Typography variant="subtitle1">RGW (RADOS Gateway)</Typography>}
        />
        <Typography variant="body2" color="textSecondary" sx={{ ml: 4 }}>Object storage service - S3/Swift compatible</Typography>

        {config.services.rgw.enabled && (
          <Box sx={{ mt: 2, ml: 4 }}>
            <TextField
              label="Port"
              type="number"
              value={config.services.rgw.port}
              onChange={(e) => updateNestedConfig('services', 'rgw', { ...config.services.rgw, port: parseInt(e.target.value) || 80 })}
              size="small"
            />
          </Box>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <FormControlLabel
          control={
            <Checkbox
              checked={config.services.mds.enabled}
              onChange={(e) => updateNestedConfig('services', 'mds', { ...config.services.mds, enabled: e.target.checked })}
            />
          }
          label={<Typography variant="subtitle1">MDS (Metadata Server)</Typography>}
        />
        <Typography variant="body2" color="textSecondary" sx={{ ml: 4 }}>Required for CephFS filesystem</Typography>

        {config.services.mds.enabled && (
          <Box sx={{ mt: 2, ml: 4 }}>
            <TextField
              label="Filesystem Name"
              value={config.services.mds.filesystemName}
              onChange={(e) => updateNestedConfig('services', 'mds', { ...config.services.mds, filesystemName: e.target.value })}
              size="small"
              placeholder="cephfs"
            />
          </Box>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <FormControlLabel
          control={
            <Checkbox
              checked={config.services.monitoring.enabled}
              onChange={(e) => updateNestedConfig('services', 'monitoring', { ...config.services.monitoring, enabled: e.target.checked })}
            />
          }
          label={<Typography variant="subtitle1">Monitoring Stack</Typography>}
        />
        <Typography variant="body2" color="textSecondary" sx={{ ml: 4 }}>Prometheus, Grafana, Alertmanager, Node Exporter</Typography>
      </Paper>
    </Box>
  );

  const renderStep7 = () => (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography variant="h6" gutterBottom>Review & Create</Typography>
        <Typography variant="body2" color="textSecondary">Review your cluster image configuration</Typography>
      </Box>

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
            <Typography variant="subtitle2" gutterBottom>📋 Image Details</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 1, fontSize: '0.875rem' }}>
              <Box color="text.secondary">Name:</Box><Box fontWeight="bold">{config.name || 'Not set'}</Box>
              <Box color="text.secondary">Description:</Box><Box>{config.description || 'None'}</Box>
              <Box color="text.secondary">Tags:</Box><Box>{config.tags.join(', ') || 'None'}</Box>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
            <Typography variant="subtitle2" gutterBottom>⚙️ Cluster Configuration</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 1, fontSize: '0.875rem' }}>
              <Box color="text.secondary">Ceph Version:</Box><Box fontWeight="bold">{config.cephVersion}</Box>
              <Box color="text.secondary">Nodes:</Box><Box fontWeight="bold">{config.nodes}</Box>
              <Box color="text.secondary">Network:</Box><Box>{config.publicNetwork} ({config.networkMode})</Box>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle2" gutterBottom>🖥️ Node Roles</Typography>
            <Grid container spacing={2}>
              {config.nodeRoles.map(node => (
                <Grid item xs={6} md={4} key={node.nodeIndex}>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Typography variant="body2" color="textSecondary">Node {node.nodeIndex}:</Typography>
                    <Typography variant="body2" fontWeight="bold">{node.roles.map(r => r.toUpperCase()).join(', ')}</Typography>
                  </Box>
                </Grid>
              ))}
            </Grid>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
            <Typography variant="subtitle2" gutterBottom>💾 Storage</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 1, fontSize: '0.875rem' }}>
              <Box color="text.secondary">Strategy:</Box><Box fontWeight="bold">{config.storageStrategy}</Box>
              <Box color="text.secondary">OSDs per device:</Box><Box fontWeight="bold">{config.osdsPerDevice}</Box>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
            <Typography variant="subtitle2" gutterBottom>🔧 Services</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 1, fontSize: '0.875rem' }}>
              <Box color="text.secondary">RGW:</Box><Box>{config.services.rgw.enabled ? '✓ Enabled' : '✗ Disabled'}</Box>
              <Box color="text.secondary">MDS:</Box><Box>{config.services.mds.enabled ? '✓ Enabled' : '✗ Disabled'}</Box>
              <Box color="text.secondary">Monitoring:</Box><Box>{config.services.monitoring.enabled ? '✓ Enabled' : '✗ Disabled'}</Box>
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );

  const steps = [
    { number: 1, label: 'Basic Info', render: renderStep1 },
    { number: 2, label: 'Cluster Config', render: renderStep2 },
    { number: 3, label: 'Node Roles', render: renderStep3 },
    { number: 4, label: 'Storage', render: renderStep4 },
    { number: 5, label: 'Network', render: renderStep5 },
    { number: 6, label: 'Services', render: renderStep6 },
    { number: 7, label: 'Review', render: renderStep7 }
  ];

  const currentStep = steps[step - 1];
  const canProceed = () => {
    if (step === 1) return config.name.length >= 3;
    return true;
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4, height: '100%' }}>
      <Box>
        <Typography variant="h4" gutterBottom>Create Cluster Image</Typography>
        <Stepper activeStep={step - 1} alternativeLabel>
          {steps.map((s) => (
            <Step key={s.number}>
              <StepLabel>{s.label}</StepLabel>
            </Step>
          ))}
        </Stepper>
      </Box>

      <Box sx={{ flex: 1, overflow: 'auto', p: 1 }}>
        {currentStep.render()}
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2, pt: 2, borderTop: `1px solid ${theme.palette.divider}` }}>
        <Button variant="outlined" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Box sx={{ display: 'flex', gap: 2 }}>
          {step > 1 && (
            <Button variant="outlined" onClick={onBack} disabled={isSubmitting}>Back</Button>
          )}
          {step < 7 ? (
            <Button variant="contained" onClick={onNext} disabled={!canProceed() || isSubmitting}>Next</Button>
          ) : (
            <Button variant="contained" onClick={onSubmit} disabled={!canProceed() || isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Image'}
            </Button>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default ImageWizard;
