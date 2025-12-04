import React from 'react';
import { Box, Typography, Button, Paper } from '@mui/material';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError(error) {
        // Update state so the next render will show the fallback UI.
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        // You can also log the error to an error reporting service
        console.error("Uncaught error:", error, errorInfo);
        this.setState({ errorInfo });
    }

    handleReload = () => {
        window.location.reload();
    };

    render() {
        if (this.state.hasError) {
            return (
                <Box
                    sx={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        height: '100vh',
                        bgcolor: '#121212',
                        p: 3
                    }}
                >
                    <Paper
                        elevation={3}
                        sx={{
                            p: 4,
                            maxWidth: 600,
                            width: '100%',
                            bgcolor: '#1e1e1e',
                            color: '#fff',
                            textAlign: 'center',
                            border: '1px solid #333'
                        }}
                    >
                        <Typography variant="h4" color="error" gutterBottom>
                            Something went wrong
                        </Typography>
                        <Typography variant="body1" sx={{ mb: 3, color: '#aaa' }}>
                            An unexpected error occurred in the application.
                        </Typography>

                        {this.state.error && (
                            <Box
                                sx={{
                                    mt: 2,
                                    mb: 3,
                                    p: 2,
                                    bgcolor: '#000',
                                    borderRadius: 1,
                                    textAlign: 'left',
                                    overflow: 'auto',
                                    maxHeight: 200,
                                    fontFamily: 'monospace',
                                    fontSize: '0.875rem',
                                    border: '1px solid #333'
                                }}
                            >
                                <Typography color="error" sx={{ fontWeight: 'bold' }}>
                                    {this.state.error.toString()}
                                </Typography>
                                {this.state.errorInfo && (
                                    <Typography color="textSecondary" sx={{ mt: 1, whiteSpace: 'pre-wrap' }}>
                                        {this.state.errorInfo.componentStack}
                                    </Typography>
                                )}
                            </Box>
                        )}

                        <Button
                            variant="contained"
                            color="primary"
                            onClick={this.handleReload}
                            sx={{ mt: 2 }}
                        >
                            Reload Application
                        </Button>
                    </Paper>
                </Box>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
