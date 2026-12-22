#!/bin/bash

# fix-cluster-connectivity.sh
# Fix Ceph Hub cluster connectivity and credentials

set -e

CLUSTER_NAME=${1:-"Single_cluster"}
MGR_IP=$2

if [ -z "$MGR_IP" ]; then
    echo "Usage: $0 [cluster_name] <manager_ip>"
    echo ""
    echo "This script will:"
    echo "  1. Update cluster configuration with correct IPs"
    echo "  2. Sync Ceph dashboard credentials"
    echo "  3. Test connectivity"
    echo "  4. Update cache"
    echo ""
    echo "Example: $0 Single_cluster 192.168.1.100"
    exit 1
fi

echo "========================================="
echo "Fixing Ceph Hub Cluster Connectivity"
echo "========================================="
echo "Cluster: $CLUSTER_NAME"
echo "Manager IP: $MGR_IP"
echo ""

# Get cluster ID
CLUSTER_ID=$(sudo -u postgres psql -d ceph_hub -t -c "SELECT id FROM clusters WHERE name = '$CLUSTER_NAME';" | xargs)

if [ -z "$CLUSTER_ID" ]; then
    echo "Error: Cluster '$CLUSTER_NAME' not found in database"
    exit 1
fi

echo "Cluster ID: $CLUSTER_ID"
echo ""

# Update cluster IPs in database
echo "1. Updating cluster configuration..."
sudo -u postgres psql -d ceph_hub -c "
UPDATE clusters 
SET gateway_ip = '$MGR_IP',
    mon_ip = '$MGR_IP',
    gateway_port = 8443
WHERE name = '$CLUSTER_NAME';
"

echo "✓ Cluster IPs updated"
echo ""

# Test connectivity to Ceph dashboard
echo "2. Testing connectivity to Ceph dashboard..."
if curl -s -o /dev/null -w "%{http_code}" "https://${MGR_IP}:8443" | grep -q "200\|401"; then
    echo "✓ Ceph dashboard is reachable at https://${MGR_IP}:8443"
else
    echo "✗ Warning: Cannot reach Ceph dashboard at https://${MGR_IP}:8443"
    echo "  Make sure:"
    echo "  - The Ceph dashboard is running"
    echo "  - Port 8443 is accessible"
    echo "  - IP address is correct"
fi
echo ""

# Get authentication token
echo "3. Getting authentication token..."
TOKEN_RESPONSE=$(curl -s -X POST "https://${MGR_IP}:8443/api/auth" \
    -H "Content-Type: application/json" \
    -H "Accept: application/vnd.ceph.api.v1.0+json" \
    -d '{"username": "admin", "password": "admin"}' 2>&1)

if echo "$TOKEN_RESPONSE" | grep -q "token"; then
    echo "✓ Successfully authenticated with Ceph dashboard"
    
    # Extract and cache token
    TOKEN=$(echo "$TOKEN_RESPONSE" | python3 -c "import sys, json; print(json.load(sys.stdin).get('token', ''))" 2>/dev/null || echo "")
    
    if [ -n "$TOKEN" ] && [ "$TOKEN" != "None" ]; then
        mkdir -p /var/lib/ceph-hub/tokens
        echo "$TOKEN" > "/var/lib/ceph-hub/tokens/${CLUSTER_NAME}.token"
        echo "✓ Token cached"
    fi
else
    echo "✗ Authentication failed!"
    echo "Response: $TOKEN_RESPONSE"
    echo ""
    echo "Please verify:"
    echo "  - Admin user is enabled: ceph dashboard ac-user-show admin"
    echo "  - Password is set to 'admin'"
    echo "  - Dashboard is accessible"
    exit 1
fi
echo ""

# Update cluster cache
echo "4. Updating cluster cache..."
if [ -f "/root/ceph-hub/scripts/update-ceph-hub-cache.sh" ]; then
    /root/ceph-hub/scripts/update-ceph-hub-cache.sh || echo "Cache update returned non-zero exit code"
else
    echo "✗ Cache update script not found"
fi
echo ""

# Verify cluster status
echo "5. Verifying cluster status in database..."
sudo -u postgres psql -d ceph_hub -c "SELECT name, gateway_ip, gateway_port, status FROM clusters WHERE name = '$CLUSTER_NAME';"

echo ""
echo "========================================="
echo "✓ Cluster connectivity fixed!"
echo "========================================="
echo ""
echo "Next steps:"
echo "1. Restart the Ceph Hub backend:"
echo "   cd /root/ceph-hub/backend && pm2 restart index"
echo ""
echo "2. Access Ceph Hub at: http://localhost:3000"
echo ""
echo "3. The cluster should now show as 'Online'"
echo ""
