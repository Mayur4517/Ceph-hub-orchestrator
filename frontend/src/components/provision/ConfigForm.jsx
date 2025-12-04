import { useState, useEffect } from 'react';

const ConfigForm = ({ selectedOperation, onBack, onRun, isTaskRunning }) => {
  const [formData, setFormData] = useState({
    password: '',
    clusterName: '',
    ips: '',
    specPath: '',
    dashUser: '',
    dashPass: ''
  });

  const [availableLabels, setAvailableLabels] = useState([]);
  const [selectedLabels, setSelectedLabels] = useState([]);
  const [hosts, setHosts] = useState([{ ip: '', password: '' }]);
  const [samePassword, setSamePassword] = useState(true);
  const [roleMap, setRoleMap] = useState({});
  const [clusterOptions, setClusterOptions] = useState([]);

  const [showRootPass, setShowRootPass] = useState(false);
  const [showDashPass, setShowDashPass] = useState(false);

  // Determine which sections to show based on operation
  const showPassword = true;
  const showClusterName = ['create', 'create-from-spec', 'import-cluster', 'add-host'].includes(selectedOperation);
  const showIps = ['setup-host', 'create', 'import-cluster', 'add-host'].includes(selectedOperation);
  const showSpecPath = selectedOperation === 'create-from-spec';
  const showDashboardCreds = ['create', 'create-from-spec'].includes(selectedOperation);

  // Set placeholder text based on operation
  const getIpsPlaceholder = () => {
    switch(selectedOperation) {
      case 'setup-host': return 'e.g. 10.51.241.200';
      case 'create': return 'e.g. 10.51.241.201 10.51.241.202';
      case 'import-cluster': return 'e.g. 10.51.241.205 10.51.241.206';
      case 'add-host': return 'e.g. 10.51.241.204';
      default: return 'e.g. 10.1.1.201 10.1.1.202';
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = () => {
    const ips = formData.ips.trim().split(/\s+/).filter(Boolean);
    onRun({
      ...formData,
      ips,
      labels: selectedLabels,
      hosts,
      samePassword,
      roleMap
    });
  };

  // Build default labels list on mount
  useEffect(() => {
    const defaults = ["_admin","grafana","iscs","mds","mgr","mon","nfs","osd","rbd","rgw"];
    setAvailableLabels(defaults);
    // fetch list of clusters for add-host dropdown (safe/read-only)
    try {
      const proc = window.cockpit.spawn(['/usr/local/bin/ceph-hub','list-simple'], { superuser: 'require', err: 'message' });
      let out = '';
      proc.stream(d => out += d);
      proc.done(() => {
        const lines = out.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        setClusterOptions(lines);
      });
      proc.fail(() => {
        // ignore failure to fetch cluster list
      });
    } catch (e) {
      // ignore
    }
  }, []);

  const toggleLabel = (lbl) => {
    setSelectedLabels(prev => prev.includes(lbl) ? prev.filter(l => l !== lbl) : [...prev, lbl]);
  };

  const showLabels = ['add-host','setup-host'].includes(selectedOperation);
  const showCreateHosts = selectedOperation === 'create';
  const roles = ['mons','mgrs','osds','metrics','mdss','smbs','nfss','iscigws','rgws','rgwloadbalancers','client'];

  const addHostRow = () => setHosts(prev => [...prev, { ip: '', password: '' }]);
  const removeHostRow = (idx) => setHosts(prev => prev.filter((_,i) => i !== idx));
  const updateHostField = (idx, field, value) => setHosts(prev => prev.map((h,i) => i===idx ? { ...h, [field]: value } : h));

  const toggleRole = (idx, role) => {
    setRoleMap(prev => {
      const cur = new Set(prev[idx] || []);
      if (cur.has(role)) cur.delete(role); else cur.add(role);
      return { ...prev, [idx]: Array.from(cur) };
    });
  };

  return (
    <>
      <div className="wizard-step active">
        <div className="widget-header">
          <h2 className="widget-title">2. Configure Parameters</h2>
        </div>
        <div className="widget-body">
          
          {showPassword && (
            <div className="form-group">
              <label htmlFor="master-password">
                Root Password <span style={{ color: 'var(--color-red)' }}>*</span>
              </label>
              <div className="password-wrapper">
                <input
                  type={showRootPass ? 'text' : 'password'}
                  id="master-password"
                  name="password"
                  className="form-input"
                  autoComplete="off"
                  value={formData.password}
                  onChange={handleChange}
                />
                <span
                  className="password-toggle"
                  onClick={() => setShowRootPass(!showRootPass)}
                >
                  {showRootPass ? 'Hide' : 'Show'}
                </span>
              </div>
            </div>
          )}
          
          {showClusterName && selectedOperation === 'add-host' ? (
            <div className="form-group">
              <label htmlFor="cluster-name">Cluster Name</label>
              <select
                id="cluster-name"
                name="clusterName"
                className="form-input"
                value={formData.clusterName}
                onChange={handleChange}
                disabled={isTaskRunning}
              >
                <option value="">-- Select cluster --</option>
                {clusterOptions.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          ) : showClusterName ? (
            <div className="form-group">
              <label htmlFor="cluster-name">
                Cluster Name <span style={{ color: 'var(--color-red)' }}>*</span>
              </label>
              <input
                type="text"
                id="cluster-name"
                name="clusterName"
                className="form-input"
                placeholder="Enter cluster name"
                value={formData.clusterName}
                onChange={handleChange}
              />
            </div>
          ) : null}

          {showCreateHosts && (
            <div className="form-group">
              <label>Hosts</label>
              <div style={{ marginBottom: 8 }}>
                <label style={{ marginRight: 12 }}>
                  <input type="checkbox" checked={samePassword} onChange={(e) => setSamePassword(e.target.checked)} /> Use same password for all hosts
                </label>
              </div>
              <table className="hosts-role-table">
                <thead>
                  <tr>
                    <th>Hostname / IP</th>
                    { !samePassword && <th>Password</th> }
                    {roles.map(r => <th key={r} className="role-col">{r}</th>)}
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {hosts.map((h, idx) => (
                    <tr key={idx}>
                      <td>
                        <input className="form-input" value={h.ip} onChange={(e) => updateHostField(idx,'ip',e.target.value)} placeholder="10.1.1.201 or host.example" />
                      </td>
                      { !samePassword && (
                        <td>
                          <input className="form-input" type="password" value={h.password} onChange={(e) => updateHostField(idx,'password',e.target.value)} placeholder="root password" />
                        </td>
                      )}
                      {roles.map(r => (
                        <td key={r} style={{ textAlign: 'center' }}>
                          <input type="checkbox" checked={(roleMap[idx]||[]).includes(r)} onChange={() => toggleRole(idx,r)} />
                        </td>
                      ))}
                      <td>
                        <button className="btn" onClick={() => removeHostRow(idx)} disabled={hosts.length===1}>Remove</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ marginTop: 8 }}>
                <button className="btn" onClick={addHostRow}>Add Host</button>
              </div>
              {samePassword && (
                <div style={{ marginTop: 8 }}>
                  <label>Root Password for all hosts</label>
                  <input type={showRootPass ? 'text' : 'password'} className="form-input" value={formData.password} name="password" onChange={handleChange} />
                </div>
              )}
            </div>
          )}
          
          {showIps && (
            <div className="form-group">
              <label htmlFor="ips">
                Host IPs (space-separated) <span style={{ color: 'var(--color-red)' }}>*</span>
              </label>
              <input
                type="text"
                id="ips"
                name="ips"
                className="form-input"
                placeholder={getIpsPlaceholder()}
                value={formData.ips}
                onChange={handleChange}
              />
            </div>
          )}

          {showLabels && (
            <div className="form-group">
              <label>Labels (optional)</label>
              <div className="labels-grid">
                {availableLabels && availableLabels.length > 0 ? (
                  availableLabels.map(lbl => (
                    <label key={lbl} className="label-checkbox">
                      <input
                        type="checkbox"
                        checked={selectedLabels.includes(lbl)}
                        onChange={() => toggleLabel(lbl)}
                        disabled={isTaskRunning}
                      />
                      <span className="label-chip small">{lbl}</span>
                    </label>
                  ))
                ) : (
                  <div className="text-muted">No labels available</div>
                )}
                <div className="label-add-row">
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Add custom label and press Enter"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const v = e.target.value.trim();
                        if (v && !availableLabels.includes(v)) {
                          setAvailableLabels(Array.from(new Set([...availableLabels, v])));
                          setSelectedLabels(prev => Array.from(new Set([...prev, v])));
                          e.target.value = '';
                        }
                      }
                    }}
                    disabled={isTaskRunning}
                  />
                </div>
              </div>
            </div>
          )}
          
          {showSpecPath && (
            <div className="form-group">
              <label htmlFor="spec-path">
                Spec File Path <span style={{ color: 'var(--color-red)' }}>*</span>
              </label>
              <input
                type="text"
                id="spec-path"
                name="specPath"
                className="form-input"
                placeholder="/root/ceph-specs/f.yml"
                value={formData.specPath}
                onChange={handleChange}
              />
            </div>
          )}
          
          {showDashboardCreds && (
            <div>
              <div className="form-divider"></div>
              <p style={{ color: 'var(--color-text-secondary)', marginTop: 0 }}>
                Optional: Set custom dashboard credentials.
              </p>
              <div className="form-group">
                <label htmlFor="dashboard-user">Dashboard Admin User</label>
                <input
                  type="text"
                  id="dashboard-user"
                  name="dashUser"
                  className="form-input"
                  placeholder="cephadmin (default)"
                  value={formData.dashUser}
                  onChange={handleChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="dashboard-pass">Dashboard Admin Password</label>
                <div className="password-wrapper">
                  <input
                    type={showDashPass ? 'text' : 'password'}
                    id="dashboard-pass"
                    name="dashPass"
                    className="form-input"
                    autoComplete="off"
                    value={formData.dashPass}
                    onChange={handleChange}
                  />
                  <span
                    className="password-toggle"
                    onClick={() => setShowDashPass(!showDashPass)}
                  >
                    {showDashPass ? 'Hide' : 'Show'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
        
        <div className="widget-footer">
          <button
            className="btn btn-secondary"
            onClick={onBack}
            disabled={isTaskRunning}
          >
            Back
          </button>
          <button
            className="btn"
            onClick={handleSubmit}
            disabled={isTaskRunning}
          >
            {isTaskRunning ? 'Running...' : 'Run Task'}
          </button>
        </div>
      </div>
    </>
  );
};

export default ConfigForm;
