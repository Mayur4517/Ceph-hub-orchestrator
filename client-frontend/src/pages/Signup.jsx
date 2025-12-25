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
    IconButton,
    MenuItem,
    LinearProgress
} from '@mui/material';
import {
    Visibility,
    VisibilityOff,
    PersonAdd,
    CheckCircle,
    Cancel
} from '@mui/icons-material';

const Signup = () => {
    const [formData, setFormData] = useState({
        username: '',
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
        role: 'client'
    });
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const navigate = useNavigate();

    // Password strength calculation
    const calculatePasswordStrength = (password) => {
        let strength = 0;
        if (password.length >= 8) strength += 25;
        if (password.length >= 12) strength += 15;
        if (/[a-z]/.test(password)) strength += 15;
        if (/[A-Z]/.test(password)) strength += 15;
        if (/[0-9]/.test(password)) strength += 15;
        if (/[^a-zA-Z0-9]/.test(password)) strength += 15;
        return strength;
    };

    const passwordStrength = calculatePasswordStrength(formData.password);
    const getStrengthColor = () => {
        if (passwordStrength < 40) return '#ff6b6b';
        if (passwordStrength < 70) return '#ffd93d';
        return '#51cf66';
    };

    const getStrengthLabel = () => {
        if (passwordStrength < 40) return 'Weak';
        if (passwordStrength < 70) return 'Medium';
        return 'Strong';
    };

    const handleChange = (field) => (e) => {
        setFormData({ ...formData, [field]: e.target.value });
        setError('');
    };

    const validateForm = () => {
        if (!formData.username || !formData.name || !formData.email || !formData.password || !formData.confirmPassword) {
            setError('All fields are required');
            return false;
        }

        if (formData.username.length < 3) {
            setError('Username must be at least 3 characters');
            return false;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(formData.email)) {
            setError('Please enter a valid email address');
            return false;
        }

        if (formData.password.length < 8) {
            setError('Password must be at least 8 characters');
            return false;
        }

        if (formData.password !== formData.confirmPassword) {
            setError('Passwords do not match');
            return false;
        }

        if (passwordStrength < 40) {
            setError('Password is too weak. Please use a stronger password');
            return false;
        }

        return true;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!validateForm()) return;

        setIsLoading(true);

        try {
            const response = await fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: formData.username,
                    name: formData.name,
                    email: formData.email,
                    password: formData.password,
                    role: formData.role
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Registration failed');
            }

            console.log('Registration successful, saving token');
            localStorage.setItem('ceph_hub_token', data.token);

            setSuccess(true);

            // Redirect after short delay
            setTimeout(() => {
                if (data.user && data.user.role === 'admin') {
                    navigate('/admin');
                } else {
                    navigate('/client');
                }
            }, 1500);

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
                    maxWidth: 550,
                    width: '100%',
                    borderRadius: 4,
                    overflow: 'hidden',
                    background: 'linear-gradient(180deg, #1a1a2e 0%, #16213e 100%)',
                    border: '1px solid rgba(255, 255, 255, 0.05)',
                    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)'
                }}
            >
                {/* Header */}
                <Box sx={{
                    background: 'linear-gradient(135deg, #2d2d44 0%, #1a1a2e 100%)',
                    p: 4,
                    textAlign: 'center',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.05)'
                }}>
                    <PersonAdd sx={{ fontSize: 50, color: '#d4af37', mb: 1 }} />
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
                        Create Account
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.6)' }}>
                        Join Ceph Hub Storage Management
                    </Typography>
                </Box>

                {/* Form */}
                <Box component="form" onSubmit={handleSubmit} sx={{ p: 4 }}>
                    {error && (
                        <Alert
                            severity="error"
                            sx={{
                                mb: 3,
                                bgcolor: 'rgba(211, 47, 47, 0.1)',
                                borderLeft: '4px solid #d32f2f',
                                '& .MuiAlert-icon': { color: '#ff6b6b' }
                            }}
                        >
                            {error}
                        </Alert>
                    )}

                    {success && (
                        <Alert
                            severity="success"
                            sx={{
                                mb: 3,
                                bgcolor: 'rgba(76, 175, 80, 0.1)',
                                borderLeft: '4px solid #4caf50',
                                '& .MuiAlert-icon': { color: '#51cf66' }
                            }}
                        >
                            Account created successfully! Redirecting...
                        </Alert>
                    )}

                    <TextField
                        label="Username"
                        fullWidth
                        value={formData.username}
                        onChange={handleChange('username')}
                        disabled={isLoading || success}
                        sx={textFieldStyle}
                        margin="normal"
                        required
                    />

                    <TextField
                        label="Full Name"
                        fullWidth
                        value={formData.name}
                        onChange={handleChange('name')}
                        disabled={isLoading || success}
                        sx={textFieldStyle}
                        margin="normal"
                        required
                    />

                    <TextField
                        label="Email"
                        type="email"
                        fullWidth
                        value={formData.email}
                        onChange={handleChange('email')}
                        disabled={isLoading || success}
                        sx={textFieldStyle}
                        margin="normal"
                        required
                    />

                    <TextField
                        label="Role"
                        select
                        fullWidth
                        value={formData.role}
                        onChange={handleChange('role')}
                        disabled={isLoading || success}
                        sx={textFieldStyle}
                        margin="normal"
                        helperText="Select your account type"
                    >
                        <MenuItem value="client">Normal User</MenuItem>
                        <MenuItem value="admin">Super User (Admin)</MenuItem>
                    </TextField>

                    <TextField
                        label="Password"
                        type={showPassword ? 'text' : 'password'}
                        fullWidth
                        value={formData.password}
                        onChange={handleChange('password')}
                        disabled={isLoading || success}
                        sx={textFieldStyle}
                        margin="normal"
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

                    {/* Password Strength Indicator */}
                    {formData.password && (
                        <Box sx={{ mt: 1, mb: 2 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                                <Typography variant="caption" sx={{ color: 'rgba(255, 255, 255, 0.6)' }}>
                                    Password Strength:
                                </Typography>
                                <Typography variant="caption" sx={{ color: getStrengthColor(), fontWeight: 600 }}>
                                    {getStrengthLabel()}
                                </Typography>
                            </Box>
                            <LinearProgress
                                variant="determinate"
                                value={passwordStrength}
                                sx={{
                                    height: 6,
                                    borderRadius: 3,
                                    bgcolor: 'rgba(255, 255, 255, 0.1)',
                                    '& .MuiLinearProgress-bar': {
                                        bgcolor: getStrengthColor(),
                                        borderRadius: 3
                                    }
                                }}
                            />
                        </Box>
                    )}

                    <TextField
                        label="Confirm Password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        fullWidth
                        value={formData.confirmPassword}
                        onChange={handleChange('confirmPassword')}
                        disabled={isLoading || success}
                        sx={textFieldStyle}
                        margin="normal"
                        InputProps={{
                            endAdornment: (
                                <InputAdornment position="end">
                                    <IconButton
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        edge="end"
                                        sx={{ color: 'rgba(255, 255, 255, 0.5)' }}
                                    >
                                        {showConfirmPassword ? <VisibilityOff /> : <Visibility />}
                                    </IconButton>
                                    {formData.confirmPassword && (
                                        formData.password === formData.confirmPassword ?
                                            <CheckCircle sx={{ color: '#51cf66', ml: 1 }} /> :
                                            <Cancel sx={{ color: '#ff6b6b', ml: 1 }} />
                                    )}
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
                        disabled={isLoading || success}
                        sx={{
                            mt: 3,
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
                            boxShadow: '0 4px 14px rgba(212, 175, 55, 0.3)'
                        }}
                    >
                        {isLoading ? <CircularProgress size={24} sx={{ color: '#1a1a2e' }} /> : 'Create Account'}
                    </Button>

                    <Typography
                        align="center"
                        sx={{ mt: 3, color: 'rgba(255, 255, 255, 0.6)' }}
                    >
                        Already have an account?{' '}
                        <Link
                            to="/"
                            style={{
                                color: '#d4af37',
                                textDecoration: 'none',
                                fontWeight: 600
                            }}
                        >
                            Sign In
                        </Link>
                    </Typography>
                </Box>
            </Paper>
        </Box>
    );
};

const textFieldStyle = {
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
    },
    '& .MuiFormHelperText-root': {
        color: 'rgba(255, 255, 255, 0.4)'
    }
};

export default Signup;
