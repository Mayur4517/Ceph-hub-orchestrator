import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  FormControlLabel,
  Checkbox,
  Alert,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  CircularProgress,
} from '@mui/material';
import WarningIcon from '@mui/icons-material/Warning';
import CancelIcon from '@mui/icons-material/Cancel';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';

const RotateKeysDialog = ({ open, onClose, onConfirm, loading }) => {
  const [understood, setUnderstood] = useState(false);

  const handleConfirm = async () => {
    if (understood) {
      await onConfirm();
      setUnderstood(false);
    }
  };

  const handleClose = () => {
    setUnderstood(false);
    onClose();
  };

  return (
    <Dialog 
      open={open} 
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              backgroundColor: 'error.light',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <WarningIcon sx={{ color: 'error.dark', fontSize: 28 }} />
          </Box>
          <Typography variant="h6" fontWeight={600}>
            Rotate S3 Access Keys?
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent>
        <Alert severity="error" sx={{ mb: 3 }}>
          <Typography variant="body2" fontWeight={600}>
            This action will invalidate ALL existing keys
          </Typography>
        </Alert>

        <Typography variant="body1" paragraph>
          Rotating keys will generate new credentials and <strong>immediately invalidate</strong> the current ones.
        </Typography>

        <Typography variant="subtitle2" gutterBottom sx={{ mt: 3, mb: 1 }}>
          Impact:
        </Typography>

        <List dense>
          <ListItem>
            <ListItemIcon sx={{ minWidth: 36 }}>
              <CancelIcon color="error" fontSize="small" />
            </ListItemIcon>
            <ListItemText 
              primary="Current applications will stop working"
              secondary="All services using the old keys will lose access"
            />
          </ListItem>

          <ListItem>
            <ListItemIcon sx={{ minWidth: 36 }}>
              <CheckCircleIcon color="success" fontSize="small" />
            </ListItemIcon>
            <ListItemText 
              primary="You will receive new credentials"
              secondary="New access key and secret key will be generated"
            />
          </ListItem>

          <ListItem>
            <ListItemIcon sx={{ minWidth: 36 }}>
              <ErrorOutlineIcon color="warning" fontSize="small" />
            </ListItemIcon>
            <ListItemText 
              primary="Update all applications immediately"
              secondary="Configure new keys in all systems to restore access"
            />
          </ListItem>
        </List>

        <FormControlLabel
          control={
            <Checkbox
              checked={understood}
              onChange={(e) => setUnderstood(e.target.checked)}
              color="error"
            />
          }
          label={
            <Typography variant="body2">
              I understand the impact and will update all applications with the new keys
            </Typography>
          }
          sx={{ mt: 2 }}
        />
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={handleConfirm}
          disabled={!understood || loading}
          startIcon={loading ? <CircularProgress size={20} /> : null}
        >
          {loading ? 'Rotating...' : 'Rotate Keys'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default RotateKeysDialog;
