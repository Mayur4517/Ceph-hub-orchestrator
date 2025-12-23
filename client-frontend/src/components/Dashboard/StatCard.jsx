import React from 'react';
import { Box, Card, Typography, LinearProgress } from '@mui/material';

const StatCard = ({ title, value, subtitle, trend, icon: Icon, color = 'primary', showProgress = false, progressValue = 0 }) => {
    return (
        <Card
            sx={{
                p: 3,
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                transition: 'all 0.3s ease',
                '&:hover': {
                    transform: 'translateY(-4px)',
                    boxShadow: 6
                }
            }}
        >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                <Typography variant="body2" color="text.secondary" fontWeight={500} sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    {title}
                </Typography>
                {Icon && (
                    <Box sx={{
                        p: 1,
                        borderRadius: 1.5,
                        bgcolor: `${color}.lighter` || 'action.hover',
                        color: `${color}.main` || 'text.secondary'
                    }}>
                        <Icon sx={{ fontSize: 20 }} />
                    </Box>
                )}
            </Box>

            <Typography
                variant="h4"
                fontWeight={700}
                color="text.primary"
                sx={{ mb: subtitle || showProgress ? 1.5 : 2 }}
            >
                {value}
            </Typography>

            {subtitle && (
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                        mb: 1.5,
                        lineHeight: 1.6,
                        fontWeight: 500
                    }}
                >
                    {subtitle}
                </Typography>
            )}

            {showProgress && (
                <Box sx={{ mb: 1.5 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="caption" color="text.secondary">
                            Usage
                        </Typography>
                        <Typography variant="caption" fontWeight={600} color={progressValue > 80 ? 'error.main' : progressValue > 60 ? 'warning.main' : 'success.main'}>
                            {progressValue}%
                        </Typography>
                    </Box>
                    <LinearProgress
                        variant="determinate"
                        value={progressValue}
                        sx={{
                            height: 6,
                            borderRadius: 3,
                            bgcolor: 'action.hover',
                            '& .MuiLinearProgress-bar': {
                                bgcolor: progressValue > 80 ? 'error.main' : progressValue > 60 ? 'warning.main' : 'success.main',
                                borderRadius: 3
                            }
                        }}
                    />
                </Box>
            )}

            {trend !== undefined && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 'auto' }}>
                    <Typography
                        variant="caption"
                        sx={{
                            fontWeight: 700,
                            color: trend >= 0 ? 'success.main' : 'error.main',
                            bgcolor: trend >= 0 ? 'success.lighter' : 'error.lighter',
                            px: 1,
                            py: 0.25,
                            borderRadius: 1
                        }}
                    >
                        {trend >= 0 ? '+' : ''}{trend}%
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                        vs last 30 days
                    </Typography>
                </Box>
            )}
        </Card>
    );
};

export default StatCard;
