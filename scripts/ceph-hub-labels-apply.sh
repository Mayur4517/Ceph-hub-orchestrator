#!/bin/bash
# ceph-hub-labels-apply.sh
# Wrapper to add labels to a host and optionally trigger service placement on that host.
# Intended to be copied to /usr/local/bin/ on the hub node and run with root privileges.
# Usage:
#   ceph-hub-labels-apply.sh <cluster> <hostname> <label1> [label2 ...] [--apply]
# By default this script *prints* the commands it would run (DRY-RUN). Pass --apply to actually execute them.

set -euo pipefail

if [ "$#" -lt 3 ]; then
  echo "Usage: $0 <cluster> <hostname> <label1> [label2 ...] [--apply]"
  exit 1
fi

APPLY=false
# collect args
ARGS=()
for a in "$@"; do
  if [ "$a" = "--apply" ]; then
    APPLY=true
  else
    ARGS+=("$a")
  fi
done

cluster=${ARGS[0]}
hostname=${ARGS[1]}
labels=(${ARGS[@]:2})

# mapping: label -> service spec (loadable from config)
# Default mapping is used when no config file exists. To override, create
# /etc/ceph-hub/label-service-mapping.conf with lines of the form:
#   label=service-spec
# Comments (#) and blank lines are allowed.
declare -A LABEL_SERVICE_MAP
MAP_CONF="/etc/ceph-hub/label-service-mapping.conf"
if [ -r "$MAP_CONF" ]; then
  # read key=value lines into associative array
  while IFS='=' read -r key val; do
    # strip whitespace
    key="$(echo "$key" | sed 's/[[:space:]]*//g')"
    val="$(echo "$val" | sed 's/[[:space:]]*//g')"
    [ -z "$key" ] && continue
    case "$key" in
      \#*) continue;;
    esac
    LABEL_SERVICE_MAP[$key]="$val"
  done < "$MAP_CONF"
else
  # opinionated safe defaults
  LABEL_SERVICE_MAP[rgw]="rgw"
  LABEL_SERVICE_MAP[grafana]="grafana"
  LABEL_SERVICE_MAP[prometheus]="prometheus"
  LABEL_SERVICE_MAP[osd]="osd.all-available-devices"
  LABEL_SERVICE_MAP[mgr]="mgr"
  LABEL_SERVICE_MAP[mon]="mon"
  LABEL_SERVICE_MAP[mds]="mds"
fi

# helper to run via ceph-hub router
run_ceph_hub() {
  cmd=("/usr/local/bin/ceph-hub" "$cluster" "$@")
  if [ "$APPLY" = true ]; then
    echo ">> Running: ${cmd[*]}"
    logger -t ceph-hub-labels-apply "RUN: ${cmd[*]}"
    "${cmd[@]}"
  else
    echo ">> DRY-RUN: ${cmd[*]}"
    logger -t ceph-hub-labels-apply "DRY-RUN: ${cmd[*]}"
  fi
}

# Add labels to host (ceph orch host label add ...)
# Note: Ceph's orch CLI may have differing subcommands depending on version. Adjust as needed.
for lbl in "${labels[@]}"; do
  # try a couple of possible label commands; prefer 'ceph orch host label add'
  echo "> Adding label '$lbl' to host '$hostname' in cluster '$cluster'"
  logger -t ceph-hub-labels-apply "Add label '$lbl' to host '$hostname' in cluster '$cluster' (apply=$APPLY)"
  if [ "$APPLY" = true ]; then
    # attempt common command; errors are caught but do not abort
    set +e
    /usr/local/bin/ceph-hub "$cluster" ceph orch host label add "$hostname" "$lbl"
    rc=$?
    if [ $rc -ne 0 ]; then
      echo "First attempt failed (ceph orch host label add). Trying alternative..."
      logger -t ceph-hub-labels-apply "First attempt failed for label-add $lbl on $hostname; trying alternative"
      /usr/local/bin/ceph-hub "$cluster" ceph orch host add-label "$hostname" "$lbl" || true
    fi
    set -e
  else
    echo ">> DRY-RUN: /usr/local/bin/ceph-hub $cluster ceph orch host label add $hostname $lbl"
  fi

  # If label maps to service, attempt to place that service on this host
  svc=${LABEL_SERVICE_MAP[$lbl]:-}
  if [ -n "$svc" ]; then
    # Example placement: ceph orch apply <svc> --placement 'hosts=<hostname>'
    echo "> Triggering service placement for '$svc' on '$hostname' (label: $lbl)"
    logger -t ceph-hub-labels-apply "Trigger placement for service '$svc' on host '$hostname' (label=$lbl) (apply=$APPLY)"
    if [ "$APPLY" = true ]; then
      set +e
      /usr/local/bin/ceph-hub "$cluster" ceph orch apply "$svc" --placement "hosts=$hostname"
      set -e
    else
      echo ">> DRY-RUN: /usr/local/bin/ceph-hub $cluster ceph orch apply $svc --placement 'hosts=$hostname'"
    fi
  fi
done

echo "Done. (apply=${APPLY})"
logger -t ceph-hub-labels-apply "Done (apply=${APPLY})"
