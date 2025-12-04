#!/bin/bash
#
# overview-all-clusters.sh
#
# This script is now a backend collector. It fetches data from all
# clusters and pipes the final JSON array into a Redis key.

set -e
set -o pipefail

# --- Constants ---
readonly INVENTORY_FILE="/root/.ceph-hub-inventory"
readonly OVERVIEW_SCRIPT_PATH="/usr/local/bin/overview-ceph-cluster.sh"
readonly REDIS_KEY="ceph-hub:cache:all-clusters"
readonly LOCK_FILE="/tmp/ceph-hub-cache.lock"
readonly REDIS_CONTAINER_NAME="ceph-hub-redis" # The name of your container

# --- Helper Function ---
log_error() {
    echo "Error: $1" >&2
    exit 1
}

# --- Data Generation Function ---
generate_cache_data() {
    if [ ! -f "$INVENTORY_FILE" ]; then
        echo "[]" > "$CACHE_FILE"
        return
    fi
    if ! command -v jq &> /dev/null; then
        log_error "jq is not installed."
    fi
    if ! podman container exists "$REDIS_CONTAINER_NAME"; then
        log_error "Redis container '$REDIS_CONTAINER_NAME' is not running."
    fi

    run_overviews() {
        local cluster_list
        cluster_list=$(grep -vE "^#|^$" "$INVENTORY_FILE" 2>/dev/null | cut -d'=' -f1 || true)

        for cluster in $cluster_list; do
            echo "Fetching data for $cluster..." >&2
            "$OVERVIEW_SCRIPT_PATH" "$cluster" | jq --arg name "$cluster" '. + {cluster_name: $name}' || \
            echo "{\"cluster_name\": \"$cluster\", \"summary\": null, \"pools\": null, \"osds\": null, \"hosts\": null, \"services\": null, \"images\": null, \"health\": null, \"fs\": null, \"rgw\": null}"
        done
    }

    echo "Starting data collection..." >&2
    
    #
    # --- FIX: Use stdin to avoid "Argument list too long" error ---
    # The JSON data can be very large, so we pipe it through stdin
    # instead of passing as command argument
    #
    # --- ATOMIC UPDATE: Write to temp key first, then rename ---
    # This ensures old data remains available until new data is ready
    #
    
    JSON_ARRAY=$(run_overviews | jq -s)
    
    # Write to temporary key first
    TEMP_KEY="${REDIS_KEY}:temp:$$"
    echo "$JSON_ARRAY" | podman exec -i "$REDIS_CONTAINER_NAME" redis-cli -x SET "$TEMP_KEY"
    
    # Atomically rename temp key to main key (overwrites old data only after new data is written)
    podman exec "$REDIS_CONTAINER_NAME" redis-cli RENAME "$TEMP_KEY" "$REDIS_KEY"
    
    # Set expiry on the main key
    podman exec "$REDIS_CONTAINER_NAME" redis-cli EXPIRE "$REDIS_KEY" 60

    echo "Cache updated successfully (atomic)." >&2
}

# --- Main Caching Logic ---
(
    flock 200
    echo "Cache lock acquired. Running collector." >&2
    generate_cache_data
) 200>"$LOCK_FILE"