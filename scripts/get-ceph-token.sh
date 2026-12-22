#!/bin/bash

# get-ceph-token.sh
# Helper script to get Ceph API authentication token

CLUSTER_NAME=$1
MGR_IP=$2
USERNAME=${3:-admin}
PASSWORD=${4:-admin}

TOKEN_DIR="/var/lib/ceph-hub/tokens"
mkdir -p "$TOKEN_DIR"
TOKEN_FILE="${TOKEN_DIR}/${CLUSTER_NAME}.token"

# Check if we have a valid cached token (less than 7 hours old)
if [ -f "$TOKEN_FILE" ]; then
    FILE_AGE=$(($(date +%s) - $(stat -c %Y "$TOKEN_FILE")))
    if [ "$FILE_AGE" -lt 25200 ]; then
        cat "$TOKEN_FILE"
        exit 0
    fi
fi

# Request new token
RESPONSE=$(curl -s -X POST "https://${MGR_IP}:8443/api/auth" \
    -H "Content-Type: application/json" \
    -H "Accept: application/vnd.ceph.api.v1.0+json" \
    -d "{\"username\": \"$USERNAME\", \"password\": \"$PASSWORD\"}" 2>&1)

# Extract token using jq or python
if command -v jq &> /dev/null; then
    TOKEN=$(echo "$RESPONSE" | jq -r .token 2>/dev/null)
else
    TOKEN=$(echo "$RESPONSE" | python3 -c "import sys, json; print(json.load(sys.stdin).get('token', ''))" 2>/dev/null)
fi

if [ "$TOKEN" == "null" ] || [ -z "$TOKEN" ] || [ "$TOKEN" == "None" ]; then
    echo "Error: Failed to authenticate with cluster $CLUSTER_NAME at $MGR_IP" >&2
    echo "Response: $RESPONSE" >&2
    exit 1
fi

# Cache token
echo "$TOKEN" > "$TOKEN_FILE"
echo "$TOKEN"
