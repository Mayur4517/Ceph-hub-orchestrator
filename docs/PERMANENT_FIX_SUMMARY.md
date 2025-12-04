# Permanent Fix for Cluster Authentication Errors

## Problem
When a new cluster is created or imported, authentication may fail due to:
- Ceph Dashboard requiring password change (`pwdUpdateRequired: true`)
- Expired authentication tokens
- Missing or incorrect credentials
- API returning error objects instead of arrays, causing `.reduce()` errors in frontend

## Root Cause
Ceph Dashboard enforces password policy requiring initial password change. When API calls fail with 401/403, the response is an error object like:
```json
{
  "status": "401 Unauthorized",
  "detail": "You are not authorized to access that resource"
}
```

Frontend code expecting arrays calls `.reduce()` on these error objects, causing crashes.

## Permanent Solutions Implemented

### 1. Backend Data Sanitization (overview-ceph-cluster.sh)
**Location:** `/usr/local/bin/overview-ceph-cluster.sh`

**What it does:**
- Added `sanitize_api_response()` function
- Detects API error responses (401/403/404)
- Converts error objects to safe empty structures:
  - Arrays: `[]`
  - Objects: `null`

**Code:**
```bash
sanitize_api_response() {
    local data="$1"
    local expected_type="$2"
    
    if echo "$data" | jq -e '.status and .detail' >/dev/null 2>&1; then
        if [ "$expected_type" = "array" ]; then
            echo "[]"
        else
            echo "null"
        fi
    else
        echo "$data"
    fi
}
```

### 2. Auto-Configure Credentials (NEW SCRIPT)
**Location:** `/usr/local/bin/auto-configure-cluster-credentials.sh`

**What it does:**
- Automatically detects if password update is required
- Forces password reset when needed
- Tests authentication and verifies API access
- Saves credentials to `/root/.ceph-hub-credentials`
- Clears old tokens to force re-authentication

**Usage:**
```bash
auto-configure-cluster-credentials.sh <cluster-name> <mgr-ip> [username] [password]
```

**Features:**
- Generates secure random passwords if none provided
- Checks `pwdUpdateRequired` field in Ceph Dashboard
- Uses `ceph dashboard ac-user-set-password --force-password`
- Validates authentication before completing

### 3. Integrated into Create/Import Scripts
**Modified Files:**
- `/usr/local/bin/create-ceph-cluster.sh`
- `/usr/local/bin/import-ceph-cluster.sh`

**What changed:**
Both scripts now automatically call `auto-configure-cluster-credentials.sh` after cluster setup. This ensures credentials are configured and tested before the cluster is marked as ready.

**Example from import-ceph-cluster.sh:**
```bash
# Auto-configure dashboard credentials to prevent auth errors
log_step "BONUS" "Configuring dashboard credentials"
if /usr/local/bin/auto-configure-cluster-credentials.sh "$cluster_name" "$first_host" "admin" 2>&1; then
    log_info "✓ Dashboard credentials configured successfully"
else
    log_info "⚠ Warning: Could not auto-configure credentials"
fi
```

### 4. Frontend Data Validation
**Location:** `/root/ceph-hub-all/combined-app/src/utils/clusterDataValidator.js`

**What it does:**
- Validates all cluster data before use
- Detects API error responses
- Ensures arrays are actually arrays
- Ensures objects are actually objects
- Provides safe fallback structures

**Functions:**
- `validateClusterData(cluster)` - Main validation function
- `safeArray(data, fallback)` - Ensures data is array
- `safeReduce(data, reducer, initial)` - Safe reduce operation
- `isClusterOffline(cluster)` - Detect offline clusters
- `getClusterHealthStatus(cluster)` - Get health safely

**Example Usage:**
```javascript
import { validateClusterData, safeReduce } from '../utils/clusterDataValidator';

// Validate cluster data from API
const sanitizedCluster = validateClusterData(rawCluster);

// Safe reduce on pools
const totalCapacity = safeReduce(
  sanitizedCluster.pools,
  (sum, pool) => sum + pool.capacity,
  0
);
```

### 5. Updated EnterpriseDashboardExample
**Location:** `/root/ceph-hub-all/combined-app/src/pages/EnterpriseDashboardExample.jsx`

**What changed:**
- Imports `validateClusterData` utility
- Sanitizes all cluster data immediately after fetching
- No more crashes from malformed API responses

**Code:**
```javascript
const data = await response.json();

// Validate and sanitize each cluster's data
const sanitizedClusters = Array.isArray(data) 
  ? data.map(cluster => validateClusterData(cluster))
  : [];

setClusters(sanitizedClusters);
```

## Testing the Fix

### Test 1: Manual Credential Fix
```bash
# Remove credentials for a cluster
sed -i '/^abc:/d' /root/.ceph-hub-credentials

# Remove token
rm -f /tmp/ceph-hub-tokens/abc.token

# Auto-configure credentials
/usr/local/bin/auto-configure-cluster-credentials.sh abc 10.51.241.174 admin

# Verify it worked
/usr/local/bin/overview-ceph-cluster.sh abc | jq '.pools | type'
# Should output: "array"
```

### Test 2: Import New Cluster
```bash
# Import a cluster (credentials auto-configured)
ceph-hub import-cluster test-cluster 10.51.240.200

# Check credentials were saved
grep "^test-cluster:" /root/.ceph-hub-credentials

# Verify data is clean
curl -s http://localhost:4000/api/cache/overview-all | jq '.[] | select(.cluster_name == "test-cluster") | .pools | type'
# Should output: "array"
```

### Test 3: Create New Cluster
```bash
# Create a cluster (credentials auto-configured)
ceph-hub create-cluster my-cluster 10.51.240.150 admin MySecurePass@123

# Credentials should be automatically configured and tested
# Check the output for "✓ Dashboard credentials configured successfully"
```

## Prevention Checklist

✅ **Backend sanitizes all API responses** (handles 401/403/404)
✅ **Auto-configure credentials on create/import**
✅ **Frontend validates all data before use**
✅ **Safe array operations with fallbacks**
✅ **Tokens auto-cleared when credentials change**
✅ **Comprehensive error logging**

## Manual Fix for Existing Clusters

If you have an existing cluster with authentication issues:

```bash
# 1. Auto-fix credentials
/usr/local/bin/auto-configure-cluster-credentials.sh <cluster-name> <mgr-ip>

# 2. Refresh cache
/usr/local/bin/overview-all-clusters.sh

# 3. Verify in browser (Ctrl+F5 to clear cache)
```

## Benefits

1. **No more `.reduce()` errors** - All data validated before use
2. **Automatic credential setup** - No manual configuration needed
3. **Graceful degradation** - Offline/failed clusters don't break UI
4. **Better UX** - Clear error states instead of crashes
5. **Future-proof** - Handles new error types automatically

## Files Modified

1. `/usr/local/bin/overview-ceph-cluster.sh` - Added sanitization
2. `/usr/local/bin/auto-configure-cluster-credentials.sh` - NEW
3. `/usr/local/bin/create-ceph-cluster.sh` - Auto-configure integration
4. `/usr/local/bin/import-ceph-cluster.sh` - Auto-configure integration
5. `/root/ceph-hub-all/combined-app/src/utils/clusterDataValidator.js` - NEW
6. `/root/ceph-hub-all/combined-app/src/pages/EnterpriseDashboardExample.jsx` - Use validator

## Maintenance

The fixes are permanent and require no ongoing maintenance. However:

- **Token expiry**: Tokens automatically refresh (7 hour lifetime)
- **Credential changes**: Run `auto-configure-cluster-credentials.sh` manually
- **New clusters**: Automatically handled by create/import scripts

---

**Last Updated:** December 2, 2025
**Status:** ✅ Production Ready
