#!/bin/bash
# This script just reads the entire cache for the main hub page
# by executing 'redis-cli GET' inside the podman container.
set -e
set -o pipefail

readonly REDIS_KEY="ceph-hub:cache:all-clusters"
readonly REDIS_CONTAINER_NAME="ceph-hub-redis"

# Get the data from the Redis key using podman exec
DATA=$(podman exec "$REDIS_CONTAINER_NAME" redis-cli GET "$REDIS_KEY")

if [ -z "$DATA" ]; then
    echo "[]"
else
    echo "$DATA"
fi