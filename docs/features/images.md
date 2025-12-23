# Cluster Images

Cluster Images are a powerful feature in Ceph Hub that allows you to template your infrastructure. Think of them like Docker images or VM templates, but for entire bare-metal Ceph clusters.

## Concept

A Cluster Image encapsulates:
*   **Version**: Ceph version (e.g., Quincy 17.2.6).
*   **Topology**: Number of MONs, MGRs, and OSD/Device mappings.
*   **Configuration**: `ceph.conf` settings using the Config database.

## Using Images

### Creating an Image
1.  **From Scratch**: Design a topology in the UI and save it as an image.
2.  **From Spec File**: Import a standard `cluster.yaml` specification file.
3.  **From Existing**: Feature coming soon - Snapshot a running cluster.

### Deploying from Image
Using an image dramatically speeds up deployment because you don't need to make architectural decisions every time.

1.  Select an Image from the library.
2.  Click **Deploy**.
3.  Map physical hosts to the image's roles.
    *   *Image asks for "3x Monitor Nodes"* -> *You select 3 IPs*.
4.  Launch!

## Specification Files

Under the hood, images are stored as standard Ceph orchestrator specification YAMLs.

```yaml
service_type: mon
placement:
  hosts:
    - host1
    - host2
    - host3
---
service_type: osd
service_id: default_drive_group
placement:
  host_pattern: '*'
data_devices:
  paths:
    - /dev/sdb
```
