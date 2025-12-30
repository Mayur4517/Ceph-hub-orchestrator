#!/bin/bash

# fix-ceph-admin-user.sh
# Script to fix disabled Ceph dashboard admin user

set -e

CLUSTER_NAME=$1
MGR_IP=$2
USERNAME=${3:-admin}

if [ -z "$CLUSTER_NAME" ] || [ -z "$MGR_IP" ]; then
    echo "Usage: $0 <cluster_name> <mgr_ip> [username]"
    echo ""
    echo "This script will:"
    echo "  1. Check if the admin user is disabled"
    echo "  2. Enable the admin user if disabled"
    echo "  3. Reset the password to 'admin'"
    echo ""
    echo "Example: $0 Cluster_01 192.168.1.100"
    exit 1
fi

echo "========================================="
echo "Ceph Dashboard Admin User Fix"
echo "========================================="
echo "Cluster: $CLUSTER_NAME"
echo "Manager IP: $MGR_IP"
echo "Username: $USERNAME"
echo ""

# Use SSH to connect to the Ceph manager node and run commands
echo "Connecting to Ceph manager node..."

# Check if admin user exists and is disabled
echo "1. Checking admin user status..."
ssh root@${MGR_IP} "ceph dashboard ac-user-show ${USERNAME}" 2>&1 || {
    echo "Error: Unable to fetch user details. The user might not exist."
    echo "Creating admin user..."
    ssh root@${MGR_IP} "ceph dashboard ac-user-create ${USERNAME} -i /dev/stdin --force-password" <<< "admin"
}

# Enable the admin user
echo ""
echo "2. Enabling admin user..."
ssh root@${MGR_IP} "ceph dashboard ac-user-enable ${USERNAME}"

# Set admin role
echo ""
echo "3. Setting administrator role..."
ssh root@${MGR_IP} "ceph dashboard ac-user-set-roles ${USERNAME} administrator"

# Reset password
echo ""
echo "4. Resetting password to 'admin'..."
ssh root@${MGR_IP} "ceph dashboard ac-user-set-password ${USERNAME} -i /dev/stdin --force-password" <<< "admin"

echo ""
echo "========================================="
echo "✓ Admin user has been fixed!"
echo "========================================="
echo ""
echo "You can now login to the Ceph Dashboard at:"
echo "  URL: https://${MGR_IP}:8443"
echo "  Username: ${USERNAME}"
echo "  Password: admin"
echo ""
echo "IMPORTANT: Please change the password after logging in!"
