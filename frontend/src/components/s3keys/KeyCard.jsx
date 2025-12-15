import React, { useState } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Button,
  IconButton,
  TextField,
  Chip,
  Divider,
  Stack,
  Tooltip,
  CircularProgress,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import RefreshIcon from '@mui/icons-material/Refresh';
import DownloadIcon from '@mui/icons-material/Download';
import KeyIcon from '@mui/icons-material/Key';
import CheckIcon from '@mui/icons-material/Check';

const KeyCard = ({ 
  accessKey, 
  secretKey, 
  endpoint, 
  rotatedAt,
  onRevealSecret,
  onRotateKeys,
  onDownloadConfig,
  loading 
}) => {
  const [copiedField, setCopiedField] = useState(null);
  const [revealedSecret, setRevealedSecret] = useState(null);
  const [revealing, setRevealing] = useState(false);

  const handleCopy = async (text, field) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleRevealSecret = async () => {
    setRevealing(true);
    try {
      const secret = await onRevealSecret();
      setRevealedSecret(secret);
    } catch (err) {
      console.error('Failed to reveal secret:', err);
    } finally {
      setRevealing(false);
    }
  };

  const handleHideSecret = () => {
    setRevealedSecret(null);
  };

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: 2,
              backgroundColor: 'primary.main',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              mr: 2,
            }}
          >
            <KeyIcon sx={{ color: 'white', fontSize: 24 }} />
          </Box>
          <Box>
            <Typography variant="h6" fontWeight={600}>
              S3 Access Keys
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Use these credentials to access object storage
            </Typography>
          </Box>
        </Box>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <Stack spacing={3}>
            {/* Access Key */}
            <Box>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Access Key
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TextField
                  fullWidth
                  value={accessKey}
                  InputProps={{
                    readOnly: true,
                    sx: { fontFamily: 'monospace', fontSize: '0.875rem' },
                  }}
                  size="small"
                />
                <Tooltip title={copiedField === 'accessKey' ? 'Copied!' : 'Copy'}>
                  <IconButton
                    onClick={() => handleCopy(accessKey, 'accessKey')}
                    size="small"
                    color={copiedField === 'accessKey' ? 'success' : 'default'}
                  >
                    {copiedField === 'accessKey' ? <CheckIcon /> : <ContentCopyIcon />}
                  </IconButton>
                </Tooltip>
              </Box>
            </Box>

            {/* Secret Key */}
            <Box>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Secret Key
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TextField
                  fullWidth
                  value={revealedSecret || (secretKey ? secretKey : '••••••••••••••••••••••••••••••••')}
                  type={revealedSecret ? 'text' : 'password'}
                  InputProps={{
                    readOnly: true,
                    sx: { fontFamily: 'monospace', fontSize: '0.875rem' },
                  }}
                  size="small"
                />
                {revealedSecret ? (
                  <>
                    <Tooltip title={copiedField === 'secretKey' ? 'Copied!' : 'Copy'}>
                      <IconButton
                        onClick={() => handleCopy(revealedSecret, 'secretKey')}
                        size="small"
                        color={copiedField === 'secretKey' ? 'success' : 'default'}
                      >
                        {copiedField === 'secretKey' ? <CheckIcon /> : <ContentCopyIcon />}
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Hide">
                      <IconButton onClick={handleHideSecret} size="small">
                        <VisibilityOffIcon />
                      </IconButton>
                    </Tooltip>
                  </>
                ) : (
                  <Tooltip title="Reveal">
                    <IconButton 
                      onClick={handleRevealSecret} 
                      size="small"
                      disabled={revealing}
                    >
                      {revealing ? <CircularProgress size={20} /> : <VisibilityIcon />}
                    </IconButton>
                  </Tooltip>
                )}
              </Box>
            </Box>

            {/* Endpoint */}
            <Box>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Endpoint URL
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TextField
                  fullWidth
                  value={endpoint}
                  InputProps={{
                    readOnly: true,
                    sx: { fontFamily: 'monospace', fontSize: '0.875rem' },
                  }}
                  size="small"
                />
                <Tooltip title={copiedField === 'endpoint' ? 'Copied!' : 'Copy'}>
                  <IconButton
                    onClick={() => handleCopy(endpoint, 'endpoint')}
                    size="small"
                    color={copiedField === 'endpoint' ? 'success' : 'default'}
                  >
                    {copiedField === 'endpoint' ? <CheckIcon /> : <ContentCopyIcon />}
                  </IconButton>
                </Tooltip>
              </Box>
            </Box>

            {/* Metadata */}
            {rotatedAt && (
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Last rotated: {new Date(rotatedAt).toLocaleString()}
                </Typography>
              </Box>
            )}

            <Divider />

            {/* Actions */}
            <Stack direction="row" spacing={2}>
              <Button
                variant="outlined"
                startIcon={<RefreshIcon />}
                onClick={onRotateKeys}
                fullWidth
              >
                Rotate Keys
              </Button>
              <Button
                variant="outlined"
                startIcon={<DownloadIcon />}
                onClick={onDownloadConfig}
                fullWidth
              >
                AWS Config
              </Button>
            </Stack>
          </Stack>
        )}
      </CardContent>
    </Card>
  );
};

export default KeyCard;
