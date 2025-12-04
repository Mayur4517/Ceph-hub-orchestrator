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
 * Execute a ceph-hub command and stream output to callback in real-time
 * @param {string} command - The ceph-hub command (e.g., 'ceph-hub')
 * @param {Array<string>} args - Command arguments
 * @param {Object} options - Options object with globalOpts and env
 * @param {Function} onOutput - Callback for output lines (stdout/stderr)
 * @param {Function} onComplete - Callback when command completes
 */
export async function executeCephHubCommand(command, args = [], options = {}, onOutput = null, onComplete = null) {
  try {
    // Use the command directly - backend will resolve from /usr/local/bin or PATH
    const fullCommand = command;
    const { globalOpts = {}, env: extraEnv = {} } = options;
    
    // Build final args array with global options first
    const finalArgs = [];
    
    // Build environment variables (for backend env passthrough)
    const env = { ...extraEnv };
    
    // Add global options BEFORE the command
    if (globalOpts.password) {
      finalArgs.push('--password', globalOpts.password);
      env.HUB_PASSWORD = globalOpts.password; // Also set env var as fallback
    }
    if (globalOpts.dashboardUser) {
      finalArgs.push('--dashboard-user', globalOpts.dashboardUser);
      env.HUB_DASHBOARD_USER = globalOpts.dashboardUser;
    }
    if (globalOpts.dashboardPass) {
      finalArgs.push('--dashboard-pass', globalOpts.dashboardPass);
      env.HUB_DASHBOARD_PASS = globalOpts.dashboardPass;
    }
    if (globalOpts.version) {
      finalArgs.push('--version', globalOpts.version);
      env.HUB_CEPH_VERSION = globalOpts.version;
    }
    if (globalOpts.image) {
      finalArgs.push('--image', globalOpts.image);
      env.HUB_CEPH_IMAGE = globalOpts.image;
    }
    
    // Add command args after global options
    finalArgs.push(...args);
    
    // Sanitize command display - hide passwords
    const sanitizedArgs = finalArgs.map((arg, index) => {
      // If previous arg was --password or --dashboard-pass, hide this arg
      if (index > 0 && (finalArgs[index - 1] === '--password' || finalArgs[index - 1] === '--dashboard-pass')) {
        return '********';
      }
      return arg;
    });
    
    onOutput?.(`Running command: ${fullCommand} ${sanitizedArgs.join(' ')}\n`);
    onOutput?.(`${'='.repeat(80)}\n`);

    // Use streaming endpoint for real-time output
    const response = await fetch('/api/exec/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        command: fullCommand,
        args: finalArgs,
        env: env,
        timeoutMs: 600000 // 10 minute timeout for long operations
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
 */
export async function createCluster(params, onOutput, onComplete) {
  const { name, hosts, version, dashboardUser, dashboardPass, password } = params;
  
  const args = ['create', name, ...hosts];
  const globalOpts = {};
  
  if (version) globalOpts.version = version;
  if (dashboardUser) globalOpts.dashboardUser = dashboardUser;
  if (dashboardPass) globalOpts.dashboardPass = dashboardPass;
  if (password) globalOpts.password = password;

  return executeCephHubCommand('ceph-hub', args, { globalOpts }, onOutput, onComplete);
}

/**
 * Setup host with SSH keys and prerequisites
 */
export async function setupHost(params, onOutput, onComplete) {
  const { hostIps, password } = params;
  
  const args = ['setup-host', ...hostIps];
  const globalOpts = {};
  if (password) globalOpts.password = password;

  return executeCephHubCommand('ceph-hub', args, { globalOpts }, onOutput, onComplete);
}

/**
 * Add host to existing cluster
 */
export async function addHost(params, onOutput, onComplete) {
  const { clusterName, hostIp, password } = params;
  
  const args = ['add-host', clusterName, hostIp];
  const globalOpts = {};
  if (password) globalOpts.password = password;
  
  return executeCephHubCommand('ceph-hub', args, { globalOpts }, onOutput, onComplete);
}

/**
 * Apply labels/services to a host
 */
export async function applyLabels(params, onOutput, onComplete) {
  const { clusterName, hostIp, labels } = params;
  
  const args = ['apply-service', clusterName, hostIp, ...labels];
  
  return executeCephHubCommand('ceph-hub', args, {}, onOutput, onComplete);
}

/**
 * Remove host from cluster
 */
export async function removeHost(params, onOutput, onComplete) {
  const { clusterName, hostIp, force, offline } = params;
  
  const args = ['rm-host', clusterName, hostIp];
  if (force) args.push('--force');
  if (offline) args.push('--offline');
  
  return executeCephHubCommand('ceph-hub', args, {}, onOutput, onComplete);
}

/**
 * Import existing Ceph cluster
 */
export async function importCluster(params, onOutput, onComplete) {
  const { clusterName, managerIps, password } = params;
  
  const hosts = Array.isArray(managerIps) ? managerIps : managerIps.split(' ').filter(ip => ip.trim());
  const args = ['import-cluster', clusterName, ...hosts];
  const globalOpts = {};
  
  if (password) globalOpts.password = password;
  
  return executeCephHubCommand('ceph-hub', args, { globalOpts }, onOutput, onComplete);
}

/**
 * Create cluster from spec file
 */
export async function createFromSpec(params, onOutput, onComplete) {
  const { specContent, specFilePath, dashboardUser, dashboardPass } = params;
  
  // First write the spec file, then create from it
  // We'll need to handle file writing separately or pass spec content directly
  onOutput?.('Writing spec file...\n');
  
  try {
    // Write spec file using backend
    const writeResponse = await fetch('/api/exec', {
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
    
    // Now create from spec
    const args = ['create-from-spec', specFilePath];
    const globalOpts = {};
    if (dashboardUser) globalOpts.dashboardUser = dashboardUser;
    if (dashboardPass) globalOpts.dashboardPass = dashboardPass;
    
    return executeCephHubCommand('ceph-hub', args, { globalOpts }, onOutput, onComplete);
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
 * Get list of running clusters
 */
export async function getRunningClusters() {
  try {
    const response = await fetch('/api/clusters');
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
    const response = await fetch('/api/cache/overview-all');
    if (!response.ok) {
      throw new Error('Failed to fetch overview');
    }
    return await response.json();
  } catch (error) {
    console.error('Error fetching overview:', error);
    return [];
  }
}
