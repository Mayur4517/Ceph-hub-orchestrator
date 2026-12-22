import { apiFetch } from './apiFetch.js';
/**
 * Utility functions to execute ceph-hub commands via backend API
 * Provides terminal output streaming for provision operations
 */

// Use ceph-hub command from /usr/local/bin (installed location)
// The backend will resolve this path
const CEPH_HUB_CMD = 'ceph-hub';

/**
 * Sanitize output to hide sensitive information like passwords
 * @param {string} text - Text to sanitize
 * @returns {string} Sanitized text
 */
function sanitizeOutput(text) {
  if (!text) return text;
  
  // Hide password values in various formats
  let sanitized = text;
  
  // Pattern: --password somepass or --dashboard-pass somepass
  sanitized = sanitized.replace(/(--password|--dashboard-pass)\s+(\S+)/gi, '$1 ********');
  
  // Pattern: password=somepass or PASSWORD=somepass
  sanitized = sanitized.replace(/(password|PASSWORD)\s*=\s*(\S+)/gi, '$1=********');
  
  // Pattern: 'password': 'somepass' or "password": "somepass"
  sanitized = sanitized.replace(/(['"]password['"])\s*:\s*['"]([^'"]+)['"]/gi, '$1: "********"');
  
  // Pattern: password somepass (space separated)
  sanitized = sanitized.replace(/\bpassword\s+(\S+)/gi, 'password ********');
  
  return sanitized;
}

/**
 * Execute a script or command and stream output to callback in real-time
 * @param {string} command - The script path or command (e.g., '/usr/local/bin/create-ceph-cluster.sh')
 * @param {Array<string>} args - Command arguments
 * @param {Object} options - Options object with env
 * @param {Function} onOutput - Callback for output lines (stdout/stderr)
 * @param {Function} onComplete - Callback when command completes
 */
export async function executeCephHubCommand(command, args = [], options = {}, onOutput = null, onComplete = null) {
  try {
    const { env: extraEnv = {} } = options;
    
    // Build environment variables (for backend env passthrough)
    const env = { ...extraEnv };
    
    // Sanitize command display - hide passwords
    const sanitizedArgs = args.map((arg) => {
      // Hide any argument that looks like a password or contains sensitive data
      if (typeof arg === 'string' && arg.length > 20) {
        return '********';
      }
      return arg;
    });
    
    // Sanitize environment vars for display
    const displayEnv = { ...env };
    if (displayEnv.HUB_PASSWORD) displayEnv.HUB_PASSWORD = '********';
    if (displayEnv.HUB_DASHBOARD_PASS) displayEnv.HUB_DASHBOARD_PASS = '********';
    
    onOutput?.(`Running: ${command} ${sanitizedArgs.join(' ')}\n`);
    if (Object.keys(displayEnv).length > 0) {
      onOutput?.(`Environment: ${JSON.stringify(displayEnv)}\n`);
    }
    onOutput?.(`${'='.repeat(80)}\n`);

    // Use streaming endpoint for real-time output
    const response = await apiFetch('/api/exec/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        command: command,
        args: args,
        env: env,
        timeoutMs: 3600000 // 60 minute timeout for cluster creation (bootstrap takes 15-30 mins)
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    // Process Server-Sent Events stream
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let exitCode = null;

    while (true) {
      const { done, value } = await reader.read();
      
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // Keep incomplete line in buffer

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const event = JSON.parse(line.slice(6));
            
            if (event.type === 'stdout') {
              onOutput?.(sanitizeOutput(event.data));
            } else if (event.type === 'stderr') {
              onOutput?.(sanitizeOutput(`[STDERR] ${event.data}`));
            } else if (event.type === 'exit') {
              exitCode = event.code;
              if (event.code === 0) {
                onOutput?.(`\n${'='.repeat(80)}\n`);
                onOutput?.(`✅ Task Finished Successfully (exit code: ${event.code})\n`);
                onComplete?.(true, { code: event.code });
              } else {
                onOutput?.(`\n${'='.repeat(80)}\n`);
                onOutput?.(`❌ Task Failed with exit code: ${event.code}\n`);
                onComplete?.(false, { code: event.code });
              }
            } else if (event.type === 'error') {
              onOutput?.(`❌ Error: ${event.data}\n`);
              onComplete?.(false, { error: event.data });
            }
          } catch (e) {
            console.error('Failed to parse SSE event:', line, e);
          }
        }
      }
    }

    // If stream ended without exit code, it was likely killed by timeout or network issue
    if (exitCode === null) {
      onOutput?.(`\n${'='.repeat(80)}\n`);
      onOutput?.(`❌ Task ended unexpectedly (timeout or connection lost)\n`);
      onOutput?.(`This may indicate the operation was killed by the 60-minute timeout.\n`);
      onOutput?.(`Check server logs for more details.\n`);
      onComplete?.(false, { code: null, error: 'Process ended without exit code' });
    }

    return { code: exitCode };
  } catch (error) {
    const errorMsg = `❌ Error executing command: ${error.message}\n`;
    onOutput?.(errorMsg);
    onComplete?.(false, { error: error.message });
    throw error;
  }
}

/**
 * Create a new Ceph cluster
 * Directly calls: /usr/local/bin/create-ceph-cluster.sh <cluster-name> <host1-ip> <host2-ip> ...
 * Environment variables: HUB_PASSWORD, HUB_DASHBOARD_USER, HUB_DASHBOARD_PASS
 * Note: Uses hardcoded Docker image mayur4517/ceph-hub (no version selection)
 */
export async function createCluster(params, onOutput, onComplete) {
  const { name, hosts, dashboardUser, dashboardPass, password } = params;
  
  const command = '/usr/local/bin/create-ceph-cluster.sh';
  const args = [name, ...hosts];
  const env = {};
  
  if (dashboardUser) env.HUB_DASHBOARD_USER = dashboardUser;
  if (dashboardPass) env.HUB_DASHBOARD_PASS = dashboardPass;
  if (password) env.HUB_PASSWORD = password;

  return executeCephHubCommand(command, args, { env }, onOutput, onComplete);
}

/**
 * Setup host with SSH keys and prerequisites
 * Directly calls: /usr/local/bin/setup-ceph-host.sh <host-ip>
 * Environment variable: HUB_PASSWORD
 * Note: setup-host only accepts ONE host at a time, so we need to loop
 */
export async function setupHost(params, onOutput, onComplete) {
  const { hostIps, password } = params;
  
  const command = '/usr/local/bin/setup-ceph-host.sh';
  const env = {};
  if (password) env.HUB_PASSWORD = password;

  // Process each host one at a time
  let allSuccess = true;
  let lastResult = null;

  for (const hostIp of hostIps) {
    if (!hostIp || !hostIp.trim()) continue;
    
    onOutput?.(`\n${'='.repeat(60)}\n`);
    onOutput?.(`Setting up host: ${hostIp}\n`);
    onOutput?.(`${'='.repeat(60)}\n`);
    
    try {
      const result = await executeCephHubCommand(
        command, 
        [hostIp.trim()], 
        { env }, 
        onOutput, 
        null // Don't call onComplete for individual hosts
      );
      
      lastResult = result;
      
      if (result && result.code !== 0) {
        allSuccess = false;
        onOutput?.(`❌ Setup failed for host ${hostIp}\n`);
      } else {
        onOutput?.(`✅ Setup completed for host ${hostIp}\n`);
      }
    } catch (error) {
      allSuccess = false;
      onOutput?.(`❌ Error setting up host ${hostIp}: ${error.message}\n`);
    }
  }

  // Call the final completion callback
  if (onComplete) {
    onComplete(allSuccess, lastResult);
  }

  return lastResult;
}

/**
 * Add host to existing cluster
 * Directly calls: /usr/local/bin/add-ceph-host.sh <cluster-name> <host-ip>
 * Environment variable: HUB_PASSWORD
 */
export async function addHost(params, onOutput, onComplete) {
  const { clusterName, hostIp, password } = params;
  
  const command = '/usr/local/bin/add-ceph-host.sh';
  const args = [clusterName, hostIp];
  const env = {};
  if (password) env.HUB_PASSWORD = password;
  
  return executeCephHubCommand(command, args, { env }, onOutput, onComplete);
}

/**
 * Apply labels/services to a host
 * Directly calls: /usr/local/bin/apply-ceph-services.sh <cluster-name> <hostname> <service1> <service2> ...
 * Note: Script expects hostname, not IP. We need to resolve the hostname first using SSH
 */
export async function applyLabels(params, onOutput, onComplete) {
  const { clusterName, hostIp, labels } = params;
  
  // First, get the hostname from the IP address
  onOutput?.(`Resolving hostname for ${hostIp}...\n`);
  
  try {
    const hostnameResponse = await apiFetch('/api/exec', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        command: '/bin/bash',
        args: ['-c', `ssh -o BatchMode=yes -o ConnectTimeout=5 root@${hostIp} "hostname" 2>/dev/null || echo "${hostIp}"`]
      })
    });
    
    if (!hostnameResponse.ok) {
      throw new Error('Failed to resolve hostname');
    }
    
    const result = await hostnameResponse.json();
    const hostname = (result.stdout || hostIp).trim();
    
    onOutput?.(`Using hostname: ${hostname}\n`);
    
    // Now apply labels using the hostname
    const command = '/usr/local/bin/apply-ceph-services.sh';
    const args = [clusterName, hostname, ...labels];
    
    return executeCephHubCommand(command, args, {}, onOutput, onComplete);
  } catch (error) {
    // Fallback to using IP if hostname resolution fails
    onOutput?.(`⚠️  Could not resolve hostname, using IP address: ${hostIp}\n`);
    const command = '/usr/local/bin/apply-ceph-services.sh';
    const args = [clusterName, hostIp, ...labels];
    return executeCephHubCommand(command, args, {}, onOutput, onComplete);
  }
}

/**
 * Remove host from cluster
 * Directly calls: /usr/local/bin/remove-ceph-host.sh <cluster-name> <hostname> [--force] [--offline]
 */
export async function removeHost(params, onOutput, onComplete) {
  const { clusterName, hostIp, force, offline } = params;
  
  const command = '/usr/local/bin/remove-ceph-host.sh';
  const args = [clusterName, hostIp];
  if (offline) args.push('--offline');
  if (force) args.push('--force');
  
  return executeCephHubCommand(command, args, {}, onOutput, onComplete);
}

/**
 * Import existing Ceph cluster
 * Directly calls: /usr/local/bin/import-ceph-cluster.sh <cluster-name> <mgr-ip1> <mgr-ip2> ...
 * Environment variable: HUB_PASSWORD
 */
export async function importCluster(params, onOutput, onComplete) {
  const { clusterName, managerIps, password } = params;
  
  const hosts = Array.isArray(managerIps) ? managerIps : managerIps.split(' ').filter(ip => ip.trim());
  const command = '/usr/local/bin/import-ceph-cluster.sh';
  const args = [clusterName, ...hosts];
  const env = {};
  
  if (password) env.HUB_PASSWORD = password;
  
  return executeCephHubCommand(command, args, { env }, onOutput, onComplete);
}

/**
 * Create cluster from spec file
 * Directly calls: /usr/local/bin/create-from-spec.sh <cluster-name> <spec-file-path>
 * Environment variables: HUB_DASHBOARD_USER, HUB_DASHBOARD_PASS
 */
export async function createFromSpec(params, onOutput, onComplete) {
  const { specContent, specFilePath, dashboardUser, dashboardPass, clusterName } = params;
  
  // Extract cluster name from spec content if not provided
  let finalClusterName = clusterName;
  if (!finalClusterName && specContent) {
    // Try to extract cluster name from spec YAML
    const clusterNameMatch = specContent.match(/service_id:\s*(\S+)/);
    if (clusterNameMatch) {
      finalClusterName = clusterNameMatch[1];
    }
  }
  
  if (!finalClusterName) {
    const error = 'Cluster name is required for create-from-spec command';
    onOutput?.(`❌ Error: ${error}\n`);
    onComplete?.(false, { error });
    throw new Error(error);
  }
  
  // First write the spec file, then create from it
  onOutput?.('Writing spec file...\n');
  
  try {
    // Write spec file using backend
    const writeResponse = await apiFetch('/api/exec', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        command: '/bin/bash',
        args: ['-c', `cat > ${specFilePath} << 'EOFSPEC'\n${specContent}\nEOFSPEC`]
      })
    });
    
    if (!writeResponse.ok) {
      throw new Error('Failed to write spec file');
    }
    
    onOutput?.(`Spec file written to ${specFilePath}\n`);
    
    // Now create from spec - Call script directly
    const command = '/usr/local/bin/create-from-spec.sh';
    const args = [finalClusterName, specFilePath];
    const env = {};
    if (dashboardUser) env.HUB_DASHBOARD_USER = dashboardUser;
    if (dashboardPass) env.HUB_DASHBOARD_PASS = dashboardPass;
    
    return executeCephHubCommand(command, args, { env }, onOutput, onComplete);
  } catch (error) {
    onOutput?.(`❌ Error: ${error.message}\n`);
    onComplete?.(false, { error: error.message });
    throw error;
  }
}

/**
 * List cluster images
 */
export async function listClusterImages(onOutput, onComplete) {
  return executeCephHubCommand('ceph-hub', ['list-images'], {}, onOutput, onComplete);
}

/**
 * Create cluster image
 */
export async function createClusterImage(params, onOutput, onComplete) {
  const { clusterName, imageName } = params;
  
  const args = [clusterName, 'create-image', imageName];
  
  return executeCephHubCommand('ceph-hub', args, {}, onOutput, onComplete);
}

/**
 * Deploy from cluster image
 */
export async function deployFromImage(params, onOutput, onComplete) {
  const { imageName, newClusterName, hosts, password } = params;
  
  const args = ['deploy-image', imageName, newClusterName, ...hosts];
  const globalOpts = {};
  if (password) globalOpts.password = password;
  
  return executeCephHubCommand('ceph-hub', args, { globalOpts }, onOutput, onComplete);
}

/**
 * Delete cluster image
 */
export async function deleteClusterImage(params, onOutput, onComplete) {
  const { imageName } = params;
  
  const args = ['delete-image', imageName];
  
  return executeCephHubCommand('ceph-hub', args, {}, onOutput, onComplete);
}

/**
 * Delete a cluster
 */
export async function deleteCluster(params, onOutput, onComplete) {
  const { clusterName, cleanDisks = false } = params;
  
  // Call delete-ceph-cluster.sh script directly
  const command = '/usr/local/bin/delete-ceph-cluster.sh';
  const args = [clusterName, cleanDisks ? 'true' : 'false'];
  
  return executeCephHubCommand(command, args, {}, onOutput, onComplete);
}

/**
 * Get list of running clusters
 */
export async function getRunningClusters() {
  try {
    const response = await apiFetch('/api/clusters');
    if (!response.ok) {
      throw new Error('Failed to fetch clusters');
    }
    const clusters = await response.json();
    return clusters.map(c => c.name);
  } catch (error) {
    console.error('Error fetching clusters:', error);
    return [];
  }
}

/**
 * Get cluster overview from cache
 */
export async function getClustersOverview() {
  try {
    const response = await apiFetch('/api/cache/overview-all');
    if (!response.ok) {
      throw new Error('Failed to fetch overview');
    }
    return await response.json();
  } catch (error) {
    console.error('Error fetching overview:', error);
    return [];
  }
}
