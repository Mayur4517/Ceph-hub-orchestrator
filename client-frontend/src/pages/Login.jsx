import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
    Box,
    Typography,
    Button,
    Paper,
    TextField,
    Alert,
    CircularProgress,
    InputAdornment,
    IconButton
} from '@mui/material';
import {
    Visibility,
    VisibilityOff
} from '@mui/icons-material';

const Login = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Login failed');
            }

            console.log('Login successful, saving token');
            localStorage.setItem('ceph_hub_token', data.token);

            // Redirect based on role
            if (data.user && data.user.role === 'admin') {
                console.log('Admin login, redirecting to /admin');
                navigate('/client/admin');
            } else {
                console.log('Client login, redirecting to /client');
                navigate('/client');
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Box sx={{
            minHeight: '100vh',
            background: 'linear-gradient(135deg, #0a0e27 0%, #1a1625 50%, #2d1b2e 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            p: 2
        }}>
            <Paper
                elevation={24}
                sx={{
                    maxWidth: 500,
                    width: '100%',
                    borderRadius: 4,
                    overflow: 'hidden',
                    background: 'linear-gradient(180deg, #1a1a2e 0%, #16213e 100%)',
                    border: '1px solid rgba(255, 255, 255, 0.05)',
                    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)'
                }}
            >
                {/* Header with Logo */}
                <Box sx={{
                    background: 'linear-gradient(135deg, #2d2d44 0%, #1a1a2e 100%)',
                    p: 5,
                    textAlign: 'center',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.05)'
                }}>
                    <Box
                        component="img"
                        src="/zoho-logo.png"
                        alt="Zoho"
                        sx={{
                            height: 45,
                            mb: 3
                        }}
                    />
                    <Typography
                        variant="h4"
                        fontWeight={700}
                        sx={{
                            background: 'linear-gradient(135deg, #d4af37 0%, #e6c86e 100%)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            letterSpacing: 1,
                            mb: 1
                        }}
                    >
                        ZOHO Ceph Storage
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.6)' }}>
                        Enterprise Storage Management Platform
                    </Typography>
                </Box>

                {/* Form */}
                <Box component="form" onSubmit={handleSubmit} sx={{ p: 4.5 }}>
                    <Typography
                        variant="h6"
                        color="white"
                        gutterBottom
                        sx={{
                            mb: 3,
                            fontWeight: 500,
                            color: 'rgba(255, 255, 255, 0.9)'
                        }}
                    >
                        Sign In to Your Account
                    </Typography>

                    {error && (
                        <Alert
                            severity="error"
                            sx={{
                                mb: 3,
                                bgcolor: 'rgba(211, 47, 47, 0.1)',
                                borderLeft: '4px solid #d32f2f',
                                '& .MuiAlert-icon': {
                                    color: '#ff6b6b'
                                }
                            }}
                        >
                            {error}
                        </Alert>
                    )}

                    <TextField
                        label="Username"
                        variant="outlined"
                        fullWidth
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        disabled={isLoading}
                        sx={{
                            mb: 2.5,
                            '& .MuiInputLabel-root': {
                                color: 'rgba(255, 255, 255, 0.5)'
                            },
                            '& .MuiInputLabel-root.Mui-focused': {
                                color: '#d4af37'
                            },
                            '& .MuiOutlinedInput-root': {
                                color: 'white',
                                bgcolor: 'rgba(255, 255, 255, 0.03)',
                                '& fieldset': {
                                    borderColor: 'rgba(255, 255, 255, 0.1)'
                                },
                                '&:hover fieldset': {
                                    borderColor: 'rgba(212, 175, 55, 0.5)'
                                },
                                '&.Mui-focused fieldset': {
                                    borderColor: '#d4af37',
                                    borderWidth: 2
                                }
                            }
                        }}
                        autoFocus
                        required
                    />

                    <TextField
                        label="Password"
                        variant="outlined"
                        fullWidth
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={isLoading}
                        sx={{
                            mb: 3.5,
                            '& .MuiInputLabel-root': {
                                color: 'rgba(255, 255, 255, 0.5)'
                            },
                            '& .MuiInputLabel-root.Mui-focused': {
                                color: '#d4af37'
                            },
                            '& .MuiOutlinedInput-root': {
                                color: 'white',
                                bgcolor: 'rgba(255, 255, 255, 0.03)',
                                '& fieldset': {
                                    borderColor: 'rgba(255, 255, 255, 0.1)'
                                },
                                '&:hover fieldset': {
                                    borderColor: 'rgba(212, 175, 55, 0.5)'
                                },
                                '&.Mui-focused fieldset': {
                                    borderColor: '#d4af37',
                                    borderWidth: 2
                                }
                            }
                        }}
                        InputProps={{
                            endAdornment: (
                                <InputAdornment position="end">
                                    <IconButton
                                        onClick={() => setShowPassword(!showPassword)}
                                        edge="end"
                                        sx={{ color: 'rgba(255, 255, 255, 0.5)' }}
                                    >
                                        {showPassword ? <VisibilityOff /> : <Visibility />}
                                    </IconButton>
                                </InputAdornment>
                            )
                        }}
                        required
                    />

                    <Button
                        type="submit"
                        variant="contained"
                        fullWidth
                        size="large"
                        disabled={isLoading}
                        sx={{
                            py: 1.5,
                            fontSize: '1.05rem',
                            fontWeight: 600,
                            background: 'linear-gradient(135deg, #d4af37 0%, #e6c86e 50%, #d4af37 100%)',
                            color: '#1a1a2e',
                            textTransform: 'none',
                            letterSpacing: 0.5,
                            '&:hover': {
                                background: 'linear-gradient(135deg, #c19b2d 0%, #d4af37 50%, #c19b2d 100%)',
                                boxShadow: '0 6px 20px rgba(212, 175, 55, 0.4)'
                            },
                            '&:disabled': {
                                background: 'rgba(212, 175, 55, 0.3)',
                                color: 'rgba(255, 255, 255, 0.3)'
                            },
                            boxShadow: '0 4px 14px rgba(212, 175, 55, 0.3)',
                            transition: 'all 0.3s'
                        }}
                    >
                        {isLoading ? <CircularProgress size={24} sx={{ color: '#1a1a2e' }} /> : 'Sign In'}
                    </Button>

                    {/* Sign Up Link */}
                    <Typography
                        align="center"
                        sx={{ mt: 3, color: 'rgba(255, 255, 255, 0.6)' }}
                    >
                        Don't have an account?{' '}
                        <Link
                            to="/client/signup"
                            style={{
                                color: '#d4af37',
                                textDecoration: 'none',
                                fontWeight: 600
                            }}
                        >
                            Sign Up
                        </Link>
                    </Typography>

                    <Typography
                        variant="caption"
                        align="center"
                        sx={{
                            display: 'block',
                            mt: 3,
                            color: 'rgba(255, 255, 255, 0.3)',
                            fontSize: '0.75rem'
                        }}
                    >
                        © 2024 Zoho Ceph Storage. All rights reserved.
                    </Typography>
                </Box>
            </Paper>
        </Box>
    );
};

export default Login;
