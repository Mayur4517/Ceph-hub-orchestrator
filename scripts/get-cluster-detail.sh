#!/bin/bash
# This script reads the cache and filters it for ONE cluster
# by executing 'redis-cli GET' inside the podman container.
set -e
set -o pipefail

CLUSTER_NAME=$1
if [ -z "$CLUSTER_NAME" ]; then
    echo '{"error": "No cluster name provided."}' >&2
    exit 1
fi

readonly REDIS_KEY="ceph-hub:cache:all-clusters"
readonly REDIS_CONTAINER_NAME="ceph-hub-redis"

DATA=$(podman exec "$REDIS_CONTAINER_NAME" redis-cli GET "$REDIS_KEY")

if [ -z "$DATA" ]; then
    echo "{}" # Return empty object
else
    # Use jq to find the specific cluster in the JSON array
    echo "$DATA" | jq '.[] | select(.cluster_name == "'$CLUSTER_NAME'")'
fi