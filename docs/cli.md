# CLI Reference

Ceph Hub provides a powerful command-line interface `ceph-hub` that exposes most of the platform's functionality. This is installed to `/usr/local/bin/ceph-hub` during setup.

## Basic Usage

```bash
ceph-hub [COMMAND] [OPTIONS]
```

## Commands

### `create`
Create a new Ceph cluster.

```bash
ceph-hub create <CLUSTER_NAME> <IP_ADDRESSES...>
```

*   **Options**:
    *   `HUB_CEPH_VERSION`: Set specific Ceph version (default: latest).
    *   `HUB_DASHBOARD_USER`: Admin username for the new cluster.
    *   `HUB_DASHBOARD_PASS`: Admin password.

### `import`
Import an existing running Ceph cluster into Ceph Hub.

```bash
ceph-hub import <CLUSTER_NAME> <MONITOR_IP>
```

### `list`
List all managed clusters and their status.

```bash
ceph-hub list
```

### `delete`
Delete a cluster.

```bash
ceph-hub delete <CLUSTER_NAME> [--clean-disks]
```

*   **--clean-disks**: **[DANGEROUS]** Wipes all data from OSD disks on the target nodes to prepare them for redeployment.

### `shell`
Open a shell on a remote cluster node.

```bash
ceph-hub shell <CLUSTER_NAME>
```

### `fix-auth`
Update stored credentials for a cluster if they have changed.

```bash
ceph-hub fix-auth <CLUSTER_NAME>
```

---

## Helper Scripts

These internal scripts are also available in `/usr/local/bin/` if you need lower-level control.

| Script | Description |
|---|---|
| `setup-ceph-host.sh` | Prepares a host (SSH keys, dependencies) for Ceph. |
| `deep-clean-disks.sh` | Aggressively wipes partitions and LVM data specific to Ceph. |
| `create-cluster-image.sh` | Captures the configuration of a cluster as an image. |
