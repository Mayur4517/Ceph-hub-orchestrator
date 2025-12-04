#!/bin/bash

# ceph-api-common.sh
# Common functions for Ceph REST API interaction

# Global variables for token storage
TOKEN_DIR="/tmp/ceph-hub-tokens"
mkdir -p "$TOKEN_DIR"

# Function to get auth token
# Usage: get_auth_token <cluster_name> <mgr_ip> <username> <password>
get_auth_token() {
    local cluster_name=$1
    local mgr_ip=$2
    local username=$3
    local password=$4
    local token_file="${TOKEN_DIR}/${cluster_name}.token"

    # Check if we have a valid token (file exists and is less than 7 hours old)
    if [ -f "$token_file" ]; then
        local file_age
        file_age=$(($(date +%s) - $(stat -c %Y "$token_file")))
        if [ "$file_age" -lt 25200 ]; then
            cat "$token_file"
            return 0
        fi
    fi

    # Request new token
    local response
    # Using -k to allow self-signed certificates
    response=$(curl -s -k -X POST "https://${mgr_ip}:8443/api/auth" \
        -H "Content-Type: application/json" \
        -H "Accept: application/vnd.ceph.api.v1.0+json" \
        -d "{\"username\": \"$username\", \"password\": \"$password\"}")

    # Extract token
    local token
    token=$(echo "$response" | jq -r .token)

    if [ "$token" == "null" ] || [ -z "$token" ]; then
        # Try to extract error message
        local error_msg
        error_msg=$(echo "$response" | jq -r .detail 2>/dev/null)
        echo "Error: Failed to authenticate with cluster $cluster_name at $mgr_ip. Detail: $error_msg" >&2
        return 1
    fi

    echo "$token" > "$token_file"
    echo "$token"
}

# Function to make API request with version detection
# Usage: api_request <cluster_name> <mgr_ip> <endpoint> <token>
api_request() {
    local cluster_name=$1
    local mgr_ip=$2
    local endpoint=$3
    local token=$4
    local api_version="v1.0"
    
    # Determine API version based on endpoint
    case "$endpoint" in
        */service*)
            api_version="v2.0"
            ;;
        */block/image*)
            api_version="v2.0"
            ;;
        */osd*)
            api_version="v1.1"
            ;;
        */host*)
            api_version="v1.3"
            ;;
        *)
            api_version="v1.0"
            ;;
    esac

    curl -s -k -H "Authorization: Bearer $token" \
        -H "Accept: application/vnd.ceph.api.${api_version}+json" \
        "https://${mgr_ip}:8443${endpoint}"
}
