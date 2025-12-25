#!/bin/bash
# Generate CREDENTIALS.txt for Ceph Hub installation

SCRIPT_DIR="$(dirname "$(readlink -f "$0")")"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Default credentials
POSTGRES_PASSWORD="postgres"
ADMIN_USERNAME="admin"
ADMIN_PASSWORD="admin123"

# Get JWT secret from .env if exists
if [ -f "$SCRIPT_DIR/backend/.env" ]; then
    JWT_SECRET=$(grep JWT_SECRET "$SCRIPT_DIR/backend/.env" | cut -d'=' -f2)
else
    JWT_SECRET="(Not found - check backend/.env)"
fi

# Get server IP
SERVER_IP=$(hostname -I | awk '{print $1}')

# Create credentials file
CREDS_FILE="$SCRIPT_DIR/CREDENTIALS.txt"

cat > "$CREDS_FILE" <<EOF
╔═════════════════════════════════════════════════════════════════════╗
║                                                                     ║
║                     CEPH HUB - DEFAULT CREDENTIALS                  ║
║                                                                     ║
╚═════════════════════════════════════════════════════════════════════╝

INSTALLATION DATE: $(date)
GENERATED ON: $(hostname)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📦 DATABASE CREDENTIALS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

PostgreSQL:
  Host:     localhost
  Port:     5432
  Database: ceph_hub
  Username: postgres
  Password: $POSTGRES_PASSWORD

Connection String:
  postgresql://postgres:$POSTGRES_PASSWORD@localhost:5432/ceph_hub

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔐 CEPH HUB WEB LOGIN
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Admin Account:
  URL:      http://$SERVER_IP:4000
  Username: $ADMIN_USERNAME
  Password: $ADMIN_PASSWORD
  Role:     Administrator (Full Access)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 GRAFANA MONITORING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Direct Access:
  URL:      http://localhost:3000
  Username: admin
  Password: admin

Via Ceph Hub (Embedded):
  URL:      http://$SERVER_IP:4000/grafana

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔑 SECURITY TOKENS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

JWT Secret: $JWT_SECRET

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🌐 SERVICE ENDPOINTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Main Application:  http://$SERVER_IP:4000
                   http://localhost:4000

Client Dashboard:  http://$SERVER_IP:4000/client

Grafana:           http://localhost:3000
                   http://$SERVER_IP:4000/grafana

Prometheus:        http://localhost:9095

PostgreSQL:        postgresql://localhost:5432/ceph_hub

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️  SECURITY NOTES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. These are DEFAULT credentials for initial setup
2. CHANGE THESE IMMEDIATELY in production environments
3. Keep this file secure - delete after noting credentials
4. Database password also stored in: $SCRIPT_DIR/backend/.env

RECOMMENDED CHANGES:
  • Change admin password through web UI: Settings → Change Password
  • Update PostgreSQL password:
      sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'new_password';"
      # Then update backend/.env
  • Change Grafana password: http://localhost:3000/profile/password

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📁 IMPORTANT FILES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Environment:       $SCRIPT_DIR/backend/.env
Cluster Inventory: /root/.ceph-hub-inventory
Cluster Creds:     /root/.ceph-hub-credentials
Backend Logs:      /var/log/ceph-hub/backend.log
This File:         $SCRIPT_DIR/CREDENTIALS.txt

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

For support, refer to the documentation or contact your system administrator.

EOF

chmod 600 "$CREDS_FILE"

echo -e "${GREEN}✓ Credentials file created successfully!${NC}"
echo -e "${YELLOW}Location: $CREDS_FILE${NC}"
echo ""
echo -e "${BLUE}To view:${NC}"
echo -e "  cat $CREDS_FILE"
echo ""
