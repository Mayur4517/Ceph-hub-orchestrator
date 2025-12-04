import { useState } from 'react';
import TerminalOutput from './TerminalOutput';
import Notification from './Notification';
import './Provision.css';

const Provision = () => {
  const [activeTab, setActiveTab] = useState('create'); // 'create' | 'import' | 'spec'
  const [isTaskRunning, setIsTaskRunning] = useState(false);
  const [terminalVisible, setTerminalVisible] = useState(false);
  const [terminalContent, setTerminalContent] = useState('');
  const [notification, setNotification] = useState(null);

  // Create cluster form states
  const [clusterName, setClusterName] = useState('');
  const [dashUser, setDashUser] = useState('admin');
  const [dashPass, setDashPass] = useState('');
  const [hosts, setHosts] = useState([{ ip: '', password: '' }]);
  const [samePassword, setSamePassword] = useState(true);
  const [commonPassword, setCommonPassword] = useState('');

  // Import cluster form states
  const [importClusterName, setImportClusterName] = useState('');
  const [managerIps, setManagerIps] = useState('');

  // Spec file form states
  const [specClusterName, setSpecClusterName] = useState('');
  const [specFile, setSpecFile] = useState(null);
  const [specFilePath, setSpecFilePath] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const showNotification = (message, type) => {
    setNotification({ message, type });
  };

  const clearNotification = () => {
    setNotification(null);
  };

  const addHost = () => {
    setHosts([...hosts, { ip: '', password: '' }]);
  };

  const removeHost = (index) => {
    if (hosts.length === 1) return;
    const updated = hosts.filter((_, i) => i !== index);
    setHosts(updated);
  };

  const updateHost = (index, field, value) => {
    const updated = [...hosts];
    updated[index][field] = value;
    setHosts(updated);
  };

  const handleCreateCluster = async () => {
    if (isTaskRunning) return;

    // Build command array
    let cmd = ['/usr/local/bin/ceph-hub'];
    
    const { password, dashUser, dashPass, clusterName, specPath, ips, labels, hosts, samePassword, roleMap } = formData;

    // Validation: password requirement depends on operation and samePassword
    if (selectedOperation !== 'create-from-spec') {
      if (selectedOperation === 'create' && samePassword === false) {
        // per-host passwords allowed
      } else if (!password) {
        showNotification('Root Password is required.', 'error');
        return;
      }
    }

    if (password && samePassword) cmd.push('--password', password);
    if (dashUser) cmd.push('--dashboard-user', dashUser);
    if (dashPass) cmd.push('--dashboard-pass', dashPass);
    
    cmd.push(selectedOperation);

    // Add operation-specific parameters
    switch(selectedOperation) {
      case 'setup-host':
        if (ips.length === 0) {
          showNotification('Host IP is required.', 'error');
          return;
        }
        cmd = cmd.concat(ips);
        break;
      case 'create':
        if (!clusterName) {
          showNotification('Cluster Name is required.', 'error');
          return;
        }
        // hosts may be provided as array of objects
        const hostIps = (hosts && hosts.length > 0) ? hosts.map(h => h.ip).filter(Boolean) : (ips || []);
        if (hostIps.length === 0) {
          showNotification('Host IPs are required.', 'error');
          return;
        }
        cmd.push(clusterName);
        cmd = cmd.concat(hostIps);
        break;
      case 'create-from-spec':
        if (!clusterName) {
          showNotification('Cluster Name is required.', 'error');
          return;
        }
        if (!specPath) {
          showNotification('Spec File Path is required.', 'error');
          return;
        }
        cmd.push(clusterName, specPath);
        break;
      case 'import-cluster':
        if (!clusterName) {
          showNotification('Cluster Name is required.', 'error');
          return;
        }
        if (ips.length === 0) {
          showNotification('Manager IPs are required.', 'error');
          return;
        }
        cmd.push(clusterName);
        cmd = cmd.concat(ips);
        break;
      case 'add-host':
        if (!clusterName) {
          showNotification('Cluster Name is required.', 'error');
          return;
        }
        if (ips.length === 0) {
          showNotification('Host IP to Add is required.', 'error');
          return;
        }
        cmd.push(clusterName);
        cmd = cmd.concat(ips);
        break;
      default:
        break;
    }

  // Start the process
  setIsTaskRunning(true);
  setTerminalVisible(true);
    
    // Display command (mask passwords)
    let displayCmd = [...cmd];
    const passIndex = displayCmd.indexOf('--password');
    if (passIndex > -1) displayCmd[passIndex + 1] = "'********'";
    const dashPassIndex = displayCmd.indexOf('--dashboard-pass');
    if (dashPassIndex > -1) displayCmd[dashPassIndex + 1] = "'********'";
    
    setTerminalContent(`Running command:\n${displayCmd.join(' ')}\n\n`);

    try {
      // Special handling for create when samePassword is false: run setup-host per host
      if (selectedOperation === 'create' && samePassword === false && hosts && hosts.length > 0) {
        // run setup-host for each host with its password
        for (const h of hosts) {
          if (!h.ip || !h.password) {
            showNotification('Each host requires IP and password when not using same password.', 'error');
            setIsTaskRunning(false);
            return;
          }
          const setupCmd = ['/usr/local/bin/ceph-hub','--password', h.password,'setup-host', h.ip];
          setTerminalContent(prev => prev + `Running: ${setupCmd.join(' ')}\n`);
          // eslint-disable-next-line no-await-in-loop
          await new Promise((resolve, reject) => {
            const p = window.cockpit.spawn(setupCmd, { superuser: 'require', err: 'message' });
            p.stream(d => setTerminalContent(prev => prev + d));
            p.done(() => resolve());
            p.fail((err) => reject(err));
          }).catch(err => {
            const msg = (err && err.message) ? err.message : String(err);
            setTerminalContent(prev => prev + `\n❌ setup-host failed for ${h.ip}: ${msg}\n`);
            showNotification(`setup-host failed for ${h.ip}: ${msg}`, 'error');
            setIsTaskRunning(false);
            throw new Error('setup-host-failed');
          });
        }
        // After all setup-host completed, run create without a password flag (keys installed)
        const createCmd = ['/usr/local/bin/ceph-hub'];
        if (dashUser) createCmd.push('--dashboard-user', dashUser);
        if (dashPass) createCmd.push('--dashboard-pass', dashPass);
        createCmd.push('create', clusterName, ...(hosts.map(h => h.ip)));
        setTerminalContent(prev => prev + `\nRunning: ${createCmd.join(' ')}\n`);
        await new Promise((resolve, reject) => {
          const p = window.cockpit.spawn(createCmd, { superuser: 'require', err: 'message' });
          p.stream(d => setTerminalContent(prev => prev + d));
          p.done(() => resolve());
          p.fail(err => reject(err));
        }).catch(err => {
          const msg = (err && err.message) ? err.message : String(err);
          setTerminalContent(prev => prev + `\n❌ create failed: ${msg}\n`);
          showNotification(`Create failed: ${msg}`, 'error');
          setIsTaskRunning(false);
          return;
        });
        setTerminalContent(prev => prev + '\n✅ Create finished.');
        // fall through to label apply below
      } else {
        const proc = window.cockpit.spawn(cmd, { 
          superuser: 'require',
          err: 'message',
          environ: ['LC_ALL=C.UTF-8', 'LANG=C.UTF-8']
        });
        proc.stream((data) => {
          setTerminalContent((prev) => prev + data);
        });
        await new Promise((resolve, reject) => {
          proc.done(() => resolve());
          proc.fail((err) => reject(err));
        }).catch(err => {
          const errorMsg = err.message || err || 'Unknown error occurred';
          setTerminalContent((prev) => prev + `\n❌ Task Failed:\n${errorMsg}`);
          showNotification(`Task Failed: ${errorMsg}`, 'error');
          setIsTaskRunning(false);
          throw err;
        });
        setTerminalContent((prev) => prev + '\n✅ Task Finished Successfully.');
      }

      // If create or add-host and labels/roleMap present, apply labels/services per host
      if ((selectedOperation === 'add-host' || selectedOperation === 'create') ) {
        // derive host list
        const hostList = (hosts && hosts.length>0) ? hosts.map(h=>h.ip) : (ips||[]);
        // map role names to label names (best-effort)
        const roleToLabel = { mons: 'mon', mgrs: 'mgr', osds: 'osd', mdss: 'mds', rgws: 'rgw', metrics: 'prometheus' };
        for (let i=0;i<hostList.length;i++) {
          const hostIp = hostList[i];
          const selRoles = roleMap[i] || [];
          const labelsToApply = [];
          if (selectedLabels && selectedLabels.length>0) labelsToApply.push(...selectedLabels);
          selRoles.forEach(r => { if (roleToLabel[r]) labelsToApply.push(roleToLabel[r]); });
          // dedupe
          const uniq = Array.from(new Set(labelsToApply));
          if (uniq.length === 0) continue;
          setTerminalContent(prev => prev + `\nApplying labels to ${hostIp}: ${uniq.join(', ')}\n`);
          // run ceph-hub-labels-apply.sh --apply
          const applyCmd = ['/usr/local/bin/ceph-hub-labels-apply.sh', clusterName, hostIp, ...uniq, '--apply'];
          // eslint-disable-next-line no-await-in-loop
          await new Promise((resolve, reject) => {
            const p = window.cockpit.spawn(applyCmd, { superuser: 'require', err: 'message' });
            p.stream(d => setTerminalContent(prev => prev + d));
            p.done(() => resolve());
            p.fail(err => reject(err));
          }).catch(err => {
            const msg = (err && err.message) ? err.message : String(err);
            setTerminalContent(prev => prev + `\n❌ Label apply failed for ${hostIp}: ${msg}\n`);
            showNotification(`Label apply failed for ${hostIp}: ${msg}`, 'error');
          });
        }
      }

      showNotification(`Operation "${selectedOperation}" completed successfully.`, 'success');
      setIsTaskRunning(false);
    } catch (err) {
      // already handled and reported above
      setIsTaskRunning(false);
    }
  };

  return (
    <>
      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={clearNotification}
        />
      )}
      
      <div className={`page-content ${terminalVisible ? 'is-running' : ''}`}>
        <div className="main-column">
          <div className="widget">
            {step === 1 && (
              <OperationSelector
                selectedOperation={selectedOperation}
                onSelect={handleOperationSelect}
                onNext={handleNext}
                isTaskRunning={isTaskRunning}
              />
            )}
            
            {step === 2 && (
              <ConfigForm
                selectedOperation={selectedOperation}
                onBack={handleBack}
                onRun={handleRunTask}
                isTaskRunning={isTaskRunning}
              />
            )}
          </div>
        </div>

        {terminalVisible && (
          <TerminalOutput content={terminalContent} />
        )}
      </div>
    </>
  );
};

export default Provision;
