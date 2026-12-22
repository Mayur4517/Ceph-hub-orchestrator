#!/bin/bash
CACHE_READ_TOKEN=$(sed -n 's/^CACHE_READ_TOKEN=//p' /etc/ceph-hub/backend.env) || exit 1

# Simple cache updater that uses the backend API

REDIS_CONTAINER="ceph-hub-redis"
REDIS_KEY="ceph-hub:cache:all-clusters"
BACKEND_URL="http://localhost:4000/api/overview-all"

# Fetch data from backend
DATA=$(curl -fsS -H "Authorization: Bearer $CACHE_READ_TOKEN" --connect-timeout 10 "$BACKEND_URL" 2>/dev/null)

if [ $? -eq 0 ] && [ -n "$DATA" ]; then
    # Write to Redis
    echo "$DATA" | podman exec -i "$REDIS_CONTAINER" redis-cli -x SET "$REDIS_KEY" >/dev/null 2>&1
    if [ $? -eq 0 ]; then
        echo "[$(date '+%Y-%m-%d %H:%M:%S')] Cache updated successfully"
        exit 0
    else
        echo "[$(date '+%Y-%m-%d %H:%M:%S')] Failed to write to Redis" >&2
        exit 1
    fi
else
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] Failed to fetch data from backend" >&2
    exit 1
fi
