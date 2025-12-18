import React from 'react';
import {
    Box,
    Typography,
    Button,
    Paper,
    Avatar,
    Divider
} from '@mui/material';
import {
    Storage as DatabaseIcon,
    VerifiedUser as ShieldCheckIcon,
    ArrowForward as ArrowRightIcon,
    ChevronRight as ChevronRightIcon,
    AccessTime as ClockIcon
} from '@mui/icons-material';

const Login = ({ users, onLogin, onAdminLogin }) => {
    return (
        <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
            <Paper sx={{ p: 4, maxWidth: 450, width: '100%', borderRadius: 2 }}>
                <Box sx={{ textAlign: 'center', mb: 4 }}>
                    <Box
                        sx={{
                            width: 56,
                            height: 56,
                            bgcolor: '#111827',
                            borderRadius: 2,
                            mx: 'auto',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            mb: 2,
                            boxShadow: 2
                        }}
                    >
                        <DatabaseIcon sx={{ color: 'white', fontSize: 28 }} />
                    </Box>
                    <Typography variant="h5" fontWeight={700} color="text.primary">
                        Zoho Ceph Storage
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        Secure Enterprise Storage Console
                    </Typography>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Typography variant="caption" align="center" sx={{ color: 'text.disabled', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1 }}>
                        Select Role
                    </Typography>

                    <Button
                        onClick={onAdminLogin}
                        sx={{
                            p: 2,
                            bgcolor: '#111827',
                            color: 'white',
                            borderRadius: 1,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            textTransform: 'none',
                            '&:hover': { bgcolor: '#1F2937' }
                        }}
                    >
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <Box sx={{ p: 1, bgcolor: '#1F2937', borderRadius: 1, display: 'flex' }}>
                                <ShieldCheckIcon sx={{ color: '#60A5FA', fontSize: 20 }} />
                            </Box>
                            <Box sx={{ textAlign: 'left' }}>
                                <Typography variant="body2" fontWeight={600}>Super Administrator</Typography>
                                <Typography variant="caption" sx={{ color: 'grey.400' }}>Manage Clusters & Users</Typography>
                            </Box>
                        </Box>
                        <ArrowRightIcon sx={{ color: 'grey.500' }} />
                    </Button>

                    <Divider>
                        <Typography variant="caption" sx={{ color: 'text.disabled', fontWeight: 600, textTransform: 'uppercase' }}>
                            Client Accounts
                        </Typography>
                    </Divider>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        {users.map(u => (
                            <Button
                                key={u.id}
                                onClick={() => onLogin(u)}
                                variant="outlined"
                                sx={{
                                    p: 1.5,
                                    borderColor: 'divider',
                                    color: 'text.primary',
                                    borderRadius: 1,
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    textTransform: 'none',
                                    '&:hover': { borderColor: 'primary.main', bgcolor: 'transparent' }
                                }}
                            >
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                    <Avatar
                                        sx={{
                                            width: 32,
                                            height: 32,
                                            bgcolor: 'grey.100',
                                            color: 'text.secondary',
                                            fontSize: '0.75rem',
                                            fontWeight: 700,
                                            border: '1px solid',
                                            borderColor: 'divider'
                                        }}
                                    >
                                        {u.name.substring(0, 2).toUpperCase()}
                                    </Avatar>
                                    <Box sx={{ textAlign: 'left' }}>
                                        <Typography variant="body2" fontWeight={500}>{u.name}</Typography>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                            {u.clusterId ? (
                                                <Typography variant="caption" color="success.main" fontWeight={500}>Active</Typography>
                                            ) : (
                                                <Typography variant="caption" color="warning.main" fontWeight={500}>Pending</Typography>
                                            )}
                                        </Box>
                                    </Box>
                                </Box>
                                {u.clusterId ? (
                                    <ChevronRightIcon sx={{ color: 'text.disabled' }} />
                                ) : (
                                    <ClockIcon sx={{ color: 'warning.main', fontSize: 16 }} />
                                )}
                            </Button>
                        ))}
                    </Box>
                </Box>

                <Typography variant="caption" align="center" sx={{ display: 'block', mt: 4, color: 'text.disabled' }}>
                    &copy; 2024 Zoho Corporation Pvt. Ltd.
                </Typography>
            </Paper>
        </Box>
    );
};

export default Login;
