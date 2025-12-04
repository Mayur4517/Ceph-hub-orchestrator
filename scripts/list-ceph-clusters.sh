#!/bin/bash
#
# list-ceph-clusters.sh
#
# Reads the master JSON cache from Redis and formats it
# into a human-readable table for the CLI.

# --- Exit on error ---
set -e
set -o pipefail

# --- Constants ---
readonly REDIS_KEY="ceph-hub:cache:all-clusters"
readonly REDIS_CONTAINER_NAME="ceph-hub-redis"

# --- Helper Function ---
log_error() {
    echo "Error: $1" >&2
    exit 1
}

# --- Main Function ---
main() {
    if ! command -v jq &> /dev/null; then
        log_error "jq is not installed. Please run: sudo apt install -y jq"
    fi
    if ! podman ps --filter "name=$REDIS_CONTAINER_NAME" --filter "status=running" --format "{{.ID}}" | grep -q .; then
        log_error "Redis container '$REDIS_CONTAINER_NAME' is not running."
    fi

    # --- [1] Get the cached data from Redis ---
    local cached_data
    cached_data=$(podman exec "$REDIS_CONTAINER_NAME" redis-cli GET "$REDIS_KEY")

    if [ -z "$cached_data" ] || [ "$cached_data" == "[]" ]; then
        echo "CLUSTER         | STATUS     | HEALTH"
        echo "---------------------------------------------------"
        echo "No clusters found in cache. Waiting for collector service..."
        exit 0
    fi

    # --- [2] Print header ---
    printf "%-15s | %-10s | %-10s\n" "CLUSTER" "STATUS" "HEALTH"
    echo "---------------------------------------------------"

    # Use REST API data structure: .summary.health_status
    echo "$cached_data" | jq -r '
      .[] | 
      [
        .cluster_name,
        (.summary.health_status // "OFFLINE"),
        (if .summary.health_status == null then "OFFLINE" else "Running" end)
      ] | @tsv
    ' | awk -F'\t' '{ printf "%-15s | %-10s | %s\n", $1, $3, $2 }'
}

# --- Run the main function ---
main "$@"