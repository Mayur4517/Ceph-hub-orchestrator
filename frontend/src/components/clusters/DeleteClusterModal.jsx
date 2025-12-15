import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Box,
  Typography,
  Alert,
  FormControlLabel,
  Checkbox,
  Chip,
  Paper,
  useTheme,
  alpha
} from '@mui/material';
import {
  Warning as WarningIcon,
  DeleteForever as DeleteForeverIcon,
  Storage as StorageIcon
} from '@mui/icons-material';

export const DeleteClusterModal = ({ 
  isOpen, 
  clusterName, 
  onConfirm, 
  onCancel, 
  isDeleting = false 
}) => {
  const theme = useTheme();
  const [confirmInput, setConfirmInput] = useState('');
  const [cleanDisks, setCleanDisks] = useState(false);

  const handleConfirm = () => {
    if (confirmInput === clusterName && onConfirm) {
      onConfirm(cleanDisks);
      setConfirmInput('');
      setCleanDisks(false);
    }
  };

  const handleClose = () => {
    if (!isDeleting) {
      setConfirmInput('');
      setCleanDisks(false);
      onCancel();
    }
  };

  const isConfirmValid = confirmInput === clusterName;

  return (
    <Dialog 
      open={isOpen} 
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          bgcolor: theme.palette.mode === 'dark' ? '#1a1a1a' : '#ffffff',
          backgroundImage: 'none',
          border: theme.palette.mode === 'dark' 
            ? '1px solid rgba(255, 82, 82, 0.3)' 
            : '1px solid rgba(211, 47, 47, 0.3)',
          boxShadow: theme.palette.mode === 'dark'
            ? '0 8px 32px rgba(255, 82, 82, 0.2)'
            : '0 8px 32px rgba(211, 47, 47, 0.15)'
        }
      }}
    >
      <DialogTitle
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          bgcolor: theme.palette.mode === 'dark' 
            ? alpha('#ff5252', 0.1) 
            : alpha('#d32f2f', 0.05),
          borderBottom: theme.palette.mode === 'dark'
            ? '1px solid rgba(255, 82, 82, 0.2)'
            : '1px solid rgba(211, 47, 47, 0.2)',
          pb: 2
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 48,
            height: 48,
            borderRadius: '12px',
            bgcolor: theme.palette.mode === 'dark' 
              ? alpha('#ff5252', 0.15) 
              : alpha('#d32f2f', 0.1),
            color: '#ff5252'
          }}
        >
          <DeleteForeverIcon sx={{ fontSize: 28 }} />
        </Box>
        <Box flex={1}>
          <Typography variant="h6" component="div" fontWeight={600}>
            Delete Cluster
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Permanently remove this cluster
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ pt: 3, pb: 2 }}>
        {/* Warning Alert */}
        <Alert 
          severity="error" 
          icon={<WarningIcon />}
          sx={{ 
            mb: 3,
            bgcolor: theme.palette.mode === 'dark'
              ? alpha('#ff5252', 0.1)
              : alpha('#d32f2f', 0.05),
            '& .MuiAlert-icon': {
              color: '#ff5252'
            }
          }}
        >
          <Typography variant="body2" fontWeight={600} gutterBottom>
            This action cannot be undone!
          </Typography>
          <Typography variant="body2">
            This will permanently destroy the cluster and all its data.
          </Typography>
        </Alert>

        {/* Cluster Info */}
        <Paper
          elevation={0}
          sx={{
            p: 2,
            mb: 3,
            bgcolor: theme.palette.mode === 'dark'
              ? alpha('#ffffff', 0.03)
              : alpha('#000000', 0.02),
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: 2
          }}
        >
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Cluster to delete:
          </Typography>
          <Chip
            label={clusterName}
            color="error"
            variant="outlined"
            sx={{ 
              fontWeight: 600,
              fontSize: '0.875rem'
            }}
          />
        </Paper>

        {/* Disk Cleaning Option */}
        <Paper
          elevation={0}
          sx={{
            p: 2,
            mb: 3,
            bgcolor: theme.palette.mode === 'dark'
              ? alpha('#ff9800', 0.05)
              : alpha('#ff9800', 0.03),
            border: `1px solid ${alpha('#ff9800', 0.2)}`,
            borderRadius: 2
          }}
        >
          <FormControlLabel
            control={
              <Checkbox
                checked={cleanDisks}
                onChange={(e) => setCleanDisks(e.target.checked)}
                disabled={isDeleting}
                sx={{
                  color: '#ff9800',
                  '&.Mui-checked': {
                    color: '#ff9800'
                  }
                }}
              />
            }
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <StorageIcon sx={{ fontSize: 20, color: '#ff9800' }} />
                <Box>
                  <Typography variant="body2" fontWeight={600}>
                    Deep Clean OSD Disks
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Wipe all Ceph metadata, LVM structures, and disk signatures
                  </Typography>
                </Box>
              </Box>
            }
            sx={{ m: 0, alignItems: 'flex-start' }}
          />
        </Paper>

        {/* Confirmation Input */}
        <Box>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Type <Typography component="span" fontWeight={700} color="error">
              {clusterName}
            </Typography> to confirm:
          </Typography>
          <TextField
            fullWidth
            value={confirmInput}
            onChange={(e) => setConfirmInput(e.target.value)}
            placeholder={`Type "${clusterName}" to confirm`}
            disabled={isDeleting}
            autoComplete="off"
            autoFocus
            error={confirmInput !== '' && !isConfirmValid}
            helperText={
              confirmInput !== '' && !isConfirmValid
                ? 'Cluster name does not match'
                : ' '
            }
            sx={{
              '& .MuiOutlinedInput-root': {
                bgcolor: theme.palette.mode === 'dark'
                  ? alpha('#ffffff', 0.02)
                  : alpha('#000000', 0.01),
                '&.Mui-focused fieldset': {
                  borderColor: theme.palette.error.main
                }
              }
            }}
          />
        </Box>
      </DialogContent>

      <DialogActions
        sx={{
          px: 3,
          pb: 3,
          gap: 1,
          borderTop: `1px solid ${theme.palette.divider}`
        }}
      >
        <Button
          onClick={handleClose}
          disabled={isDeleting}
          variant="outlined"
          sx={{
            minWidth: 100,
            textTransform: 'none',
            fontWeight: 600
          }}
        >
          Cancel
        </Button>
        <Button
          onClick={handleConfirm}
          disabled={isDeleting || !isConfirmValid}
          variant="contained"
          color="error"
          startIcon={isDeleting ? null : <DeleteForeverIcon />}
          sx={{
            minWidth: 140,
            textTransform: 'none',
            fontWeight: 600,
            bgcolor: '#d32f2f',
            '&:hover': {
              bgcolor: '#b71c1c'
            }
          }}
        >
          {isDeleting ? 'Deleting...' : 'Delete Cluster'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
