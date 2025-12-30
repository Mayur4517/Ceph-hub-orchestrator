import React from 'react';
import { Box, Typography, Breadcrumbs, Link } from '@mui/material';
import { NavigateNext as NavigateNextIcon } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';

export default function Breadcrumb({ items }) {
    const navigate = useNavigate();

    return (
        <Box sx={{ mb: 2 }}>
            <Breadcrumbs
                separator={<NavigateNextIcon fontSize="small" />}
                aria-label="breadcrumb"
            >
                {items.map((item, index) => {
                    const isLast = index === items.length - 1;

                    return isLast ? (
                        <Typography key={index} color="text.primary" fontWeight={500}>
                            {item.label}
                        </Typography>
                    ) : (
                        <Link
                            key={index}
                            component="button"
                            variant="body2"
                            onClick={() => item.to && navigate(item.to)}
                            sx={{
                                cursor: item.to ? 'pointer' : 'default',
                                textDecoration: 'none',
                                color: 'text.secondary',
                                '&:hover': item.to ? {
                                    textDecoration: 'underline',
                                    color: 'primary.main'
                                } : {}
                            }}
                        >
                            {item.label}
                        </Link>
                    );
                })}
            </Breadcrumbs>
        </Box>
    );
}
