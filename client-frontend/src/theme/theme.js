import { createTheme } from '@mui/material/styles';

const getTheme = (mode) => createTheme({
    palette: {
        mode,
        primary: {
            main: '#2563EB', // blue-600
            light: '#60A5FA',
            dark: '#1D4ED8',
            contrastText: '#ffffff',
        },
        secondary: {
            main: '#111827', // gray-900
        },
        background: {
            default: mode === 'dark' ? '#111827' : '#F9FAFB',
            paper: mode === 'dark' ? '#1F2937' : '#FFFFFF',
        },
        text: {
            primary: mode === 'dark' ? '#F9FAFB' : '#111827',
            secondary: mode === 'dark' ? '#9CA3AF' : '#4B5563',
        },
        divider: mode === 'dark' ? '#374151' : '#E5E7EB',
        success: {
            main: '#059669', // green-600
            light: mode === 'dark' ? 'rgba(5, 150, 105, 0.1)' : '#ECFDF5',
        },
        warning: {
            main: '#D97706', // amber-600
            light: mode === 'dark' ? 'rgba(217, 119, 6, 0.1)' : '#FFFBEB',
        },
        error: {
            main: '#DC2626', // red-600
        },
        info: {
            main: '#2563EB',
        },
    },
    typography: {
        fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
        h1: { fontWeight: 700 },
        h2: { fontWeight: 600 },
        h3: { fontWeight: 600 },
        h4: { fontWeight: 600 },
        h5: { fontWeight: 600 },
        h6: { fontWeight: 600 },
        button: { textTransform: 'none', fontWeight: 500 },
    },
    shape: {
        borderRadius: 8,
    },
    components: {
        MuiButton: {
            styleOverrides: {
                root: {
                    boxShadow: 'none',
                    '&:hover': {
                        boxShadow: 'none',
                    },
                },
            },
        },
        MuiCard: {
            styleOverrides: {
                root: {
                    boxShadow: mode === 'dark' ? 'none' : '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
                    border: `1px solid ${mode === 'dark' ? '#374151' : '#E5E7EB'}`,
                    backgroundColor: mode === 'dark' ? '#1F2937' : '#FFFFFF',
                },
            },
        },
        MuiPaper: {
            styleOverrides: {
                root: {
                    backgroundImage: 'none',
                },
            },
        },
        MuiTableCell: {
            styleOverrides: {
                head: {
                    fontWeight: 600,
                    backgroundColor: mode === 'dark' ? '#111827' : '#F9FAFB',
                    color: mode === 'dark' ? '#D1D5DB' : '#6B7280',
                    fontSize: '0.75rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    borderBottom: `1px solid ${mode === 'dark' ? '#374151' : '#E5E7EB'}`,
                },
                body: {
                    fontSize: '0.875rem',
                    borderBottom: `1px solid ${mode === 'dark' ? '#374151' : '#E5E7EB'}`,
                    color: mode === 'dark' ? '#F3F4F6' : '#111827',
                },
            },
        },
        MuiTableRow: {
            styleOverrides: {
                root: {
                    '&:hover': {
                        backgroundColor: mode === 'dark' ? 'rgba(255, 255, 255, 0.05) !important' : 'rgba(0, 0, 0, 0.04) !important',
                    },
                },
            },
        },
    },
});

export default getTheme;
