const operations = [
  {
    id: 'create',
    title: 'Create Cluster',
    description: 'Bootstrap a new cluster on one or more hosts.'
  },
  {
    id: 'create-from-spec',
    title: 'Create from Spec',
    description: 'Deploy from a YAML specification file.'
  },
  {
    id: 'import-cluster',
    title: 'Import Cluster',
    description: 'Add an existing, running cluster to hub management.'
  },
  {
    id: 'add-host',
    title: 'Add Host',
    description: 'Add a new host to an existing cluster.'
  },
  {
    id: 'setup-host',
    title: 'Setup Host Only',
    description: 'Prepare a host by installing `cephadm` (does not create a cluster).'
  }
];

const OperationSelector = ({ selectedOperation, onSelect, onNext, isTaskRunning }) => {
  return (
    <>
      <div className="wizard-step active">
        <div className="widget-header">
          <h2 className="widget-title">1. Select Operation</h2>
        </div>
        <div className="widget-body">
          <ul className="op-list">
            {operations.map((op) => (
              <li
                key={op.id}
                className="op-list-item"
                onClick={() => !isTaskRunning && onSelect(op.id)}
              >
                <input
                  type="radio"
                  name="operation"
                  id={`op-${op.id}`}
                  checked={selectedOperation === op.id}
                  onChange={() => !isTaskRunning && onSelect(op.id)}
                  disabled={isTaskRunning}
                />
                <label htmlFor={`op-${op.id}`} className="op-list-label">
                  <h3 className="op-list-title">{op.title}</h3>
                  <p className="op-list-desc">{op.description}</p>
                </label>
              </li>
            ))}
          </ul>
        </div>
        <div className="widget-footer" style={{ justifyContent: 'flex-end' }}>
          <button
            className="btn"
            onClick={onNext}
            disabled={!selectedOperation}
          >
            Next
          </button>
        </div>
      </div>
    </>
  );
};

export default OperationSelector;
