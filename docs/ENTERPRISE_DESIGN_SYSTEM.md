# Enterprise Ceph Management Dashboard - Design System

**Version**: 1.0.0  
**Last Updated**: December 2, 2025  
**Design Quality Target**: Google Cloud Console / AWS Console / Datadog Level

---

## 🎯 Design Philosophy

### Core Principles
1. **Premium Minimalism** - Every pixel serves a purpose
2. **Extreme Consistency** - Universal design language across all components
3. **Enterprise Trust** - Professional, reliable, high-performance aesthetic
4. **Dark Mode First** - Optimized for extended monitoring sessions
5. **Performance Perception** - UI feels fast, responsive, and polished

### Visual Identity
- **Aesthetic**: High-end, minimalistic, enterprise-grade
- **Mood**: Trust, performance, precision, control
- **Reference Quality**: Match AWS Console, Google Cloud Console, Datadog

---

## 🎨 Color System

### Philosophy
- **Neutral-First Design**: 95% of the UI uses neutrals
- **Strategic Accent**: Deep blue used sparingly for primary actions only
- **No Gradients**: Flat, matte finishes throughout
- **No Rainbow Colors**: Professional color palette only

### Navbar (Special Case)
```css
background-color: rgb(0, 0, 0); /* Pure matte black */
```
**Critical**: Navbar must be pure black `#000000` - no exceptions.

### Primary Palette - Neutrals

```javascript
{
  // Pure Black - Navbar Only
  pure: '#000000',
  
  // Background Layers (Darkest to Lightest)
  carbon: '#0a0a0a',    // Canvas background
  onyx: '#141414',      // Primary background  
  graphite: '#1a1a1a',  // Secondary background
  slate: '#1f1f1f',     // Card surface
  charcoal: '#262626',  // Hover states
  
  // Text Hierarchy
  textPrimary: '#d4d4d4',    // Main content
  textSecondary: '#a3a3a3',  // Supporting text
  textTertiary: '#737373',   // Disabled/placeholder
  
  // Borders & Dividers
  borderSubtle: '#2a2a2a',
  borderMedium: '#404040',
  borderStrong: '#525252',
}
```

### Accent Color - Deep Blue (Minimal Usage)

```javascript
{
  primary: '#1e40af',   // Primary actions only
  hover: '#3b82f6',     // Hover state
  light: '#60a5fa',     // Highlights (rare)
  dark: '#1e3a8a',      // Pressed state
}
```

**Usage Rules**:
- Primary buttons only
- Active navigation items
- Critical call-to-action elements
- **Do NOT use** for decorative purposes

### Status Colors (Muted Professional)

```javascript
{
  success: '#059669',  // Emerald green
  warning: '#d97706',  // Amber orange
  error: '#dc2626',    // Red
  info: '#0891b2',     // Cyan
}
```

### Ceph-Specific Health States

```javascript
{
  healthy: '#059669',
  warning: '#d97706',
  error: '#dc2626',
  unknown: '#6b7280',
}
```

---

## 📐 Typography System

### Font Stack

**Primary UI Font**:
```css
font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif;
```

**Monospace Font** (for metrics, IPs, UUIDs):
```css
font-family: 'JetBrains Mono', 'Courier New', monospace;
```

### Why Inter?
- Modern, clean, professional
- Excellent readability at all sizes
- Optimized for digital interfaces
- Variable font support (performance)
- Open source, no licensing issues

### Type Scale (Major Third - 1.250 Ratio)

| Level | Size | Usage | Weight |
|-------|------|-------|--------|
| **h1** | 32px / 2rem | Page titles | 600 |
| **h2** | 28px / 1.75rem | Section titles | 600 |
| **h3** | 24px / 1.5rem | Card headers | 600 |
| **h4** | 20px / 1.25rem | Sub-sections | 600 |
| **h5** | 18px / 1.125rem | Component headers | 600 |
| **h6** | 16px / 1rem | Small headers | 600 |
| **body1** | 14px / 0.875rem | Primary body text | 400 |
| **body2** | 13px / 0.813rem | Secondary text | 400 |
| **caption** | 12px / 0.75rem | Captions, help text | 400 |
| **overline** | 11px / 0.688rem | Labels (uppercase) | 600 |

### Font Weights
- **Regular** (400): Body text
- **Medium** (500): Emphasized text
- **Semibold** (600): Headings, buttons, labels
- **Bold** (700): Rarely used

### Line Heights
- **Tight** (1.25): Headings, large text
- **Normal** (1.5): Body text, readable paragraphs
- **Relaxed** (1.75): Dense informational content

### Typography Rules
1. **NO text-transform on buttons** - Use sentence case
2. **Uppercase only for labels** - Overline variant (11px, 600 weight)
3. **Monospace for technical content** - IPs, UUIDs, metrics
4. **Consistent hierarchy** - Use defined scale only

---

## 📏 Spacing System

### 8pt Grid System
All spacing MUST be multiples of 8px.

```javascript
{
  xs: 4px,   // 0.5 unit (half spacing)
  sm: 8px,   // 1 unit (base)
  md: 16px,  // 2 units (standard gap)
  lg: 24px,  // 3 units (section spacing)
  xl: 32px,  // 4 units (large spacing)
  2xl: 48px, // 6 units (page sections)
  3xl: 64px, // 8 units (hero sections)
}
```

### Common Usage Patterns

**Card Padding**: 24px (lg)
```jsx
<CardContent sx={{ p: 3 }}> {/* 3 * 8px = 24px */}
```

**Section Spacing**: 32px (xl)
```jsx
<Box sx={{ mb: 4 }}> {/* 4 * 8px = 32px */}
```

**Grid Gaps**: 24px (lg)
```jsx
<Grid container spacing={3}> {/* 3 * 8px = 24px */}
```

**Page Padding**: 24px (lg)
```jsx
<Container sx={{ p: 3 }}>
```

**Element Gaps**: 16px (md)
```jsx
<Box sx={{ gap: 2 }}> {/* 2 * 8px = 16px */}
```

---

## 🎴 Component Patterns

### Cards

**Standard Card**:
```jsx
<Card sx={{
  borderRadius: 3,              // 12px
  border: '1px solid',
  borderColor: 'divider',
  backgroundImage: 'none',
}}>
  <CardContent sx={{ p: 3 }}>   {/* 24px padding */}
    {/* Content */}
  </CardContent>
</Card>
```

**Specifications**:
- Border radius: 12px
- Border: 1px solid #2a2a2a
- Padding: 24px
- Shadow: Subtle (0 2px 4px rgba(0,0,0,0.4))
- Background: #1f1f1f (slate)

### Tables

**Enterprise Table**:
```jsx
<TableContainer>
  <Table>
    <TableHead>
      <TableRow>
        <TableCell>
          {/* UPPERCASE, 11px, 600 weight, letter-spacing 0.08em */}
        </TableCell>
      </TableRow>
    </TableHead>
    <TableBody>
      {/* Dense spacing, subtle borders */}
    </TableBody>
  </Table>
</TableContainer>
```

**Specifications**:
- Header: Uppercase, 11px, semibold (600)
- Header background: #141414 (onyx)
- Row hover: #262626 (charcoal)
- Cell padding: 12px (dense) / 16px (normal)
- Border: 1px solid #2a2a2a

### Buttons

**Primary Button**:
```jsx
<Button 
  variant="contained"
  sx={{
    textTransform: 'none',       // NO uppercase
    fontWeight: 600,
    borderRadius: 2,              // 8px
    boxShadow: 'none',
    '&:hover': {
      boxShadow: 1,               // Subtle shadow on hover
    },
  }}
>
  Primary Action
</Button>
```

**Secondary Button**:
```jsx
<Button 
  variant="outlined"
  sx={{
    borderWidth: '1.5px',
    '&:hover': {
      borderWidth: '1.5px',
    },
  }}
>
  Secondary Action
</Button>
```

**Specifications**:
- NO text-transform (use sentence case)
- Border radius: 8px
- Font weight: 600
- Height: 36px (medium) / 40px (large)
- Padding: 12px 24px

### Input Fields

**Text Field**:
```jsx
<TextField
  fullWidth
  sx={{
    '& .MuiOutlinedInput-root': {
      backgroundColor: 'background.elevated',
      '& fieldset': {
        borderColor: 'divider',
      },
      '&:hover fieldset': {
        borderColor: 'grey.600',
      },
      '&.Mui-focused fieldset': {
        borderColor: 'primary.main',
        borderWidth: '1.5px',
      },
    },
  }}
/>
```

**Specifications**:
- Background: #141414 (onyx)
- Border: 1px solid #2a2a2a
- Border radius: 8px
- Focus border: #1e40af (primary), 1.5px
- Padding: 10px 12px

---

## 🎭 Shadows & Elevation

### Shadow System

```javascript
{
  none: 'none',
  sm: '0 1px 2px 0 rgba(0, 0, 0, 0.4)',
  md: '0 2px 4px 0 rgba(0, 0, 0, 0.4)',
  lg: '0 4px 8px 0 rgba(0, 0, 0, 0.4)',
  xl: '0 8px 16px 0 rgba(0, 0, 0, 0.5)',
}
```

### Usage Guidelines
- **Cards**: `shadow: sm` or `shadow: md`
- **Dialogs**: `shadow: lg`
- **Popovers**: `shadow: md`
- **Dropdowns**: `shadow: md`

**Rule**: Shadows should be subtle - no harsh drop shadows.

---

## 🎬 Interaction Guidelines

### Hover States
- **Cards**: Background color change to #262626
- **Buttons**: Subtle shadow elevation
- **Table Rows**: Background color change to #262626
- **Links**: Color change to #3b82f6

### Transitions
```css
transition: all 200ms cubic-bezier(0.4, 0, 0.2, 1);
```
- **Duration**: 200ms (fast, responsive feel)
- **Easing**: cubic-bezier(0.4, 0, 0.2, 1) - Material ease

### Loading States
- Use **Skeleton** components for content loading
- Use **LinearProgress** for determinate progress
- Use **CircularProgress** for indeterminate progress

### Focus States
- Visible focus ring (2px outline)
- Color: #3b82f6 (blue light)
- Offset: 2px

---

## 📱 Responsive Design

### Breakpoints
```javascript
{
  xs: 0,      // Phone
  sm: 600px,  // Tablet portrait
  md: 900px,  // Tablet landscape
  lg: 1200px, // Desktop
  xl: 1536px, // Large desktop
}
```

### Layout Patterns

**Container Max Width**:
```jsx
<Container maxWidth="xl"> {/* 1536px */}
```

**Responsive Grid**:
```jsx
<Grid container spacing={3}>
  <Grid item xs={12} sm={6} md={4} lg={3}>
    {/* 1 col mobile, 2 col tablet, 3 col desktop, 4 col large */}
  </Grid>
</Grid>
```

**Responsive Typography**:
```jsx
<Typography 
  variant="h3"
  sx={{
    fontSize: { xs: '1.5rem', md: '2rem' }
  }}
>
```

---

## 🏗️ Layout Structure

### Page Layout
```jsx
<Box sx={{ bgcolor: 'background.default', minHeight: '100vh' }}>
  <Container maxWidth="xl" sx={{ pt: 3, pb: 6 }}>
    {/* Page Header */}
    <SectionHeader 
      title="Page Title"
      subtitle="Page description"
    />
    
    {/* Content Grid */}
    <Grid container spacing={3}>
      <Grid item xs={12} md={8}>
        {/* Main content */}
      </Grid>
      <Grid item xs={12} md={4}>
        {/* Sidebar */}
      </Grid>
    </Grid>
  </Container>
</Box>
```

### Dashboard Layout
```jsx
<Grid container spacing={3}>
  {/* Metrics Row */}
  <Grid item xs={12}>
    <Grid container spacing={3}>
      <Grid item xs={12} sm={6} md={3}>
        <MetricCard {...} />
      </Grid>
      {/* Repeat for 4 metrics */}
    </Grid>
  </Grid>
  
  {/* Charts/Tables Row */}
  <Grid item xs={12} lg={8}>
    <Card>{/* Main chart */}</Card>
  </Grid>
  <Grid item xs={12} lg={4}>
    <Card>{/* Side panel */}</Card>
  </Grid>
</Grid>
```

---

## ♿ Accessibility

### Color Contrast
- **Text on background**: Minimum 4.5:1 contrast ratio (WCAG AA)
- **Large text**: Minimum 3:1 contrast ratio
- **UI components**: Minimum 3:1 contrast ratio

### Keyboard Navigation
- All interactive elements must be keyboard accessible
- Visible focus indicators required
- Logical tab order

### Screen Readers
- Use semantic HTML elements
- Provide `aria-label` for icon buttons
- Use `alt` text for images
- Proper heading hierarchy (h1 → h2 → h3)

---

## 🚀 Implementation Examples

### Example 1: Metric Cards Grid
```jsx
import { Grid } from '@mui/material';
import { MetricCard } from './components/enterprise/EnterpriseComponents';
import { Storage, Speed, Memory, Cloud } from '@mui/icons-material';

function MetricsOverview() {
  return (
    <Grid container spacing={3}>
      <Grid item xs={12} sm={6} md={3}>
        <MetricCard
          title="Total Capacity"
          value="1.2"
          unit="PB"
          trend="up"
          trendValue="+5.2%"
          icon={Storage}
          status="success"
        />
      </Grid>
      <Grid item xs={12} sm={6} md={3}>
        <MetricCard
          title="IOPS"
          value="12.5K"
          trend="up"
          trendValue="+2.1%"
          icon={Speed}
          status="success"
        />
      </Grid>
      <Grid item xs={12} sm={6} md={3}>
        <MetricCard
          title="Used Memory"
          value="850"
          unit="GB"
          icon={Memory}
          status="warning"
        />
      </Grid>
      <Grid item xs={12} sm={6} md={3}>
        <MetricCard
          title="Active Clusters"
          value="24"
          icon={Cloud}
          status="success"
        />
      </Grid>
    </Grid>
  );
}
```

### Example 2: Enterprise Table
```jsx
import { DataTable, StatusBadge } from './components/enterprise/EnterpriseComponents';

function ClustersTable() {
  const columns = [
    { label: 'NAME', field: 'name' },
    { label: 'STATUS', field: 'status', render: (val) => <StatusBadge status={val} /> },
    { label: 'HOSTS', field: 'hosts', align: 'right' },
    { label: 'CAPACITY', field: 'capacity', align: 'right' },
  ];
  
  const rows = [
    { name: 'prod-cluster-01', status: 'healthy', hosts: 12, capacity: '450 TB' },
    { name: 'prod-cluster-02', status: 'warning', hosts: 8, capacity: '320 TB' },
  ];
  
  return (
    <DataTable 
      columns={columns}
      rows={rows}
      onRowClick={(row) => console.log('Clicked:', row)}
      dense
    />
  );
}
```

### Example 3: Page with Section Header
```jsx
import { Box, Button } from '@mui/material';
import { SectionHeader } from './components/enterprise/EnterpriseComponents';
import { Add } from '@mui/icons-material';

function ClustersPage() {
  return (
    <Box sx={{ p: 3 }}>
      <SectionHeader
        title="Clusters"
        subtitle="Manage and monitor all Ceph clusters"
        action={
          <Button 
            variant="contained" 
            startIcon={<Add />}
          >
            Add Cluster
          </Button>
        }
      />
      
      {/* Page content */}
    </Box>
  );
}
```

---

## ✅ Quality Checklist

Before deploying any page or component:

### Visual Consistency
- [ ] Uses only approved color palette
- [ ] Follows 8pt grid spacing
- [ ] Typography from defined scale
- [ ] Border radius: 8px or 12px only
- [ ] Shadows are subtle (sm or md)
- [ ] No gradients or rainbow colors

### Component Standards
- [ ] Cards have 24px padding
- [ ] Tables have uppercase headers (11px, 600)
- [ ] Buttons use sentence case (NO uppercase)
- [ ] Inputs have consistent border treatment
- [ ] Status badges use standard colors

### Interactions
- [ ] Hover states implemented
- [ ] Transitions are 200ms
- [ ] Loading states defined
- [ ] Error states handled
- [ ] Empty states designed

### Accessibility
- [ ] Keyboard navigation works
- [ ] Focus indicators visible
- [ ] Color contrast > 4.5:1
- [ ] ARIA labels on icons
- [ ] Semantic HTML used

### Performance
- [ ] No unnecessary re-renders
- [ ] Images optimized
- [ ] Fonts preloaded
- [ ] No layout shift

---

## 🎓 Design Principles Summary

1. **Consistency Over Creativity** - Follow the system strictly
2. **Clarity Over Cleverness** - Make it obvious, not clever
3. **Performance Perception** - Fast, responsive, professional
4. **Progressive Disclosure** - Show what's needed, hide complexity
5. **Respectful of User's Time** - Efficient workflows, minimal clicks

---

## 📚 Resources

### Design References
- Google Cloud Console: https://console.cloud.google.com
- AWS Console: https://console.aws.amazon.com
- Datadog: https://app.datadoghq.com
- HashiCorp Cloud: https://portal.cloud.hashicorp.com

### Tools
- Figma: UI mockups and prototypes
- Material-UI Documentation: https://mui.com
- Inter Font: https://rsms.me/inter/
- JetBrains Mono: https://www.jetbrains.com/mono/

---

**Version History**:
- v1.0.0 (Dec 2, 2025) - Initial enterprise design system

**Maintained by**: Ceph UI Team  
**Design Quality Standard**: AWS Console / Google Cloud Console Level
