import React, { useState, useCallback } from 'react';
import { Box, TextField, Button, Typography, Grid, Paper } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';

const ClusterFromSpec = ({ onRun, isTaskRunning }) => {
  const theme = useTheme();
  const [specPath, setSpecPath] = useState('/root/ceph-specs/cluster.yaml');
  const [dashUser, setDashUser] = useState('admin');
  const [dashPass, setDashPass] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      handleFile(file);
    }
  }, []);

  const [specContent, setSpecContent] = useState('');

  const [clusterName, setClusterName] = useState('');

  const handleFile = (file) => {
    setUploadStatus('Uploading...');
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target.result;
      setSpecContent(content);
      setSpecPath(file.name);
      setUploadStatus(`Loaded ${file.name}`);
    };
    reader.readAsText(file);
  };

  const handleSubmit = async () => {
    if (!specContent) {
      alert('Please upload a spec file first.');
      return;
    }
    if (!clusterName) {
      alert('Please enter a cluster name.');
      return;
    }

    onRun({
      clusterName: clusterName,
      specContent: specContent,
      specFilePath: `/tmp/${clusterName}-spec.yaml`,
      dashUser,
      dashPass,
      operation: 'cluster-from-spec'
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="body1" color="textSecondary">
        Deploy a Ceph cluster using a pre-defined YAML specification file.
      </Typography>

      <TextField
        label="Cluster Name"
        value={clusterName}
        onChange={(e) => setClusterName(e.target.value)}
        fullWidth
        required
        placeholder="e.g., my-cluster"
        helperText="Unique name for the new cluster"
      />

      <Paper
        variant="outlined"
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        sx={{
          p: 4,
          border: `2px dashed ${dragActive ? theme.palette.primary.main : theme.palette.divider}`,
          backgroundColor: dragActive ? 'rgba(110, 59, 220, 0.05)' : 'transparent',
          textAlign: 'center',
          cursor: 'pointer',
          transition: 'all 0.2s ease'
        }}
      >
        <CloudUploadIcon sx={{ fontSize: 48, color: theme.palette.text.secondary, mb: 2 }} />
        <Typography variant="h6" color="textPrimary">
          Drag and drop your spec file here
        </Typography>
        <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
          or click to select a file
        </Typography>
        <input
          type="file"
          id="file-upload"
          style={{ display: 'none' }}
          onChange={(e) => e.target.files[0] && handleFile(e.target.files[0])}
        />
        <Button variant="outlined" onClick={() => document.getElementById('file-upload').click()}>
          Browse Files
        </Button>
        {uploadStatus && (
          <Typography variant="caption" display="block" sx={{ mt: 2, color: theme.palette.primary.main }}>
            {uploadStatus}
          </Typography>
        )}
      </Paper>

      <TextField
        label="Spec File Path (Optional override)"
        value={specPath}
        onChange={(e) => setSpecPath(e.target.value)}
        fullWidth
        placeholder="/path/to/cluster-spec.yaml"
        helperText="Original filename"
        disabled
      />

      <Typography variant="h3" sx={{ mt: 2 }}>Dashboard Credentials (Optional)</Typography>
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6}>
          <TextField
            label="Dashboard User"
            value={dashUser}
            onChange={(e) => setDashUser(e.target.value)}
            fullWidth
          />
        </Grid>
        <Grid item xs={12} sm={6}>
          <TextField
            label="Dashboard Password"
            type="password"
            value={dashPass}
            onChange={(e) => setDashPass(e.target.value)}
            fullWidth
          />
        </Grid>
      </Grid>

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
        <Button variant="contained" size="large" onClick={handleSubmit} disabled={isTaskRunning || !specContent || !clusterName}>
          Deploy from Spec
        </Button>
      </Box>
    </Box>
  );
};

export default ClusterFromSpec;
