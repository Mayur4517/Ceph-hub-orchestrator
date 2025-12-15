import { createTheme } from '@mui/material/styles';

/**
 * Enterprise-Grade Ceph Management Dashboard Theme
 * 
 * Design Philosophy:
 * - Premium, minimalistic, high-end aesthetic
 * - Extreme visual consistency
 * - Enterprise trust and performance
 * - Matches: Google Cloud Console, AWS Console, Datadog quality
 */

// ============================================================================
// COLOR SYSTEM - Neutral First, Minimal Accent
// ============================================================================

const colors = {
  // Pure Black - Only for Navbar
  black: {
    pure: '#000000',           // Navbar only
    carbon: '#0a0a0a',         // Canvas background
    onyx: '#141414',           // Primary background
    graphite: '#1a1a1a',       // Secondary background
    slate: '#1f1f1f',          // Card background
    charcoal: '#262626',       // Hover states
  },

  // Neutrals - Primary Palette
  grey: {
    50: '#fafafa',
    100: '#f5f5f5',
    200: '#e5e5e5',
    300: '#d4d4d4',
    400: '#a3a3a3',
    500: '#737373',
    600: '#525252',
    700: '#404040',
    800: '#262626',
    900: '#171717',
  },

  // Teal - Primary Brand Color
  teal: {
    primary: '#25828e',        // Primary actions
    hover: '#2e99a6',          // Hover state
    light: '#3ab0be',          // Highlights
    dark: '#1d6a75',           // Pressed state
  },

  // Status Colors - Keep green for success, red for errors
  status: {
    success: '#089949',        // Green for success
    warning: '#d97706',        // Amber (kept for warnings)
    error: '#dc2626',          // Red (kept for errors)
    info: '#25828e',           // Primary teal
  },

  // Semantic Colors
  text: {
    primary: '#d4d4d4',        // Main content
    secondary: '#a3a3a3',      // Supporting text
    tertiary: '#737373',       // Disabled/placeholder
    inverse: '#171717',        // On light backgrounds
  },

  // Borders & Dividers
  border: {
    subtle: '#2a2a2a',
    medium: '#404040',
    strong: '#525252',
  },

  // Ceph-Specific Health Colors
  ceph: {
    healthy: '#089949',
    warning: '#d97706',
    error: '#dc2626',
    unknown: '#6b7280',
  },
};

// ============================================================================
// TYPOGRAPHY SYSTEM - Professional Scale
// ============================================================================

const typography = {
  // Font Stack
  fontFamily: {
    primary: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
    mono: "'JetBrains Mono', 'Courier New', monospace",
  },

  // Type Scale (Major Third - 1.250)
  scale: {
    xs: '0.688rem',      // 11px
    sm: '0.813rem',      // 13px
    base: '0.875rem',    // 14px - Body
    md: '1rem',          // 16px
    lg: '1.125rem',      // 18px - H6
    xl: '1.25rem',       // 20px - H5
    '2xl': '1.5rem',     // 24px - H4
    '3xl': '1.75rem',    // 28px - H3
    '4xl': '2rem',       // 32px - H2
    '5xl': '2.5rem',     // 40px - H1
  },

  // Font Weights
  weight: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },

  // Line Heights
  lineHeight: {
    tight: 1.25,
    normal: 1.5,
    relaxed: 1.75,
  },
};

// ============================================================================
// SPACING SYSTEM - 8pt Grid
// ============================================================================

const spacing = {
  unit: 8,
  scale: {
    xs: 4,      // 0.5 unit
    sm: 8,      // 1 unit
    md: 16,     // 2 units
    lg: 24,     // 3 units
    xl: 32,     // 4 units
    '2xl': 48,  // 6 units
    '3xl': 64,  // 8 units
  },
};

// ============================================================================
// SHADOW SYSTEM - Subtle Elevations
// ============================================================================

const shadows = {
  none: 'none',
  sm: '0 1px 2px 0 rgba(0, 0, 0, 0.4)',
  md: '0 2px 4px 0 rgba(0, 0, 0, 0.4)',
  lg: '0 4px 8px 0 rgba(0, 0, 0, 0.4)',
  xl: '0 8px 16px 0 rgba(0, 0, 0, 0.5)',
};

// ============================================================================
// DARK THEME (Primary)
// ============================================================================

export const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: colors.teal.primary,
      light: colors.teal.light,
      dark: colors.teal.dark,
      contrastText: '#ffffff',
    },
    secondary: {
      main: colors.grey[400],
      light: colors.grey[300],
      dark: colors.grey[600],
      contrastText: '#ffffff',
    },
    error: {
      main: colors.status.error,
      light: '#ef4444',
      dark: '#b91c1c',
    },
    warning: {
      main: colors.status.warning,
      light: '#f59e0b',
      dark: '#b45309',
    },
    info: {
      main: colors.teal.primary,
      light: colors.teal.light,
      dark: colors.teal.dark,
    },
    success: {
      main: colors.status.success,
      light: '#10b981',
      dark: '#047857',
    },
    background: {
      default: colors.black.carbon,      // Canvas
      paper: colors.black.slate,         // Cards
      elevated: colors.black.graphite,   // Dialogs
    },
    text: {
      primary: colors.text.primary,
      secondary: colors.text.secondary,
      disabled: colors.text.tertiary,
    },
    divider: colors.border.subtle,
    action: {
      active: colors.grey[300],
      hover: 'rgba(255, 255, 255, 0.08)',
      selected: 'rgba(255, 255, 255, 0.16)',
      disabled: colors.grey[600],
      disabledBackground: colors.grey[800],
    },
  },

  typography: {
    fontFamily: typography.fontFamily.primary,
    fontSize: 14,
    h1: {
      fontSize: typography.scale['4xl'],
      fontWeight: typography.weight.semibold,
      lineHeight: typography.lineHeight.tight,
      letterSpacing: '-0.02em',
    },
    h2: {
      fontSize: typography.scale['3xl'],
      fontWeight: typography.weight.semibold,
      lineHeight: typography.lineHeight.tight,
      letterSpacing: '-0.01em',
    },
    h3: {
      fontSize: typography.scale['2xl'],
      fontWeight: typography.weight.semibold,
      lineHeight: typography.lineHeight.normal,
    },
    h4: {
      fontSize: typography.scale.xl,
      fontWeight: typography.weight.semibold,
      lineHeight: typography.lineHeight.normal,
    },
    h5: {
      fontSize: typography.scale.lg,
      fontWeight: typography.weight.semibold,
      lineHeight: typography.lineHeight.normal,
    },
    h6: {
      fontSize: typography.scale.md,
      fontWeight: typography.weight.semibold,
      lineHeight: typography.lineHeight.normal,
    },
    body1: {
      fontSize: typography.scale.base,
      fontWeight: typography.weight.regular,
      lineHeight: typography.lineHeight.normal,
    },
    body2: {
      fontSize: typography.scale.sm,
      fontWeight: typography.weight.regular,
      lineHeight: typography.lineHeight.normal,
    },
    button: {
      fontSize: typography.scale.base,
      fontWeight: typography.weight.semibold,
      textTransform: 'none',
      letterSpacing: '0.01em',
    },
    caption: {
      fontSize: typography.scale.sm,
      fontWeight: typography.weight.regular,
      lineHeight: typography.lineHeight.normal,
    },
    overline: {
      fontSize: typography.scale.xs,
      fontWeight: typography.weight.semibold,
      textTransform: 'uppercase',
      letterSpacing: '0.08em',
      lineHeight: typography.lineHeight.normal,
    },
  },

  spacing: spacing.unit,

  shape: {
    borderRadius: 8,
  },

  shadows: [
    'none',
    shadows.sm,
    shadows.md,
    shadows.md,
    shadows.lg,
    shadows.lg,
    shadows.lg,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
    shadows.xl,
  ],

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          scrollbarWidth: 'thin',
          scrollbarColor: `${colors.grey[700]} ${colors.black.onyx}`,
          '&::-webkit-scrollbar': {
            width: '8px',
            height: '8px',
          },
          '&::-webkit-scrollbar-track': {
            background: colors.black.onyx,
          },
          '&::-webkit-scrollbar-thumb': {
            background: colors.grey[700],
            borderRadius: '4px',
            '&:hover': {
              background: colors.grey[600],
            },
          },
        },
      },
    },

    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
        elevation1: {
          boxShadow: shadows.sm,
        },
        elevation2: {
          boxShadow: shadows.md,
        },
      },
    },

    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          border: `1px solid ${colors.border.subtle}`,
          backgroundImage: 'none',
        },
      },
    },

    MuiCardContent: {
      styleOverrides: {
        root: {
          padding: spacing.scale.lg,
          '&:last-child': {
            paddingBottom: spacing.scale.lg,
          },
        },
      },
    },

    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          textTransform: 'none',
          fontWeight: typography.weight.semibold,
          boxShadow: 'none',
          '&:hover': {
            boxShadow: shadows.sm,
          },
        },
        contained: {
          '&:hover': {
            boxShadow: shadows.md,
          },
        },
        outlined: {
          borderWidth: '1.5px',
          '&:hover': {
            borderWidth: '1.5px',
          },
        },
      },
    },

    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 8,
            backgroundColor: colors.black.onyx,
            '& fieldset': {
              borderColor: colors.border.subtle,
            },
            '&:hover fieldset': {
              borderColor: colors.border.medium,
            },
            '&.Mui-focused fieldset': {
              borderColor: colors.teal.primary,
              borderWidth: '1.5px',
            },
          },
        },
      },
    },

    MuiTable: {
      styleOverrides: {
        root: {
          borderCollapse: 'separate',
          borderSpacing: 0,
        },
      },
    },

    MuiTableHead: {
      styleOverrides: {
        root: {
          '& .MuiTableCell-root': {
            backgroundColor: colors.black.onyx,
            borderBottom: `1px solid ${colors.border.subtle}`,
            fontWeight: typography.weight.semibold,
            textTransform: 'uppercase',
            fontSize: typography.scale.xs,
            letterSpacing: '0.08em',
            color: colors.text.secondary,
            padding: `${spacing.scale.sm}px ${spacing.scale.md}px`,
          },
        },
      },
    },

    MuiTableBody: {
      styleOverrides: {
        root: {
          '& .MuiTableRow-root': {
            '&:hover': {
              backgroundColor: colors.black.charcoal,
            },
            '&:last-child .MuiTableCell-root': {
              borderBottom: 'none',
            },
          },
          '& .MuiTableCell-root': {
            borderBottom: `1px solid ${colors.border.subtle}`,
            padding: `${spacing.scale.md}px`,
            fontSize: typography.scale.base,
          },
        },
      },
    },

    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          fontWeight: typography.weight.medium,
          fontSize: typography.scale.sm,
        },
      },
    },

    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: colors.black.pure,
          backgroundImage: 'none',
          boxShadow: `0 1px 0 ${colors.border.subtle}`,
        },
      },
    },

    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: colors.black.onyx,
          borderRight: `1px solid ${colors.border.subtle}`,
        },
      },
    },

    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 12,
          border: `1px solid ${colors.border.subtle}`,
        },
      },
    },

    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: colors.black.graphite,
          border: `1px solid ${colors.border.subtle}`,
          fontSize: typography.scale.sm,
          padding: `${spacing.scale.sm}px ${spacing.scale.md}px`,
        },
        arrow: {
          color: colors.black.graphite,
          '&::before': {
            border: `1px solid ${colors.border.subtle}`,
          },
        },
      },
    },
  },
});

// ============================================================================
// LIGHT THEME (Secondary)
// ============================================================================

export const lightTheme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: colors.teal.primary,
      light: colors.teal.light,
      dark: colors.teal.dark,
      contrastText: '#ffffff',
    },
    secondary: {
      main: colors.grey[600],
      light: colors.grey[400],
      dark: colors.grey[800],
      contrastText: '#ffffff',
    },
    error: {
      main: colors.status.error,
      light: '#ef4444',
      dark: '#b91c1c',
    },
    warning: {
      main: colors.status.warning,
      light: '#f59e0b',
      dark: '#b45309',
    },
    info: {
      main: colors.teal.primary,
      light: colors.teal.light,
      dark: colors.teal.dark,
    },
    success: {
      main: colors.status.success,
      light: '#10b981',
      dark: '#047857',
    },
    background: {
      default: '#f0f4f8',  // Pearl/off-white for body background
      paper: '#ffffff',     // Pure white for content cards
      elevated: '#f5f5f5',
      navbar: '#ffffff',
    },
    text: {
      primary: '#171717',         // Dark text for light backgrounds
      secondary: '#525252',        // Medium gray
      disabled: '#a3a3a3',         // Light gray
      tertiary: '#737373',
    },
    divider: '#e5e5e5',
    action: {
      active: '#171717',
      hover: 'rgba(0, 0, 0, 0.04)',
      selected: 'rgba(0, 0, 0, 0.08)',
      disabled: '#d4d4d4',
      disabledBackground: '#f5f5f5',
    },
  },

  typography: darkTheme.typography,
  spacing: spacing.unit,
  shape: darkTheme.shape,
  shadows: [
    'none',
    '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
    '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
    ...Array(19).fill('0 25px 50px -12px rgba(0, 0, 0, 0.25)'),
  ],
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: '#fafafa',
          color: '#171717',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: '#ffffff',
          color: '#171717',
          backgroundImage: 'none',
          boxShadow: '0 1px 0 rgba(0, 0, 0, 0.1)',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundColor: '#ffffff',
          color: '#171717',
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundColor: '#ffffff',
          color: '#171717',
          border: '1px solid #e5e5e5',
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          backgroundColor: '#f5f5f5',
          '& .MuiTableCell-root': {
            color: '#171717',
            fontWeight: 600,
          },
        },
      },
    },
    MuiTableBody: {
      styleOverrides: {
        root: {
          '& .MuiTableRow-root': {
            '&:hover': {
              backgroundColor: '#fafafa',
            },
          },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
        },
        contained: {
          boxShadow: 'none',
          '&:hover': {
            boxShadow: '0 2px 4px 0 rgba(0, 0, 0, 0.1)',
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          backgroundColor: '#f5f5f5',
          color: '#171717',
        },
      },
    },
  },
});

// ============================================================================
// DESIGN TOKENS EXPORT
// ============================================================================

export const designTokens = {
  colors,
  typography,
  spacing,
  shadows,
};

export default darkTheme;
