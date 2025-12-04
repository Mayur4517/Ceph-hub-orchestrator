# Enterprise Design System - Quick Reference

## 🎨 Colors

### Background Layers
```javascript
#000000  // Navbar only (pure black)
#0a0a0a  // Canvas
#141414  // Primary background
#1a1a1a  // Secondary background
#1f1f1f  // Cards/elevated surfaces
#262626  // Hover states
```

### Text
```javascript
#d4d4d4  // Primary (80%)
#a3a3a3  // Secondary (60%)
#737373  // Tertiary (40%)
```

### Borders
```javascript
#2a2a2a  // Subtle
#404040  // Medium
#525252  // Strong
```

### Accent (Minimal Use!)
```javascript
#1e40af  // Primary blue
#3b82f6  // Hover
#60a5fa  // Light
```

### Status
```javascript
#059669  // Success (HEALTH_OK)
#d97706  // Warning (HEALTH_WARN)
#dc2626  // Error (HEALTH_ERR)
#0891b2  // Info
```

## 📏 Spacing (8pt Grid)

```javascript
sx={{ p: 0.5 }}  // 4px
sx={{ p: 1 }}    // 8px
sx={{ p: 2 }}    // 16px
sx={{ p: 3 }}    // 24px
sx={{ p: 4 }}    // 32px
sx={{ p: 6 }}    // 48px
sx={{ p: 8 }}    // 64px
```

**Common Patterns:**
- Card padding: `p: 3` (24px)
- Section margin: `mb: 4` (32px)
- Grid gap: `spacing: 3` (24px)
- Button padding: `px: 2, py: 1` (16px/8px)

## 🔤 Typography

```javascript
// Import usage
<Typography variant="h1">       // 32px, weight 700
<Typography variant="h2">       // 28px, weight 600
<Typography variant="h3">       // 24px, weight 600
<Typography variant="h4">       // 20px, weight 600
<Typography variant="body1">    // 14px, weight 400
<Typography variant="body2">    // 13px, weight 400
<Typography variant="caption">  // 12px, weight 400
<Typography variant="overline"> // 11px, weight 600
```

**Font Families:**
- UI Text: `fontFamily: 'primary'` (Inter)
- Code/Tech: `fontFamily: 'mono'` (JetBrains Mono)

## 🃏 Component Quick Start

### MetricCard
```jsx
<MetricCard
  title="Total Capacity"
  value="1.2"
  unit="PB"
  trend="up"              // 'up' | 'down' | 'neutral'
  trendValue="+5.2%"
  icon={StorageIcon}
  status="success"        // 'success' | 'warning' | 'error' | 'default'
  subtitle="Across all clusters"
/>
```

### StatusBadge
```jsx
<StatusBadge 
  status="healthy"        // 'healthy' | 'warning' | 'error' | 'unknown'
  size="small"            // 'small' | 'medium'
  showIcon={true}
/>
```

### DataTable
```jsx
<DataTable
  columns={[
    { label: 'NAME', field: 'name' },
    { label: 'STATUS', field: 'status', align: 'center' },
    { 
      label: 'CUSTOM', 
      field: 'data',
      render: (value, row) => <StatusBadge status={value} />
    },
  ]}
  rows={data}
  onRowClick={(row) => console.log(row)}
  dense={true}
/>
```

### CapacityBar
```jsx
<CapacityBar
  used={450}
  total={600}
  unit="TB"
  warningThreshold={75}   // Default 75%
  dangerThreshold={90}    // Default 90%
  height={8}              // Default 8px
/>
```

### InfoPanel
```jsx
<InfoPanel
  data={[
    { label: 'Cluster Name', value: 'prod-cluster-01' },
    { label: 'Ceph Version', value: 'Pacific 16.2.7' },
    { label: 'Total Hosts', value: '12' },
  ]}
/>
```

### SectionHeader
```jsx
<SectionHeader
  title="Storage Pools"
  subtitle="Monitor and manage storage pools"
  action={
    <Button variant="contained" startIcon={<AddIcon />}>
      Create Pool
    </Button>
  }
/>
```

### EmptyState
```jsx
<EmptyState
  icon={InboxIcon}
  title="No clusters found"
  description="Get started by creating your first Ceph cluster"
  action={
    <Button variant="contained" onClick={handleCreate}>
      Create Cluster
    </Button>
  }
/>
```

### ClusterHealthCard
```jsx
<ClusterHealthCard
  name="Production Cluster 01"
  status="healthy"        // 'healthy' | 'warning' | 'error'
  capacity={{ used: 450, total: 600, unit: 'TB' }}
  metrics={[
    { label: 'HOSTS', value: '12' },
    { label: 'OSDS', value: '48' },
    { label: 'POOLS', value: '8' },
    { label: 'PGS', value: '2048' },
  ]}
  onClick={() => navigate('/cluster/prod-01')}
/>
```

## 📐 Layout Patterns

### Page Layout
```jsx
<Box sx={{ bgcolor: 'background.default', minHeight: '100vh', pb: 6 }}>
  <Container maxWidth="xl" sx={{ pt: 3 }}>
    <SectionHeader title="Page Title" subtitle="Description" />
    {/* Content */}
  </Container>
</Box>
```

### Metric Grid (4 columns)
```jsx
<Grid container spacing={3}>
  <Grid item xs={12} sm={6} md={3}>
    <MetricCard {...metric1} />
  </Grid>
  <Grid item xs={12} sm={6} md={3}>
    <MetricCard {...metric2} />
  </Grid>
  {/* ... */}
</Grid>
```

### Card with Header
```jsx
<Card>
  <CardHeader
    title="Storage Pools"
    subheader="Monitor and manage"
    action={
      <IconButton>
        <MoreVertIcon />
      </IconButton>
    }
  />
  <Divider />
  <CardContent>
    {/* Content */}
  </CardContent>
</Card>
```

## 🎯 Common Patterns

### Hover Effects
```jsx
sx={{
  transition: 'all 0.2s ease',
  '&:hover': {
    bgcolor: 'action.hover',
    cursor: 'pointer',
  }
}}
```

### Status Color Mapping
```javascript
const getStatusColor = (status) => {
  switch (status) {
    case 'healthy':
    case 'HEALTH_OK':
      return 'success.main';
    case 'warning':
    case 'HEALTH_WARN':
      return 'warning.main';
    case 'error':
    case 'HEALTH_ERR':
      return 'error.main';
    default:
      return 'text.secondary';
  }
};
```

### Responsive Breakpoints
```jsx
// xs: 0px
// sm: 600px
// md: 900px
// lg: 1200px
// xl: 1536px

<Box sx={{
  display: { xs: 'block', md: 'flex' },
  gap: { xs: 2, md: 3 },
  p: { xs: 2, md: 3 }
}}>
```

## 🚀 Import Statements

```javascript
// Theme
import { darkTheme, lightTheme } from './themes/enterpriseTheme';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

// Enterprise Components
import {
  MetricCard,
  StatusBadge,
  DataTable,
  CapacityBar,
  InfoPanel,
  SectionHeader,
  EmptyState,
  ClusterHealthCard,
} from './components/enterprise/EnterpriseComponents';

// MUI Components
import {
  Box,
  Container,
  Grid,
  Card,
  CardContent,
  CardHeader,
  Button,
  IconButton,
  Typography,
  Divider,
} from '@mui/material';

// MUI Icons
import {
  Storage,
  Speed,
  Memory,
  Cloud,
  Add,
  Refresh,
  MoreVert,
  TrendingUp,
  Circle,
} from '@mui/icons-material';
```

## ⚡ Performance Tips

1. **Memoize Large Lists**
   ```javascript
   const MemoizedMetricCard = React.memo(MetricCard);
   ```

2. **Virtualize Long Tables**
   ```javascript
   import { FixedSizeList } from 'react-window';
   ```

3. **Lazy Load Heavy Components**
   ```javascript
   const Dashboard = lazy(() => import('./pages/Dashboard'));
   ```

4. **Use Production Build**
   ```bash
   npm run build
   ```

## 🐛 Common Issues

**Theme Not Applied**
```javascript
// ✅ Correct
<ThemeProvider theme={darkTheme}>
  <CssBaseline />
  <App />
</ThemeProvider>

// ❌ Wrong - missing CssBaseline
<ThemeProvider theme={darkTheme}>
  <App />
</ThemeProvider>
```

**Spacing Not Working**
```javascript
// ✅ Correct (MUI spacing units)
sx={{ p: 3 }}  // 24px

// ❌ Wrong (not using theme)
sx={{ padding: '24px' }}
```

**Colors Not Consistent**
```javascript
// ✅ Correct (theme colors)
sx={{ bgcolor: 'background.paper', color: 'text.primary' }}

// ❌ Wrong (hardcoded)
sx={{ backgroundColor: '#1f1f1f', color: '#d4d4d4' }}
```

## 📱 Accessibility

- **Color Contrast**: All text meets WCAG AA (4.5:1)
- **Keyboard Navigation**: All interactive elements focusable
- **Screen Readers**: Proper ARIA labels on icons
- **Focus Indicators**: Visible focus states on all controls

```jsx
// Button with screen reader text
<IconButton aria-label="Delete cluster">
  <DeleteIcon />
</IconButton>

// Status badge with accessible text
<StatusBadge 
  status="healthy"
  aria-label="Cluster health: healthy"
/>
```

## 🎯 Quick Checklist

Before committing:
- [ ] Using theme colors (not hardcoded)
- [ ] Following 8pt grid spacing
- [ ] Typography variants applied
- [ ] Shadows from theme (not custom)
- [ ] Transitions are 200ms
- [ ] Responsive breakpoints considered
- [ ] Accessibility attributes included
- [ ] Hover states defined
- [ ] No console errors
- [ ] Component memoized if rerendering

---

**Reference**: See `ENTERPRISE_DESIGN_SYSTEM.md` for detailed specifications  
**Example**: See `pages/EnterpriseDashboardExample.jsx` for working implementation
