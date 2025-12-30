#!/bin/bash

# diagnose-ceph-dashboard.sh
# Comprehensive Ceph Dashboard diagnostics and fixes

echo "========================================="
echo "Ceph Dashboard Diagnostics"
echo "========================================="
echo ""

echo "1. Checking dashboard service status..."
ceph mgr services
echo ""

echo "2. Checking which manager is active..."
ceph mgr stat
echo ""

echo "3. Checking dashboard module status..."
ceph mgr module ls | grep -A5 -B5 dashboard
echo ""

echo "4. Verifying dashboard is enabled..."
ceph mgr module enable dashboard --force
echo ""

echo "5. Checking dashboard configuration..."
ceph config dump | grep dashboard
echo ""

echo "6. Getting dashboard URL..."
ceph dashboard get-dashboard-url || echo "Dashboard URL not configured"
echo ""

echo "7. Checking SSL certificate..."
ceph dashboard get-ssl-certificate
echo ""

echo "8. Checking for dashboard errors in manager logs..."
ceph log last 50 mgr | grep -i dashboard || echo "No recent dashboard logs"
echo ""

echo "========================================="
echo "Suggested Fixes:"
echo "========================================="
echo ""
echo "If dashboard is not accessible, try these commands:"
echo ""
echo "# 1. Restart the dashboard module:"
echo "   ceph mgr module disable dashboard"
echo "   ceph mgr module enable dashboard"
echo ""
echo "# 2. Create new SSL certificate:"
echo "   ceph dashboard create-self-signed-cert"
echo ""
echo "# 3. Set dashboard server address (replace with your manager IP):"
echo "   ceph config set mgr mgr/dashboard/server_addr ::"
echo "   ceph config set mgr mgr/dashboard/server_port 8443"
echo ""
echo "# 4. Restart manager daemon:"
echo "   ceph mgr fail"
echo ""
