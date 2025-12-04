/**
 * Data Validation Utilities
 * Ensures cluster data is safe to use and prevents .reduce() errors
 */

/**
 * Validates and sanitizes cluster data from the API
 * Converts error objects to safe empty structures
 * @param {Object} cluster - Raw cluster data from API
 * @returns {Object} - Sanitized cluster data
 */
export const validateClusterData = (cluster) => {
  if (!cluster || typeof cluster !== 'object') {
    return getEmptyClusterStructure();
  }

  // Helper to check if a value is an API error response
  const isErrorResponse = (value) => {
    return value && 
           typeof value === 'object' && 
           ('status' in value || 'detail' in value) &&
           (value.status?.includes('Unauthorized') || 
            value.status?.includes('Forbidden') ||
            value.status?.includes('Not Found'));
  };

  // Helper to ensure value is an array
  const ensureArray = (value, fallback = []) => {
    if (isErrorResponse(value)) return fallback;
    if (Array.isArray(value)) return value;
    return fallback;
  };

  // Helper to ensure value is an object
  const ensureObject = (value, fallback = null) => {
    if (isErrorResponse(value)) return fallback;
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
    return fallback;
  };

  // Extract capacity from summary or health
  const extractCapacity = () => {
    const summary = ensureObject(cluster.summary);
    const health = ensureObject(cluster.health);
    
    // Try to get capacity from health.health.checks or summary
    if (health && health.health && health.health.checks) {
      // Ceph health often has capacity info
      const df = health.df || {};
      if (df.stats) {
        return {
          total_bytes: df.stats.total_bytes || 0,
          used_bytes: df.stats.total_used_bytes || 0,
          avail_bytes: df.stats.total_avail_bytes || 0,
        };
      }
    }
    
    // Fallback: calculate from pools
    const pools = ensureArray(cluster.pools);
    if (pools.length > 0) {
      const totalUsed = pools.reduce((sum, p) => sum + (p.stats?.bytes_used || 0), 0);
      return {
        total_bytes: totalUsed * 3, // Rough estimate
        used_bytes: totalUsed,
        avail_bytes: totalUsed * 2,
      };
    }
    
    return { total_bytes: 0, used_bytes: 0, avail_bytes: 0 };
  };

  return {
    cluster_name: cluster.cluster_name || 'Unknown',
    
    // Sanitize summary (should be object or null)
    summary: ensureObject(cluster.summary),
    
    // Add capacity field
    capacity: extractCapacity(),
    
    // Sanitize pools (should be array)
    pools: ensureArray(cluster.pools),
    
    // Sanitize OSDs (should be array)
    osds: ensureArray(cluster.osds),
    
    // Sanitize hosts (should be array)
    hosts: ensureArray(cluster.hosts),
    
    // Sanitize services (should be array)
    services: ensureArray(cluster.services),
    
    // Sanitize images (should be array)
    images: ensureArray(cluster.images),
    
    // Sanitize health (should be object or null)
    health: ensureObject(cluster.health),
    
    // Sanitize fs (should be array)
    fs: ensureArray(cluster.fs),
    
    // Sanitize rgw (should be array)
    rgw: ensureArray(cluster.rgw),
    
    // Sanitize devices (should be array)
    devices: ensureArray(cluster.devices),
  };
};

/**
 * Returns an empty cluster structure
 * Used as fallback when cluster data is completely invalid
 */
export const getEmptyClusterStructure = () => ({
  cluster_name: 'Unknown',
  summary: null,
  capacity: { total_bytes: 0, used_bytes: 0, avail_bytes: 0 },
  pools: [],
  osds: [],
  hosts: [],
  services: [],
  images: [],
  health: null,
  fs: [],
  rgw: [],
  devices: [],
});

/**
 * Validates array data before operations like reduce, map, filter
 * @param {any} data - Data to validate
 * @param {Array} fallback - Fallback value if validation fails
 * @returns {Array} - Safe array
 */
export const safeArray = (data, fallback = []) => {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object' && 'status' in data) {
    console.warn('API error detected, returning empty array:', data.status);
    return fallback;
  }
  return fallback;
};

/**
 * Safely reduce an array with fallback
 * @param {any} data - Data to reduce
 * @param {Function} reducer - Reducer function
 * @param {any} initial - Initial value
 * @returns {any} - Reduced value or initial value
 */
export const safeReduce = (data, reducer, initial) => {
  const arr = safeArray(data);
  if (arr.length === 0) return initial;
  return arr.reduce(reducer, initial);
};

/**
 * Check if cluster is offline (has null/empty data)
 * @param {Object} cluster - Cluster data
 * @returns {boolean} - True if offline
 */
export const isClusterOffline = (cluster) => {
  if (!cluster) return true;
  
  // Check if summary is null or has no data
  if (!cluster.summary) return true;
  
  // Check if all critical data is null/empty
  const hasData = cluster.pools?.length > 0 ||
                  cluster.osds?.length > 0 ||
                  cluster.hosts?.length > 0;
  
  return !hasData;
};

/**
 * Get cluster health status safely
 * @param {Object} cluster - Cluster data
 * @returns {string} - Health status or 'OFFLINE'
 */
export const getClusterHealthStatus = (cluster) => {
  if (isClusterOffline(cluster)) return 'OFFLINE';
  
  const health = cluster.summary?.health?.status || 
                 cluster.health?.status || 
                 'UNKNOWN';
  
  return health;
};

export default {
  validateClusterData,
  getEmptyClusterStructure,
  safeArray,
  safeReduce,
  isClusterOffline,
  getClusterHealthStatus,
};
