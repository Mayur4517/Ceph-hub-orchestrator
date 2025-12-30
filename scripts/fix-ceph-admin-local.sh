#!/bin/bash

# fix-ceph-admin-local.sh
# Script to fix disabled Ceph dashboard admin user on local cephadm cluster

set -e

USERNAME=${1:-admin}

echo "========================================="
echo "Ceph Dashboard Admin User Fix (Local)"
echo "========================================="
echo "Username: $USERNAME"
echo ""

# Check if cephadm is available
if command -v cephadm &> /dev/null; then
    echo "Using cephadm shell..."
    CEPH_CMD="cephadm shell --"
elif command -v ceph &> /dev/null; then
    echo "Using ceph command directly..."
    CEPH_CMD="ceph"
else
    echo "Error: Neither 'ceph' nor 'cephadm' command found."
    echo "Please run this script on a Ceph node."
    exit 1
fi

# Check if admin user exists
echo "1. Checking admin user status..."
$CEPH_CMD ceph dashboard ac-user-show ${USERNAME} 2>&1 || {
    echo "Error: Unable to fetch user details. The user might not exist."
    echo "Creating admin user..."
    echo "admin" | $CEPH_CMD ceph dashboard ac-user-create ${USERNAME} -i - --force-password administrator
}

# Enable the admin user
echo ""
echo "2. Enabling admin user..."
$CEPH_CMD ceph dashboard ac-user-enable ${USERNAME}

# Set admin role
echo ""
echo "3. Setting administrator role..."
$CEPH_CMD ceph dashboard ac-user-set-roles ${USERNAME} administrator

# Reset password
echo ""
echo "4. Resetting password to 'admin'..."
echo "admin" | $CEPH_CMD ceph dashboard ac-user-set-password ${USERNAME} -i - --force-password

echo ""
echo "========================================="
echo "✓ Admin user has been fixed!"
echo "========================================="
echo ""
echo "You can now login to the Ceph Dashboard at:"
echo "  URL: https://<manager-ip>:8443"
echo "  Username: ${USERNAME}"
echo "  Password: admin"
echo ""
echo "IMPORTANT: Please change the password after logging in!"
