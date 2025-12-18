import React, { Component } from 'react';
import { Box, Typography, Button, Paper } from '@mui/material';
import { ErrorOutline as AlertCircle } from '@mui/icons-material';

class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    render() {
        if (this.state.hasError) {
            return (
                <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 4 }}>
                    <Paper sx={{ maxWidth: 400, width: '100%', p: 3, textAlign: 'center' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, mb: 2, color: 'error.main' }}>
                            <AlertCircle />
                            <Typography variant="h6" fontWeight={600}>Application Error</Typography>
                        </Box>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                            An unexpected error has occurred.
                        </Typography>
                        <Button
                            variant="contained"
                            color="secondary"
                            onClick={() => window.location.reload()}
                            disableElevation
                        >
                            Reload Console
                        </Button>
                    </Paper>
                </Box>
            );
        }
        return this.props.children;
    }
}

export default ErrorBoundary;
