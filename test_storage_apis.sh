#!/bin/bash
# Ceph Hub Storage API Test Script
# Tests Block Storage (RBD), Object Storage (RGW), and CephFS

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
API_BASE="http://localhost:4000"
USERNAME="md"
PASSWORD="md123"
TOKEN=""

# Test results
TESTS_PASSED=0
TESTS_FAILED=0

# Helper functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[✓]${NC} $1"
    ((TESTS_PASSED++))
}

log_error() {
    echo -e "${RED}[✗]${NC} $1"
    ((TESTS_FAILED++))
}

log_warning() {
    echo -e "${YELLOW}[!]${NC} $1"
}

log_section() {
    echo ""
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}  $1${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo ""
}

# API call helper
api_call() {
    local method=$1
    local endpoint=$2
    local data=$3
    
    log_info "API Call: $method $endpoint"
    if [ "$method" = "POST" ] || [ "$method" = "PUT" ]; then
        if [ -n "$data" ]; then
            curl -s -X "$method" "$API_BASE$endpoint" \
                -H "Content-Type: application/json" \
                -H "Authorization: Bearer $TOKEN" \
                -d "$data"
        else
            curl -s -X "$method" "$API_BASE$endpoint" \
                -H "Authorization: Bearer $TOKEN"
        fi
    else
        curl -s -X "$method" "$API_BASE$endpoint" \
            -H "Authorization: Bearer $TOKEN"
    fi
}

log_section "Starting Ceph Hub Storage API Tests"

# Login
log_info "Logging in as: $USERNAME"
LOGIN_RESPONSE=$(curl -s -X POST "$API_BASE/api/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"username\":\"$USERNAME\",\"password\":\"$PASSWORD\"}")

TOKEN=$(echo "$LOGIN_RESPONSE" | jq -r '.token // empty')

if [ -z "$TOKEN" ]; then
    log_error "Login failed"
    echo "$LOGIN_RESPONSE" | jq .
    exit 1
else
    log_success "Login successful"
fi

log_section "Testing Client Nodes"
api_call GET "/api/client/nodes" | jq .

log_section "Testing RBD Pools"
api_call GET "/api/client/rbd/pools" | jq .

log_section "Testing RBD Images List"
api_call GET "/api/client/rbd/images" | jq .

log_section "Testing RGW Users List"
api_call GET "/api/client/rgw/users" | jq .

log_section "Testing CephFS Subvolumes List"
api_call GET "/api/client/cephfs/subvolumes" | jq .

log_section "Test Complete"
echo "Passed: $TESTS_PASSED | Failed: $TESTS_FAILED"
