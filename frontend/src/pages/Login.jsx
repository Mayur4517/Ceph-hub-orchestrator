import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Tabs,
  Tab,
  Stack,
  LinearProgress,
  Fade,
  Slide,
  alpha,
  Divider
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import PersonAddOutlinedIcon from '@mui/icons-material/PersonAddOutlined';
import CloudIcon from '@mui/icons-material/Cloud';

export default function Login({ onLoginSuccess }) {
  const theme = useTheme();
  const [tab, setTab] = useState(0);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!username || !password) {
      setError('Please enter username and password');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const endpoint = tab === 0 ? '/api/auth/login' : '/api/auth/register';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await resp.json();
      
      if (!resp.ok) {
        setError(data.error || 'Authentication failed');
        setLoading(false);
        return;
      }

      if (tab === 0 && data.token) {
        // Login success
        setSuccess('Login successful! Refreshing cluster tokens...');
        localStorage.setItem('ceph_hub_jwt', data.token);
        localStorage.setItem('ceph_hub_user', username);
        
        // Show refresh results
        if (data.refresh && data.refresh.length > 0) {
          const successCount = data.refresh.filter(r => r.success).length;
          console.log(`✅ Refreshed tokens for ${successCount}/${data.refresh.length} clusters`);
        }
        
        setTimeout(() => {
          if (onLoginSuccess) onLoginSuccess();
          else window.location.reload();
        }, 800);
      } else {
        // Registration success
        setSuccess('Account created! Please sign in.');
        setTab(0);
        setPassword('');
        setLoading(false);
      }
    } catch (err) {
      setError(err.message || 'Network error');
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: theme.palette.mode === 'dark'
          ? `linear-gradient(135deg, ${theme.palette.background.default} 0%, ${alpha(theme.palette.primary.main, 0.15)} 100%)`
          : `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.05)} 0%, ${alpha(theme.palette.secondary.main, 0.08)} 100%)`,
        position: 'relative',
        overflow: 'hidden',
        '&::before': {
          content: '""',
          position: 'absolute',
          top: '-50%',
          left: '-50%',
          width: '200%',
          height: '200%',
          background: `radial-gradient(circle, ${alpha(theme.palette.primary.main, 0.1)} 0%, transparent 70%)`,
          animation: 'pulse 15s ease-in-out infinite',
        },
        '@keyframes pulse': {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '50%': { transform: 'translate(-5%, -5%) scale(1.1)' },
        },
      }}
    >
      {/* Floating background shapes */}
      <Box
        sx={{
          position: 'absolute',
          top: '10%',
          right: '15%',
          width: 120,
          height: 120,
          borderRadius: '30% 70% 70% 30% / 30% 30% 70% 70%',
          background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.2)} 0%, ${alpha(theme.palette.secondary.main, 0.1)} 100%)`,
          animation: 'float 6s ease-in-out infinite',
          '@keyframes float': {
            '0%, 100%': { transform: 'translateY(0)' },
            '50%': { transform: 'translateY(-20px)' },
          },
        }}
      />

      <Box
        sx={{
          position: 'absolute',
          bottom: '15%',
          left: '10%',
          width: 100,
          height: 100,
          borderRadius: '63% 37% 54% 46% / 55% 48% 52% 45%',
          background: `linear-gradient(135deg, ${alpha(theme.palette.secondary.main, 0.15)} 0%, ${alpha(theme.palette.primary.main, 0.1)} 100%)`,
          animation: 'float 8s ease-in-out infinite 2s',
        }}
      />

      <Fade in timeout={800}>
        <Card
          elevation={24}
          sx={{
            width: 480,
            maxWidth: '95%',
            borderRadius: 4,
            position: 'relative',
            overflow: 'visible',
            backdropFilter: 'blur(20px)',
            background: theme.palette.mode === 'dark'
              ? alpha(theme.palette.background.paper, 0.85)
              : alpha(theme.palette.background.paper, 0.95),
            border: `1px solid ${alpha(theme.palette.divider, 0.1)}`,
            boxShadow: `0 8px 32px ${alpha(theme.palette.common.black, 0.2)}`,
            transition: 'all 0.3s ease',
            '&:hover': {
              transform: 'translateY(-4px)',
              boxShadow: `0 12px 48px ${alpha(theme.palette.common.black, 0.25)}`,
            },
          }}
        >
          {loading && <LinearProgress sx={{ position: 'absolute', top: 0, left: 0, right: 0 }} />}
          
          <CardContent sx={{ p: 4 }}>
            <Stack spacing={3} alignItems="center">
              {/* Zoho Logo with Animation */}
              <Slide direction="down" in timeout={600}>
                <Box
                  component="img"
                  src="/zoho-logo.png"
                  alt="Zoho"
                  sx={{
                    height: 50,
                    width: 'auto',
                    mb: 1,
                    filter: theme.palette.mode === 'dark' ? 'brightness(1.2)' : 'brightness(0.9)',
                    transition: 'transform 0.3s ease',
                    '&:hover': {
                      transform: 'scale(1.05)',
                    },
                  }}
                />
              </Slide>

              {/* Title */}
              <Box textAlign="center">
                <Typography
                  variant="h4"
                  fontWeight={700}
                  sx={{
                    background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.secondary.main} 100%)`,
                    backgroundClip: 'text',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    mb: 0.5,
                  }}
                >
                  Ceph Hub
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Multi-cluster Ceph Management Platform
                </Typography>
              </Box>

              {/* Tabs */}
              <Tabs
                value={tab}
                onChange={(e, v) => {
                  setTab(v);
                  setError('');
                  setSuccess('');
                }}
                centered
                sx={{
                  width: '100%',
                  '& .MuiTab-root': {
                    minHeight: 48,
                    fontWeight: 600,
                    fontSize: '0.95rem',
                  },
                }}
              >
                <Tab icon={<LockOutlinedIcon />} iconPosition="start" label="Sign In" />
                <Tab icon={<PersonAddOutlinedIcon />} iconPosition="start" label="Sign Up" />
              </Tabs>

              <Divider sx={{ width: '100%' }} />

              {/* Form */}
              <Box component="form" onSubmit={handleSubmit} sx={{ width: '100%' }}>
                <Stack spacing={2.5}>
                  <TextField
                    fullWidth
                    label="Username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={loading}
                    autoComplete="username"
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: 2,
                      },
                    }}
                  />
                  <TextField
                    fullWidth
                    type="password"
                    label="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    autoComplete={tab === 0 ? 'current-password' : 'new-password'}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') handleSubmit(e);
                    }}
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: 2,
                      },
                    }}
                  />

                  {error && (
                    <Fade in>
                      <Typography
                        color="error"
                        variant="body2"
                        sx={{
                          px: 2,
                          py: 1,
                          bgcolor: alpha(theme.palette.error.main, 0.1),
                          borderRadius: 1,
                          border: `1px solid ${alpha(theme.palette.error.main, 0.3)}`,
                        }}
                      >
                        {error}
                      </Typography>
                    </Fade>
                  )}

                  {success && (
                    <Fade in>
                      <Typography
                        color="success.main"
                        variant="body2"
                        sx={{
                          px: 2,
                          py: 1,
                          bgcolor: alpha(theme.palette.success.main, 0.1),
                          borderRadius: 1,
                          border: `1px solid ${alpha(theme.palette.success.main, 0.3)}`,
                        }}
                      >
                        {success}
                      </Typography>
                    </Fade>
                  )}

                  <Button
                    fullWidth
                    variant="contained"
                    size="large"
                    onClick={handleSubmit}
                    disabled={loading}
                    startIcon={tab === 0 ? <LockOutlinedIcon /> : <PersonAddOutlinedIcon />}
                    sx={{
                      py: 1.5,
                      borderRadius: 2,
                      fontWeight: 600,
                      fontSize: '1rem',
                      textTransform: 'none',
                      boxShadow: `0 4px 12px ${alpha(theme.palette.primary.main, 0.3)}`,
                      transition: 'all 0.3s ease',
                      '&:hover': {
                        boxShadow: `0 6px 20px ${alpha(theme.palette.primary.main, 0.4)}`,
                        transform: 'translateY(-2px)',
                      },
                    }}
                  >
                    {loading ? 'Processing...' : tab === 0 ? 'Sign In' : 'Create Account'}
                  </Button>
                </Stack>
              </Box>

              <Divider sx={{ width: '100%' }} />

              {/* Footer Info */}
              <Stack direction="row" spacing={1} alignItems="center">
                <CloudIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                <Typography variant="caption" color="text.secondary">
                  {tab === 0
                    ? 'Signing in will refresh all cluster dashboard tokens automatically'
                    : 'Use the same credentials as your Ceph dashboard accounts'}
                </Typography>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </Fade>
    </Box>
  );
}
