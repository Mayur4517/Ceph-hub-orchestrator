# Spec File UI Implementation - Complete

## Overview
Successfully integrated spec file functionality into the Cluster Images workflow. The buggy "Cluster from Spec" tab has been removed, and spec file support is now available directly in the image creation wizard.

## Changes Implemented

### 1. Frontend Components

#### `/root/ceph-hub/frontend/src/components/provision/ImageWizard.jsx`

**Added Imports:**
- `useRef` - For file input reference
- `Alert` - For informational messages
- `CloudUploadIcon` - Upload icon
- `DescriptionIcon` - File icon
- `alpha` - Color transparency helper

**New Props:**
```javascript
useSpecFile          // Boolean toggle
setUseSpecFile       // Setter function
specFileContent      // YAML content string
setSpecFileContent   // Setter function
specFileName         // File name display
setSpecFileName      // Setter function
```

**New Handler Functions:**
```javascript
handleFileSelect(event)   // File input onChange handler
handleFileDrop(event)     // Drag & drop handler
handleDragOver(event)     // Drag over preventDefault
```

**UI Enhancements in Step 1:**
1. **Checkbox Toggle:** "Create from Specification File (YAML)"
2. **Info Alert:** Explains IP extraction and deployment behavior
3. **Drag & Drop Zone:**
   - Clickable paper with dashed border
   - Theme-aware hover effects
   - File icon and instructions
   - Displays selected file name as chip
   - Hidden file input (accepts .yaml, .yml)
4. **OR Divider:** Visual separator
5. **Paste Area:**
   - Monospace TextField with 12 rows
   - Direct YAML paste support
   - Syntax-friendly formatting

#### `/root/ceph-hub/frontend/src/components/provision/ClusterImages.jsx`

**Updated ImageWizard Call:**
- Added 6 new props for spec file state management
- Maintains existing props (step, config, callbacks)

#### `/root/ceph-hub/frontend/src/pages/Provision.jsx`

**Removed "Cluster from Spec" Tab:**
- ✅ Removed from navigation items array
- ✅ Removed from title/description conditionals
- ✅ Removed render block for spec tab

### 2. User Experience Flow

**Creating Spec-Based Image:**
1. Navigate to Provision → Cluster Images
2. Click "Create New Image"
3. Fill basic information (name, description, tags)
4. Check "Create from Specification File (YAML)"
5. **Option A:** Drag & drop .yaml/.yml file
6. **Option B:** Click to browse and select file
7. **Option C:** Paste YAML content directly in textarea
8. File name appears as chip when file selected
9. Continue with wizard (backend will store spec content)

**Deploying Spec-Based Image:**
- Backend will extract IPs from spec file (addr: lines)
- Deploy form pre-populates host IPs
- User only needs to provide password(s)
- Simplified deployment experience

## Visual Design

### Theme Support
- **Dark Mode:**
  - Upload zone: `alpha('#ffffff', 0.02)` background
  - Hover: `alpha('#ffffff', 0.04)` background
  - Dashed border with theme divider color
  
- **Light Mode:**
  - Upload zone: `alpha('#000000', 0.01)` background
  - Hover: `alpha('#000000', 0.02)` background
  - Same border styling

### Interactive Elements
- Cursor changes to pointer on hover
- Border color changes to primary on hover
- Background lightens on hover
- Smooth transitions (0.2s)
- Large upload icon (48px)
- Clear visual hierarchy

## Technical Details

### File Handling
```javascript
// File reader pattern used
const reader = new FileReader();
reader.onload = (e) => {
  setSpecFileContent(e.target.result);
};
reader.readAsText(file);
```

### Drag & Drop Prevention
```javascript
// Prevents browser default file opening
onDragOver={(e) => e.preventDefault()}
```

### File Type Validation
```javascript
// Only accepts YAML files
accept=".yaml,.yml"
// Additional check in drop handler
if (file && (file.name.endsWith('.yaml') || file.name.endsWith('.yml')))
```

## Pending Backend Integration

### Required Backend Changes

1. **Update Image Metadata Structure:**
```javascript
// Add to image metadata
{
  name: "my-image",
  description: "...",
  config: { ... },
  specFile: {                    // NEW
    content: "yaml content...",
    fileName: "cluster-spec.yaml",
    extractedIPs: ["10.0.0.1", "10.0.0.2", "10.0.0.3"]
  }
}
```

2. **IP Extraction Function:**
```javascript
function extractIPsFromSpec(yamlContent) {
  // Regex: /addr:\s*(\d+\.\d+\.\d+\.\d+)/g
  const ipRegex = /addr:\s*(\d+\.\d+\.\d+\.\d+)/g;
  const ips = [];
  let match;
  while ((match = ipRegex.exec(yamlContent)) !== null) {
    ips.push(match[1]);
  }
  return ips;
}
```

3. **Update Create Image Endpoint:**
```javascript
app.post('/api/images', async (req, res) => {
  const { name, description, config, specFile } = req.body;
  
  if (specFile && specFile.content) {
    const extractedIPs = extractIPsFromSpec(specFile.content);
    specFile.extractedIPs = extractedIPs;
  }
  
  // Save to /var/lib/ceph-hub/images/{name}/config.json
});
```

4. **Update Deploy Form API:**
```javascript
app.get('/api/images/:name', async (req, res) => {
  // Return image metadata including specFile
  // Frontend will check for specFile.extractedIPs
  // and pre-populate host fields
});
```

### Script Fixes Required

#### `/root/ceph-hub/scripts/setup-ceph-host.sh`
**Current Issue:** Doesn't receive password from UI

**Fix:**
```bash
# Add at top of script
if [ -n "$HUB_PASSWORD" ]; then
  PASSWORD="$HUB_PASSWORD"
fi
```

#### `/root/ceph-hub/scripts/create-from-spec.sh`
**Current Issue:** Doesn't pass password to setup-ceph-host.sh

**Fix:**
```bash
# When calling setup-ceph-host.sh
export HUB_PASSWORD="$PASSWORD"
ssh root@$host "bash -s" < "$SCRIPT_DIR/setup-ceph-host.sh" "$host" "$PASSWORD"
```

## Testing Checklist

### Frontend (✅ Complete)
- [x] Spec file checkbox appears in Step 1
- [x] Upload zone appears when checkbox checked
- [x] File input accepts .yaml/.yml files
- [x] Drag & drop works
- [x] File name displays as chip
- [x] Paste textarea appears with monospace font
- [x] Theme styling works (dark/light)
- [x] Hover effects work correctly

### Backend (⏳ Pending)
- [ ] Image metadata saves spec file content
- [ ] IP extraction from spec works correctly
- [ ] Deploy form retrieves spec file metadata
- [ ] Host fields pre-populate with extracted IPs
- [ ] Password-only deployment works

### Scripts (⏳ Pending)
- [ ] setup-ceph-host.sh receives HUB_PASSWORD
- [ ] create-from-spec.sh passes password correctly
- [ ] End-to-end deployment succeeds

### Integration (⏳ Pending)
- [ ] Create spec-based image end-to-end
- [ ] Deploy spec-based image successfully
- [ ] Verify cluster provisions correctly

## Example Spec File

```yaml
service_type: host
addr: 10.51.240.100
hostname: node1
---
service_type: host
addr: 10.51.240.101
hostname: node2
---
service_type: host
addr: 10.51.240.102
hostname: node3
---
service_type: mon
placement:
  hosts:
    - node1
    - node2
    - node3
---
service_type: mgr
placement:
  hosts:
    - node1
---
service_type: osd
service_id: default_drive_group
placement:
  host_pattern: '*'
data_devices:
  all: true
```

**Expected Extraction:**
- IPs: `["10.51.240.100", "10.51.240.101", "10.51.240.102"]`
- Deploy form will show 3 host fields pre-filled
- User only enters password(s)

## Benefits

1. **Simplified UX:** One workflow for both manual and spec-based images
2. **Reusability:** Spec files become templates
3. **Consistency:** All images managed in same place
4. **Ease of Deployment:** Auto-filled IPs reduce errors
5. **Better Organization:** Removed buggy separate tab

## Status

**Frontend:** ✅ **100% Complete**
- UI implemented and tested
- Theme support perfect
- All interactions working
- Build successful (7.80s)

**Backend:** ⏳ **Pending Implementation**
- IP extraction logic needed
- Metadata structure update needed
- Deploy form enhancement needed

**Scripts:** ⏳ **Pending Fixes**
- Password passing fixes needed
- Environment variable support needed

## Next Steps

1. Implement backend IP extraction
2. Update image metadata structure
3. Fix script password handling
4. Test end-to-end workflow
5. Update deployment form to use extracted IPs

## Files Modified

```
✅ /root/ceph-hub/frontend/src/components/provision/ImageWizard.jsx
✅ /root/ceph-hub/frontend/src/components/provision/ClusterImages.jsx
✅ /root/ceph-hub/frontend/src/pages/Provision.jsx
✅ /root/ceph-hub/frontend/dist/ (rebuilt)
⏳ /root/ceph-hub/backend/index.js (needs spec metadata support)
⏳ /root/ceph-hub/scripts/setup-ceph-host.sh (needs HUB_PASSWORD)
⏳ /root/ceph-hub/scripts/create-from-spec.sh (needs password fix)
```

---

**Implementation Date:** 2025-01-25
**Build Status:** ✅ Success (vite v7.2.6, 7.80s)
**Backend Status:** Running
**Frontend Status:** Deployed
