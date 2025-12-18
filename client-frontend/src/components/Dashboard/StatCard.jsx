import React from 'react';
import { Box, Card, Typography } from '@mui/material';

const StatCard = ({ title, value, trend, icon: Icon }) => {
    return (
        <Card sx={{ p: 3, display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <Typography variant="body2" color="textSecondary" fontWeight={500}>
                    {title}
                </Typography>
                {Icon && <Icon sx={{ fontSize: 20, color: 'text.secondary' }} />}
            </Box>
            <Typography variant="h5" fontWeight={600} color="textPrimary">
                {value}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                <Typography
                    variant="caption"
                    sx={{
                        fontWeight: 600,
                        color: trend >= 0 ? 'success.main' : 'error.main',
                    }}
                >
                    {trend >= 0 ? '+' : ''}{trend}%
                </Typography>
                <Typography variant="caption" color="textSecondary">
                    vs last 30 days
                </Typography>
            </Box>
        </Card>
    );
};

export default StatCard;
