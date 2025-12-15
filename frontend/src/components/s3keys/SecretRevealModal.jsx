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
  CircularProgress,
} from '@mui/material';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ShieldIcon from '@mui/icons-material/Shield';

const SecretRevealModal = ({ open, onClose, onConfirm, loading }) => {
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
              backgroundColor: 'warning.light',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldIcon sx={{ color: 'warning.dark', fontSize: 28 }} />
          </Box>
          <Typography variant="h6" fontWeight={600}>
            Reveal Secret Key
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent>
        <Alert severity="warning" sx={{ mb: 3 }}>
          <Typography variant="body2" fontWeight={600}>
            Security Notice
          </Typography>
        </Alert>

        <Typography variant="body1" paragraph>
          Secret keys should be treated like passwords. They provide full access to your object storage.
        </Typography>

        <Typography variant="body2" color="text.secondary" paragraph>
          <strong>Important:</strong>
        </Typography>

        <Box component="ul" sx={{ pl: 2, mb: 2 }}>
          <Typography component="li" variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            The secret key will only be shown <strong>once</strong>
          </Typography>
          <Typography component="li" variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Save it in a secure location (password manager)
          </Typography>
          <Typography component="li" variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Never share it or commit it to version control
          </Typography>
          <Typography component="li" variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            If compromised, rotate the keys immediately
          </Typography>
        </Box>

        <FormControlLabel
          control={
            <Checkbox
              checked={understood}
              onChange={(e) => setUnderstood(e.target.checked)}
              color="primary"
            />
          }
          label={
            <Typography variant="body2">
              I understand this key will only be shown once and will save it securely
            </Typography>
          }
        />
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleConfirm}
          disabled={!understood || loading}
          startIcon={loading ? <CircularProgress size={20} /> : null}
        >
          {loading ? 'Revealing...' : 'Reveal Secret Key'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SecretRevealModal;
