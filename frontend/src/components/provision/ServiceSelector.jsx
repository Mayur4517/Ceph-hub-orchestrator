import './ServiceSelector.css';

const ServiceSelector = ({ selectedServices = [], availableServices = [], onChange, disabled = false }) => {
  
  const toggleService = (service) => {
    if (disabled) return;
    
    if (selectedServices.includes(service)) {
      onChange(selectedServices.filter(s => s !== service));
    } else {
      onChange([...selectedServices, service]);
    }
  };

  // Service descriptions
  const serviceInfo = {
    'mon': 'Monitor - Cluster state tracking',
    'mgr': 'Manager - Cluster management',
    'osd': 'OSD - Object Storage Daemon',
    'mds': 'MDS - Metadata Server',
    'rgw': 'RGW - RADOS Gateway (S3/Swift)',
    'prometheus': 'Prometheus - Metrics collection',
    'alertmanager': 'Alert Manager - Alert handling',
    'grafana': 'Grafana - Monitoring dashboard',
    'crash': 'Crash - Crash dump collector',
    'node-exporter': 'Node Exporter - System metrics',
    'iscsi': 'iSCSI - Block storage gateway',
    '_admin': 'Admin - Administrative access'
  };

  return (
    <div className="service-selector">
      <div className="service-grid">
        {availableServices.map(service => {
          const isSelected = selectedServices.includes(service);
          const info = serviceInfo[service] || service;
          
          return (
            <label 
              key={service} 
              className={`service-checkbox ${isSelected ? 'selected' : ''} ${disabled ? 'disabled' : ''}`}
              title={info}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => toggleService(service)}
                disabled={disabled}
              />
              <div className="service-content">
                <span className="service-name">{service}</span>
              </div>
              <div className="checkmark">
                <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
};

export default ServiceSelector;
