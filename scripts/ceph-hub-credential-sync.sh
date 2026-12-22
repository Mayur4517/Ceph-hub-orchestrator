#!/usr/bin/env bash
set -euo pipefail
# ceph-hub-credential-sync.sh
# Scans and synchronizes Ceph Hub credentials and per-cluster metadata.
# Usage: ceph-hub-credential-sync.sh <command> [args]
# Commands:
#   help                      Show this help
#   scan [--fix] [--dry-run]  Scan all clusters for mismatches; with --fix will sync metadata to credentials
#   set <cluster> <user> <pass> [--verify]
#                             Atomically set cluster credential in /root/.ceph-hub-credentials and metadata
#   verify <cluster>          Verify auth for cluster using metadata/api_endpoint

CREDS_FILE="/root/.ceph-hub-credentials"
TOKEN_DIR="/var/lib/ceph-hub/tokens"
METADATA_PREFIX="/root/.ceph-hub-"
METADATA_SUFFIX='-metadata.json'

timestamp() { date +%Y%m%d%H%M%S; }

err() { echo "ERROR: $*" >&2; }
info() { echo "INFO: $*"; }

backup_file() {
  local f="$1"
  if [ -f "$f" ]; then
    cp -p "$f" "${f}.bak.$(timestamp)"
    info "Backed up $f -> ${f}.bak.$(timestamp)"
  fi
}

get_cred_entry() {
  local cluster="$1"
  if [ -f "$CREDS_FILE" ]; then
    grep -E "^${cluster}:" "$CREDS_FILE" || true
  fi
}

set_cred_entry() {
  local cluster="$1" user="$2" pass="$3"
  local tmp="${CREDS_FILE}.tmp.$$"
  touch "$CREDS_FILE"
  awk -F":" -v c="$cluster" -v u="$user" -v p="$pass" '
    BEGIN{OFS=FS}
    $1==c {print c, u, p; found=1; next}
    {print}
    END{if(!found) print c, u, p}
  ' "$CREDS_FILE" > "$tmp"
  mv "$tmp" "$CREDS_FILE"
  info "Updated credentials file: $CREDS_FILE (set $cluster)"
}

update_metadata() {
  local cluster="$1" user="$2" pass="$3"
  local meta_file="${METADATA_PREFIX}${cluster}${METADATA_SUFFIX}"
  if [ ! -f "$meta_file" ]; then
    info "Metadata file $meta_file not found. Creating new metadata skeleton."
    jq -n --arg u "$user" --arg p "$pass" '{api_username:$u, api_password:$p}' > "$meta_file"
    return
  fi
  # Use jq to set api_username and api_password if present, or add them
  tmp_meta="${meta_file}.tmp.$$"
  jq --arg u "$user" --arg p "$pass" '.api_username=$u | .api_password=$p' "$meta_file" > "$tmp_meta"
  mv "$tmp_meta" "$meta_file"
  info "Updated metadata: $meta_file"
}

clear_token() {
  local cluster="$1"
  local token_file="$TOKEN_DIR/${cluster}.token"
  if [ -f "$token_file" ]; then
    rm -f "$token_file"
    info "Removed token cache $token_file"
  fi
}

extract_host_from_endpoint() {
  local endpoint="$1"
  # strip protocol and port/path -> host
  echo "$endpoint" | sed -E 's|https?://([^/:]+).*|\1|' || true
}

verify_auth() {
  local cluster="$1"
  local meta_file="${METADATA_PREFIX}${cluster}${METADATA_SUFFIX}"
  if [ ! -f "$meta_file" ]; then
    err "No metadata for cluster $cluster ($meta_file missing)"
    return 2
  fi
  local api_endpoint
  api_endpoint=$(jq -r '.api_endpoint // .dashboard_endpoint // empty' "$meta_file" 2>/dev/null || true)
  if [ -z "$api_endpoint" ] || [ "$api_endpoint" == "null" ]; then
    err "No api_endpoint or dashboard_endpoint found in $meta_file; cannot verify"
    return 2
  fi
  local user pass
  user=$(jq -r '.api_username // .api_user // empty' "$meta_file" 2>/dev/null || true)
  pass=$(jq -r '.api_password // .api_pass // empty' "$meta_file" 2>/dev/null || true)
  if [ -z "$user" ] || [ -z "$pass" ]; then
    err "api_username/api_password missing in $meta_file"
    return 2
  fi
  local host
  host=$(extract_host_from_endpoint "$api_endpoint")
  if [ -z "$host" ]; then
    err "Failed to extract host from $api_endpoint"
    return 2
  fi
  info "Verifying auth to $host for cluster $cluster as $user"
  local resp
  resp=$(curl -s -S -X POST "https://${host}:8443/api/auth" -H 'Content-Type: application/json' -d "{\"username\":\"${user}\",\"password\":\"${pass}\"}") || true
  # Try a few token keys
  local token
  token=$(echo "$resp" | jq -r '.token // .access_token // .token.value // empty' 2>/dev/null || true)
  if [ -n "$token" ]; then
    info "Authentication OK (received token for $cluster)"
    return 0
  else
    err "Authentication FAILED for $cluster. Response: $resp"
    return 1
  fi
}

cmd_help() {
  sed -n '1,200p' "$0" | sed -n '1,120p'
}

cmd_set() {
  local cluster="$1" user="$2" pass="$3"
  local verify_flag=${4:-}
  [ -f "$CREDS_FILE" ] || touch "$CREDS_FILE"
  backup_file "$CREDS_FILE"
  backup_file "${METADATA_PREFIX}${cluster}${METADATA_SUFFIX}"
  set_cred_entry "$cluster" "$user" "$pass"
  update_metadata "$cluster" "$user" "$pass"
  clear_token "$cluster"
  if [ "$verify_flag" = "--verify" ]; then
    verify_auth "$cluster"
    return $?
  fi
}

cmd_scan() {
  local fix=false dryrun=false
  while [ $# -gt 0 ]; do
    case "$1" in
      --fix) fix=true; shift;;
      --dry-run) dryrun=true; shift;;
      *) shift;;
    esac
  done
  # Build set of cluster names from creds file and metadata files
  declare -A clusters
  if [ -f "$CREDS_FILE" ]; then
    while IFS= read -r line; do
      cluster=$(echo "$line" | awk -F: '{print $1}')
      [ -n "$cluster" ] && clusters["$cluster"]=1
    done < "$CREDS_FILE"
  fi
  for f in ${METADATA_PREFIX}*${METADATA_SUFFIX}; do
    [ -f "$f" ] || continue
    name=$(basename "$f" "${METADATA_SUFFIX}")
    name=${name#${METADATA_PREFIX}}
    clusters["$name"]=1
  done

  printf "%-20s %-12s %-12s %-8s %-8s\n" "CLUSTER" "CREDS_USER" "META_USER" "MATCH" "AUTH"
  for c in "${!clusters[@]}"; do
    creds_line=$(get_cred_entry "$c" || true)
    creds_user=$(echo "$creds_line" | awk -F: '{print $2}' || true)
    meta_file="${METADATA_PREFIX}${c}${METADATA_SUFFIX}"
    meta_user=$( [ -f "$meta_file" ] && jq -r '.api_username // empty' "$meta_file" 2>/dev/null || true )
    match=no
    if [ -n "$creds_user" ] && [ -n "$meta_user" ] && [ "$creds_user" = "$meta_user" ]; then
      match=yes
    fi
    auth_status="-"
    if [ -f "$meta_file" ]; then
      if verify_auth "$c" >/dev/null 2>&1; then auth_status=OK; else auth_status=FAIL; fi
    fi
    printf "%-20s %-12s %-12s %-8s %-8s\n" "$c" "${creds_user:-}" "${meta_user:-}" "$match" "$auth_status"
    if [ "$fix" = true ]; then
      # default fix: sync metadata to credentials file if creds_user present
      if [ -n "$creds_user" ]; then
        if [ "$dryrun" = true ]; then
          info "DRY-RUN: Would set metadata for $c to user=$creds_user"
        else
          creds_pass=$(echo "$creds_line" | awk -F: '{print $3}')
          backup_file "$meta_file"
          update_metadata "$c" "$creds_user" "$creds_pass"
          clear_token "$c"
          info "Synced metadata for $c from credentials file"
        fi
      else
        info "No credentials entry for $c; skipping auto-fix"
      fi
    fi
  done
}

cmd_verify() {
  local cluster="$1"
  verify_auth "$cluster"
}

if [ $# -lt 1 ]; then
  cmd_help
  exit 1
fi

case "$1" in
  help|-h|--help) cmd_help; exit 0;;
  set) shift; if [ $# -lt 3 ]; then err "set requires <cluster> <user> <pass>"; exit 2; fi; cmd_set "$1" "$2" "$3" "${4:-}"; exit $?;;
  scan) shift; cmd_scan "$@"; exit $?;;
  verify) shift; if [ $# -lt 1 ]; then err "verify requires <cluster>"; exit 2; fi; cmd_verify "$1"; exit $?;;
  *) err "Unknown command: $1"; cmd_help; exit 2;;
esac
