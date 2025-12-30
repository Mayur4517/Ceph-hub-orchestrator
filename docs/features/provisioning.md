# Provisioning Clusters

Ceph Hub simplifies the complex process of deploying Ceph clusters (`cephadm`) into a guided wizard.

## The Provisioning Wizard

Access the wizard by clicking **Provisioning > New Cluster** in the sidebar.

### Step 1: Cluster Details
*   **Name**: Unique identifier for the cluster.
*   **Version**: Costomizes build docker image with Tentacle(20.2.0) with branding.
*   **Network**: Define the public and cluster networks (CIDR).

### Step 2: Host Selection
*   **Add Hosts**: Enter IP addresses of the nodes.
*   **Validation**: The system checks SSH connectivity and OS requirements immediately.

### Step 3: Service Placement
Define where key services run.
*   **Monitors (MON)**: 3-5 nodes recommended for quorum.
*   **Managers (MGR)**: Usually co-located with MONs.
*   **OSDs**: Select devices or use "All Available".

### Step 4: Metadata
*   **Tags**: Add environment tags (prod, dev, staging).
*   **Description**: Notes for other admins.

---

## Deployment Process

Once you click **Deploy**:

1.  **Host Preparation**:
    *   SSH keys are exchanged.
    *   System packages (`podman`, `lvm2`) are updated.
    *   Hostname resolution is configured.

2.  **Bootstrap**:
    *   The first node is bootstrapped with `cephadm`.
    *   The minimal cluster is formed.

3.  **Expansion**:
    *   Remaining hosts are added to the cluster.
    *   Services are deployed according to the spec.

4.  **Finalize**:
    *   Dashboard user is created.
    *   Cluster is added to the Hub inventory.
