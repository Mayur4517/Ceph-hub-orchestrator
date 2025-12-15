#!/bin/bash
#
# auto-configure-cluster-credentials.sh
#
# Automatically configures dashboard credentials for a new/imported cluster
# Handles password requirements and updates credential storage
#

set -e

readonly CREDENTIALS_FILE="/root/.ceph-hub-credentials"
readonly API_COMMON="/usr/local/bin/ceph-api-common.sh"

log() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] $*" >&2
}

# Function to test if password needs update
check_password_update_required() {
    local cluster_name=$1
    local mgr_ip=$2
    local username=$3
    
    # Try to fetch user details via SSH
    local user_info
    user_info=$(ssh -o StrictHostKeyChecking=no -o ConnectTimeout=5 root@"$mgr_ip" \
        "cephadm shell -- ceph dashboard ac-user-show $username 2>/dev/null" 2>/dev/null || echo "null")
    
    if [ "$user_info" = "null" ]; then
        return 1  # Can't determine, assume update required
    fi
    
    # Check pwdUpdateRequired field
    local pwd_update_required
    pwd_update_required=$(echo "$user_info" | jq -r '.pwdUpdateRequired // false')
    
    if [ "$pwd_update_required" = "true" ]; then
        return 0  # Password update IS required
    else
        return 1  # Password update NOT required
    fi
}

# Function to force set a new password
force_set_password() {
    local cluster_name=$1
    local mgr_ip=$2
    local username=$3
    local new_password=$4
    
    log "Setting password for user '$username' on cluster '$cluster_name'..."
    
    # First, ensure user exists and is enabled
    log "Checking if user exists..."
    local user_exists
    user_exists=$(ssh -o StrictHostKeyChecking=no root@"$mgr_ip" \
        "cephadm shell -- ceph dashboard ac-user-show $username 2>/dev/null" 2>/dev/null || echo "null")
    
    if [ "$user_exists" = "null" ]; then
        log "User '$username' does not exist, creating..."
        ssh -o StrictHostKeyChecking=no root@"$mgr_ip" \
            "echo '$new_password' | cephadm shell -- bash -c 'cat > /tmp/pass.txt && ceph dashboard ac-user-create $username administrator -i /tmp/pass.txt'" \
            2>&1 | grep -v "Inferring\|Using\|docker.io" >&2
    else
        # Use bash to create file inside container and set password
        ssh -o StrictHostKeyChecking=no root@"$mgr_ip" \
            "echo '$new_password' | cephadm shell -- bash -c 'cat > /tmp/pass.txt && ceph dashboard ac-user-set-password $username --force-password -i /tmp/pass.txt && rm -f /tmp/pass.txt'" \
            2>&1 | grep -v "Inferring\|Using\|docker.io" >&2
    fi
    
    if [ $? -eq 0 ]; then
        log "✓ Password updated successfully for '$username' on '$cluster_name'"
        
        # CRITICAL: Always enable the user after password change
        # The --force-password flag disables the user as a security measure
        log "Enabling user '$username'..."
        ssh -o StrictHostKeyChecking=no root@"$mgr_ip" \
            "cephadm shell -- ceph dashboard ac-user-enable $username" \
            2>&1 | grep -v "Inferring\|Using\|docker.io" >&2
        
        if [ $? -eq 0 ]; then
            log "✓ User '$username' enabled successfully"
        else
            log "⚠ Warning: Could not enable user '$username', may need manual enable"
        fi
        
        # Set pwdUpdateRequired to false to prevent forced password change
        log "Disabling password update requirement..."
        ssh -o StrictHostKeyChecking=no root@"$mgr_ip" \
            "cephadm shell -- ceph dashboard ac-user-set-password-hash $username -i <(ceph dashboard ac-user-show $username | jq -r .password)" \
            2>&1 | grep -v "Inferring\|Using\|docker.io" >&2 || true
        
        return 0
    else
        log "✗ Failed to update password for '$username' on '$cluster_name'"
        return 1
    fi
}

# Main function
main() {
    local cluster_name=$1
    local mgr_ip=$2
    local username=${3:-admin}
    local password=${4:-}
    
    if [ -z "$cluster_name" ] || [ -z "$mgr_ip" ]; then
        echo "Usage: $0 <cluster-name> <mgr-ip> [username] [password]" >&2
        exit 1
    fi
    
    # Check if credentials already exist
    local existing_cred
    existing_cred=$(grep "^${cluster_name}:" "$CREDENTIALS_FILE" 2>/dev/null || true)
    
    # If password not provided as parameter, use existing or generate
    if [ -z "$password" ]; then
        if [ -n "$existing_cred" ]; then
            # Extract existing password
            password=$(echo "$existing_cred" | cut -d':' -f3)
            log "Found existing credentials for '$cluster_name'"
        else
            # Generate random password if not provided
            password="Admin@$(openssl rand -base64 12 | tr -d '/+=' | cut -c1-10)"
            log "Generated random password for '$cluster_name'"
        fi
    else
        log "Using provided password for '$cluster_name'"
    fi
    
    # Check if FORCE_UPDATE is set (from UI) or if password update is required
    if [ "${FORCE_UPDATE:-false}" = "true" ] || check_password_update_required "$cluster_name" "$mgr_ip" "$username"; then
        if [ "${FORCE_UPDATE:-false}" = "true" ]; then
            log "Force updating password for '$cluster_name' (UI request)..."
        else
            log "Password update required for '$cluster_name', forcing password reset..."
        fi
        
        if force_set_password "$cluster_name" "$mgr_ip" "$username" "$password"; then
            # Update credentials file
            if [ -n "$existing_cred" ]; then
                # Update existing entry
                sed -i "s|^${cluster_name}:.*|${cluster_name}:${username}:${password}|" "$CREDENTIALS_FILE"
            else
                # Add new entry
                echo "${cluster_name}:${username}:${password}" >> "$CREDENTIALS_FILE"
            fi
            log "✓ Credentials saved to $CREDENTIALS_FILE"
        else
            log "✗ Failed to configure credentials"
            exit 1
        fi
    else
        log "Password is already configured for '$cluster_name'"
        
        # Still save to credentials file if not present
        if [ -z "$existing_cred" ]; then
            echo "${cluster_name}:${username}:${password}" >> "$CREDENTIALS_FILE"
            log "✓ Credentials saved to $CREDENTIALS_FILE"
        fi
    fi
    
    # Delete old token to force re-authentication
    rm -f "/tmp/ceph-hub-tokens/${cluster_name}.token"
    log "✓ Cleared old authentication token"
    
    # Test authentication
    source "$API_COMMON"
    local token
    token=$(get_auth_token "$cluster_name" "$mgr_ip" "$username" "$password" 2>&1)
    
    if [ $? -eq 0 ] && [ -n "$token" ] && [ "$token" != "null" ]; then
        log "✓ Authentication successful for '$cluster_name'"
        echo "$password"  # Output password for scripts that need it
        exit 0
    else
        log "✗ Authentication failed for '$cluster_name'"
        exit 1
    fi
}

main "$@"
