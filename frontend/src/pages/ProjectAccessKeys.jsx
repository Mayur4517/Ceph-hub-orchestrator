import React, { useEffect, useState } from 'react';
import {
  Box,
  Container,
  Typography,
  Alert,
  AlertTitle,
  CircularProgress,
  Breadcrumbs,
  Link,
  Grid,
} from '@mui/material';
import {
  Home as HomeIcon,
  FolderOpen as ProjectIcon,
  Key as KeyIcon,
  ChevronRight as ChevronRightIcon,
} from '@mui/icons-material';
import { useParams, Link as RouterLink } from 'react-router-dom';
import KeyCard from '../components/s3keys/KeyCard';
import UsageExamples from '../components/s3keys/UsageExamples';
import LockedCard from '../components/s3keys/LockedCard';
import useS3Keys from '../hooks/useS3Keys';

const ProjectAccessKeys = () => {
  const { projectId } = useParams();
  const { keys, loading, error, fetchKeys, revealSecret, rotateKeys } = useS3Keys(projectId);
  const [hasPermission, setHasPermission] = useState(true);

  useEffect(() => {
    fetchKeys();
  }, [projectId]);

  // Check permissions (you can integrate with your auth context)
  useEffect(() => {
    // TODO: Replace with actual permission check from auth context
    // const user = useAuth();
    // const canView = user.role === 'superadmin' || user.role === 'org_admin' || user.role === 'project_admin';
    // setHasPermission(canView);
    
    // For now, assume user has permission
    setHasPermission(true);
  }, []);

  if (loading) {
    return (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '60vh',
          flexDirection: 'column',
          gap: 2,
        }}
      >
        <CircularProgress size={48} />
        <Typography variant="body1" color="text.secondary">
          Loading S3 access keys...
        </Typography>
      </Box>
    );
  }

  if (!hasPermission) {
    return (
      <Container maxWidth="md" sx={{ py: 4 }}>
        <LockedCard />
      </Container>
    );
  }

  if (error && error.includes('not provisioned')) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Alert severity="info" sx={{ mb: 3 }}>
          <AlertTitle>S3 Keys Not Yet Provisioned</AlertTitle>
          S3 access keys will be automatically created when your project is approved and provisioned.
          Contact your organization admin if you need assistance.
        </Alert>
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Alert severity="error" sx={{ mb: 3 }}>
          <AlertTitle>Error Loading S3 Keys</AlertTitle>
          {error}
        </Alert>
      </Container>
    );
  }

  return (
    <Box sx={{ bgcolor: 'background.default', minHeight: '100vh', py: 4 }}>
      <Container maxWidth="xl">
        {/* Breadcrumbs */}
        <Breadcrumbs
          separator={<ChevronRightIcon fontSize="small" />}
          sx={{ mb: 3 }}
        >
          <Link
            component={RouterLink}
            to="/"
            underline="hover"
            sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
            color="inherit"
          >
            <HomeIcon fontSize="small" />
            Home
          </Link>
          <Link
            component={RouterLink}
            to="/projects"
            underline="hover"
            sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
            color="inherit"
          >
            <ProjectIcon fontSize="small" />
            Projects
          </Link>
          <Typography
            sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
            color="text.primary"
          >
            <KeyIcon fontSize="small" />
            S3 Access Keys
          </Typography>
        </Breadcrumbs>

        {/* Page Header */}
        <Box sx={{ mb: 4 }}>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            S3 Access Keys
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {keys?.projectName || 'Project'}
          </Typography>
        </Box>

        {/* Security Warning */}
        <Alert
          severity="warning"
          icon={<KeyIcon />}
          sx={{ mb: 4, borderLeft: 4, borderColor: 'warning.main' }}
        >
          <AlertTitle sx={{ fontWeight: 600 }}>
            Treat these credentials like a password
          </AlertTitle>
          Never share your secret key or commit it to version control. Anyone with these credentials
          can access your S3 storage. Rotate your keys immediately if they are compromised.
        </Alert>

        {/* Main Content */}
        <Grid container spacing={3}>
          {/* Left Column - Key Cards */}
          <Grid item xs={12} lg={6}>
            <KeyCard
              keys={keys}
              onRevealSecret={revealSecret}
              onRotateKeys={rotateKeys}
              onKeysUpdated={fetchKeys}
            />
          </Grid>

          {/* Right Column - Usage Examples */}
          <Grid item xs={12} lg={6}>
            <UsageExamples
              accessKey={keys?.accessKey}
              endpoint={keys?.endpoint}
              projectName={keys?.projectName}
            />
          </Grid>
        </Grid>

        {/* Additional Info */}
        <Box sx={{ mt: 4 }}>
          <Alert severity="info" variant="outlined">
            <AlertTitle>Need Help?</AlertTitle>
            Check the usage examples above for code samples in your preferred language. If you're having
            trouble connecting, verify your endpoint URL and ensure your keys are correct. Contact support
            if you continue to experience issues.
          </Alert>
        </Box>
      </Container>
    </Box>
  );
};

export default ProjectAccessKeys;
