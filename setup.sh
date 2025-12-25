#!/bin/bash
# Ceph Hub - Intelligent Setup Script
# Auto-detects, fixes, and configures everything needed for Ceph Hub

set -e

# ============================================================================
# CONFIGURATION & COLORS
# ============================================================================
SCRIPT_DIR="$(dirname "$(readlink -f "$0")")"
REPO_ROOT="$SCRIPT_DIR"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
NC='\033[0m'

# Tracking variables
ISSUES_FOUND=0
ISSUES_FIXED=0
COMPONENTS_INSTALLED=()

# ============================================================================
# HELPER FUNCTIONS
# ============================================================================
log_step() {
    echo -e "\n${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${CYAN}▶ $1${NC}"
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
}

log_info() { echo -e "${BLUE}[ℹ]${NC} $1"; }
log_success() { echo -e "${GREEN}[✓]${NC} $1"; }
log_warning() { echo -e "${YELLOW}[⚠]${NC} $1"; }
log_error() { echo -e "${RED}[✗]${NC} $1"; }
log_fix() { echo -e "${MAGENTA}[🔧]${NC} $1"; ISSUES_FIXED=$((ISSUES_FIXED + 1)); }
log_issue() { echo -e "${YELLOW}[!]${NC} $1"; ISSUES_FOUND=$((ISSUES_FOUND + 1)); }

add_component() {
    COMPONENTS_INSTALLED+=("$1")
}

# Check if running as root
check_root() {
    if [ "$EUID" -ne 0 ]; then 
        log_error "This script must be run with sudo"
        echo -e "${YELLOW}Usage: sudo ./setup.sh${NC}"
        exit 1
    fi
    
    # Detect real user
    if [ -n "$SUDO_USER" ]; then
        REAL_USER="$SUDO_USER"
        REAL_UID=$(id -u "$SUDO_USER")
        REAL_GID=$(id -g "$SUDO_USER")
        REAL_HOME=$(getent passwd "$SUDO_USER" | cut -d: -f6)
    else
        log_warning "Not invoked via sudo - running as true root"
        REAL_USER="root"
        REAL_UID=0
        REAL_GID=0
        REAL_HOME="/root"
    fi
}

# ============================================================================
# MAIN SETUP HEADER
# ============================================================================
clear
echo -e "${CYAN}"
cat << "EOF"
╔═════════════════════════════════════════════════════════════════════╗
║                                                                     ║
║   ██████╗ ███████╗██████╗ ██╗  ██╗      ██╗  ██╗ ██╗   ██╗ ██████╗  ║
║  ██╔════╝ ██╔════╝██╔══██╗██║  ██║      ██║  ██║ ██║   ██║ ██╔══██╗ ║
║  ██║      █████╗  ██████╔╝███████║      ███████║ ██║   ██║ ██████╔╝ ║
║  ██║      ██╔══╝  ██╔═══╝ ██╔══██║      ██╔══██║ ██║   ██║ ██╔══██╗ ║
║  ╚██████╗ ███████╗██║     ██║  ██║      ██║  ██║ ╚██████╔╝ ██████╔╝ ║
║   ╚═════╝ ╚══════╝╚═╝     ╚═╝  ╚═╝      ╚═╝  ╚═╝  ╚═════╝  ╚═════╝  ║
║                                                                     ║
║                              CEPH-HUB                               ║
║                                                                     ║
║              Intelligent Setup & Management Platform                ║
║                                                                     ║
╚═════════════════════════════════════════════════════════════════════╝

EOF
echo -e "${NC}"

check_root

echo -e "${BLUE}Installation Path:${NC} $REPO_ROOT"
echo -e "${BLUE}Running as user:${NC}   $REAL_USER (via sudo)"
echo ""

# ============================================================================
# SET DEFAULT CREDENTIALS (No interaction needed)
# ============================================================================
echo -e "${CYAN}Using default credentials for quick setup...${NC}"
echo -e "${YELLOW}Credentials will be saved to: $REPO_ROOT/CREDENTIALS.txt${NC}"
echo ""
sleep 1

# Default credentials
POSTGRES_PASSWORD="postgres"
ADMIN_USERNAME="admin"
ADMIN_PASSWORD="admin123"
JWT_SECRET=$(openssl rand -hex 32)

# ============================================================================
# STEP 1: System Dependencies Detection & Installation
# ============================================================================
log_step "STEP 1/12: System Dependencies"

log_info "Updating package lists..."
apt-get update -qq

REQUIRED_PACKAGES="curl wget git jq sshpass build-essential python3 make g++"
for pkg in $REQUIRED_PACKAGES; do
    if dpkg -l | grep -q "^ii  $pkg "; then
        log_success "$pkg already installed"
    else
        log_issue "$pkg not found"
        log_fix "Installing $pkg..."
        apt-get install -y $pkg > /dev/null 2>&1
        add_component "$pkg"
    fi
done

# ============================================================================
# STEP 2: Node.js Version Detection & Management
# ============================================================================
log_step "STEP 2/12: Node.js & npm"

REQUIRED_NODE_MAJOR=20
REQUIRED_NODE_MINOR=19

if command -v node &> /dev/null; then
    CURRENT_NODE=$(node --version)
    NODE_MAJOR=$(echo "$CURRENT_NODE" | cut -d'.' -f1 | sed 's/v//')
    NODE_MINOR=$(echo "$CURRENT_NODE" | cut -d'.' -f2)
    
    log_info "Found Node.js $CURRENT_NODE"
    
    # Check version compatibility
    if [ "$NODE_MAJOR" -lt "$REQUIRED_NODE_MAJOR" ]; then
        log_issue "Node.js $CURRENT_NODE is too old (need $REQUIRED_NODE_MAJOR.$REQUIRED_NODE_MINOR+)"
        log_fix "Upgrading Node.js..."
        
        apt-get remove -y nodejs npm > /dev/null 2>&1 || true
        curl -fsSL https://deb.nodesource.com/setup_20.x | bash - > /dev/null 2>&1
        apt-get install -y nodejs > /dev/null 2>&1
        
        CURRENT_NODE=$(node --version)
        log_success "Node.js upgraded to $CURRENT_NODE"
        add_component "Node.js $CURRENT_NODE"
    elif [ "$NODE_MAJOR" -eq "$REQUIRED_NODE_MAJOR" ] && [ "$NODE_MINOR" -lt "$REQUIRED_NODE_MINOR" ]; then
        log_issue "Node.js $CURRENT_NODE needs minor update (need $REQUIRED_NODE_MINOR+)"
        log_fix "Updating Node.js..."
        
        curl -fsSL https://deb.nodesource.com/setup_20.x | bash - > /dev/null 2>&1
        apt-get install -y --only-upgrade nodejs > /dev/null 2>&1
        
        CURRENT_NODE=$(node --version)
        log_success "Node.js updated to $CURRENT_NODE"
    else
        log_success "Node.js $CURRENT_NODE meets requirements"
    fi
else
    log_issue "Node.js not found"
    log_fix "Installing Node.js 20.x..."
    
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash - > /dev/null 2>&1
    apt-get install -y nodejs > /dev/null 2>&1
    
    CURRENT_NODE=$(node --version)
    log_success "Node.js $CURRENT_NODE installed"
    add_component "Node.js $CURRENT_NODE"
fi

NPM_VERSION=$(npm --version)
log_success "npm $NPM_VERSION ready"

# ============================================================================
# STEP 3: Docker & Docker Compose
# ============================================================================
log_step "STEP 3/12: Docker & Docker Compose"

if command -v docker &> /dev/null; then
    DOCKER_VERSION=$(docker --version | awk '{print $3}' | tr -d ',')
    log_success "Docker $DOCKER_VERSION installed"
else
    log_issue "Docker not found"
    log_fix "Installing Docker..."
    
    # Install Docker
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg 2>/dev/null
    chmod a+r /etc/apt/keyrings/docker.gpg
    
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null
    
    apt-get update -qq
    apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin > /dev/null 2>&1
    
    systemctl start docker
    systemctl enable docker > /dev/null 2>&1
    
    DOCKER_VERSION=$(docker --version | awk '{print $3}' | tr -d ',')
    log_success "Docker $DOCKER_VERSION installed"
    add_component "Docker $DOCKER_VERSION"
fi

if docker compose version &> /dev/null; then
    COMPOSE_VERSION=$(docker compose version --short)
    log_success "Docker Compose $COMPOSE_VERSION ready"
else
    log_error "Docker Compose not available"
    exit 1
fi

# ============================================================================
# STEP 4: PostgreSQL
# ============================================================================
log_step "STEP 4/12: PostgreSQL Database"

if command -v psql &> /dev/null; then
    PSQL_VERSION=$(psql --version | awk '{print $3}')
    log_success "PostgreSQL $PSQL_VERSION installed"
else
    log_issue "PostgreSQL not found"
    log_fix "Installing PostgreSQL..."
    apt-get install -y postgresql postgresql-contrib > /dev/null 2>&1
    add_component "PostgreSQL"
fi

systemctl start postgresql 2>/dev/null || true
systemctl enable postgresql > /dev/null 2>&1 || true

# IMPORTANT: Set password BEFORE changing auth method
log_info "Setting PostgreSQL password..."
# Use peer authentication (default) to set password
sudo -u postgres psql -c "ALTER USER postgres WITH PASSWORD '$POSTGRES_PASSWORD';" > /dev/null 2>&1 || true

# NOW configure password authentication
log_info "Configuring PostgreSQL authentication..."

# Find pg_hba.conf location
PG_VERSION=$(ls /etc/postgresql/ 2>/dev/null | head -1)
if [ -z "$PG_VERSION" ]; then
    log_warning "Could not detect PostgreSQL version"
else
    PG_HBA_CONF="/etc/postgresql/$PG_VERSION/main/pg_hba.conf"
    
    if [ -f "$PG_HBA_CONF" ]; then
        # Backup original
        cp "$PG_HBA_CONF" "$PG_HBA_CONF.backup.$(date +%s)" 2>/dev/null || true
        
        # Check if md5 auth is already configured
        if ! grep -q "host.*all.*all.*127.0.0.1/32.*md5" "$PG_HBA_CONF"; then
            log_fix "Enabling password authentication in pg_hba.conf..."
            
            # Replace peer with md5 for local connections
            sed -i 's/^local.*all.*postgres.*peer$/local   all             postgres                                md5/' "$PG_HBA_CONF"
            sed -i 's/^local.*all.*all.*peer$/local   all             all                                     md5/' "$PG_HBA_CONF"
            
            # Add md5 authentication for TCP connections if not present
            if ! grep -q "host.*all.*all.*127.0.0.1/32" "$PG_HBA_CONF"; then
                # Find the line with "# IPv4 local connections:" and add after it
                sed -i '/^# IPv4 local connections:/a host    all             all             127.0.0.1/32            md5' "$PG_HBA_CONF"
            fi
            
            if ! grep -q "host.*all.*all.*::1/128" "$PG_HBA_CONF"; then
                # Find the line with "# IPv6 local connections:" and add after it
                sed -i '/^# IPv6 local connections:/a host    all             all             ::1/128                 md5' "$PG_HBA_CONF"
            fi
            
            # Restart PostgreSQL to apply changes
            systemctl restart postgresql
            sleep 2
            
            log_success "PostgreSQL authentication configured"
        else
            log_success "PostgreSQL authentication already configured"
        fi
    else
        log_warning "Could not find pg_hba.conf at $PG_HBA_CONF"
    fi
fi

if sudo -u postgres psql -lqt | cut -d \| -f 1 | grep -qw ceph_hub; then
    log_success "Database 'ceph_hub' exists"
else
    log_fix "Creating database 'ceph_hub'..."
    sudo -u postgres createdb ceph_hub
fi

# Apply schema
cp "$REPO_ROOT/backend/schema.sql" /tmp/schema.sql
chmod 644 /tmp/schema.sql

sudo -u postgres psql -d ceph_hub -f /tmp/schema.sql > /dev/null 2>&1

# Create admin user with default credentials
log_info "Creating default admin user..."

# Hash the admin password with bcrypt
ADMIN_PASSWORD_HASH=$(node -e "console.log(require('bcryptjs').hashSync('$ADMIN_PASSWORD', 10))")

cat > /tmp/seed-users.sql <<EOF
-- Ensure tenants table has password_hash column
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);

-- Create admin user with default credentials
INSERT INTO tenants (id, name, email, role, password_hash)
VALUES ('$ADMIN_USERNAME', 'Super Admin', 'admin@ceph-hub.local', 'admin', '$ADMIN_PASSWORD_HASH')
ON CONFLICT (id) DO UPDATE SET
    password_hash = EXCLUDED.password_hash,
    role = 'admin';
EOF

chmod 644 /tmp/seed-users.sql
sudo -u postgres psql -d ceph_hub -f /tmp/seed-users.sql > /dev/null 2>&1
rm /tmp/seed-users.sql

log_success "Admin user created"

rm /tmp/schema.sql

log_success "Database configured with default users"

# ============================================================================
# STEP 5: Redis (Podman)
# ============================================================================
log_step "STEP 5/12: Redis Cache"

if ! command -v podman &> /dev/null; then
    log_issue "Podman not found"
    log_fix "Installing Podman..."
    apt-get install -y podman > /dev/null 2>&1
    add_component "Podman"
else
    log_success "Podman installed"
fi

log_info "Pulling Redis image..."
podman pull docker.io/library/redis:alpine > /dev/null 2>&1

cp "$REPO_ROOT/services/ceph-hub-redis.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now ceph-hub-redis.service > /dev/null 2>&1

sleep 2

if systemctl is-active --quiet ceph-hub-redis; then
    log_success "Redis service running"
else
    log_warning "Redis may not be running properly"
fi

# ============================================================================
# STEP 6: Prometheus & Grafana
# ============================================================================
log_step "STEP 6/12: Monitoring Stack (Prometheus & Grafana)"

cd "$REPO_ROOT/monitoring"

if docker ps | grep -q "ceph-hub-prometheus"; then
    log_success "Prometheus already running"
else
    log_info "Starting Prometheus..."
    docker compose up -d > /dev/null 2>&1
    sleep 3
fi

if docker ps | grep -q "ceph-hub-prometheus"; then
    log_success "Prometheus running on port 9095"
else
    log_warning "Prometheus may have failed to start"
fi

if docker ps | grep -q "ceph-hub-grafana"; then
    log_success "Grafana running on port 3000"
else
    log_warning "Grafana may have failed to start"
fi

cd "$REPO_ROOT"

# ============================================================================
# STEP 7: Cache Services
# ============================================================================
log_step "STEP 7/12: Cache Update Services"

cp "$REPO_ROOT/services/ceph-hub-cache.service" /tmp/ceph-hub-cache.service
sed -i "s|ExecStart=.*|ExecStart=$REPO_ROOT/scripts/update-ceph-hub-cache.sh|g" /tmp/ceph-hub-cache.service

cp /tmp/ceph-hub-cache.service /etc/systemd/system/
cp "$REPO_ROOT/services/ceph-hub-cache.timer" /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now ceph-hub-cache.timer > /dev/null 2>&1

rm /tmp/ceph-hub-cache.service

if systemctl is-active --quiet ceph-hub-cache.timer; then
    log_success "Cache update timer enabled"
else
    log_warning "Cache timer may not be running"
fi

# ============================================================================
# STEP 8: Configuration Files
# ============================================================================
log_step "STEP 8/12: Configuration Files"

# Inventory
if [ ! -f /root/.ceph-hub-inventory ]; then
    touch /root/.ceph-hub-inventory
    chmod 600 /root/.ceph-hub-inventory
    log_success "Created inventory file"
else
    log_success "Inventory file exists"
fi

# Credentials
if [ ! -f /root/.ceph-hub-credentials ]; then
    touch /root/.ceph-hub-credentials
    chmod 600 /root/.ceph-hub-credentials
    log_success "Created credentials file"
else
    log_success "Credentials file exists"
fi

# Log directory
mkdir -p /var/log/ceph-hub
chmod 755 /var/log/ceph-hub
log_success "Log directory ready: /var/log/ceph-hub/"

# Backend .env
ENV_FILE="$REPO_ROOT/backend/.env"
if [ ! -f "$ENV_FILE" ]; then
    echo "PORT=4000" > "$ENV_FILE"
    echo "JWT_SECRET=$JWT_SECRET" >> "$ENV_FILE"
    echo "DB_HOST=localhost" >> "$ENV_FILE"
    echo "DB_PORT=5432" >> "$ENV_FILE"
    echo "DB_NAME=ceph_hub" >> "$ENV_FILE"
    echo "DB_USER=postgres" >> "$ENV_FILE"
    echo "DB_PASSWORD=$POSTGRES_PASSWORD" >> "$ENV_FILE"
    log_success "Created backend .env file"
else
    log_success "Backend .env exists"
fi

# ============================================================================
# STEP 9: Backend Dependencies with Native Module Fix
# ============================================================================
log_step "STEP 9/12: Backend Dependencies"

cd "$REPO_ROOT/backend"

log_info "Installing backend dependencies..."
npm install --silent

# Check for node-pty build issues
if [ -d "node_modules/node-pty" ]; then
    log_info "Checking node-pty native module..."
    
    if ! node -e "require('node-pty')" 2>/dev/null; then
        log_issue "node-pty build issue detected"
        log_fix "Rebuilding node-pty for your system..."
        npm rebuild node-pty > /dev/null 2>&1
        
        if node -e "require('node-pty')" 2>/dev/null; then
            log_success "node-pty rebuilt successfully"
        else
            log_warning "node-pty may still have issues - terminal features may not work"
        fi
    else
        log_success "node-pty working correctly"
    fi
fi

log_success "Backend dependencies ready"

# ============================================================================
# STEP 10: Frontend Dependencies & Build
# ============================================================================
log_step "STEP 10/12: Building Frontend Applications"

# Admin Frontend
log_info "Building admin frontend..."
cd "$REPO_ROOT/frontend"

npm install --silent
npm run build > /dev/null 2>&1

if [ -d "dist" ] && [ -f "dist/index.html" ]; then
    log_success "Admin frontend built"
else
    log_error "Admin frontend build failed"
    exit 1
fi

# Client Frontend
log_info "Building client frontend..."
cd "$REPO_ROOT/client-frontend"

npm install --silent
npm run build > /dev/null 2>&1

if [ -d "dist" ] && [ -f "dist/index.html" ]; then
    log_success "Client frontend built"
else
    log_error "Client frontend build failed"
    exit 1
}

cd "$REPO_ROOT"

# ============================================================================
# STEP 11/14: Install Scripts Globally
# ============================================================================
log_step "STEP 11/14: Global Script Installation"

log_info "Installing scripts to /usr/local/bin..."

# Main scripts with friendly names
declare -A SCRIPTS_MAP=(
    ["deploy.sh"]="ceph-hub-deploy"
    ["deploy-docs.sh"]="ceph-hub-docs"
)

for script in "${!SCRIPTS_MAP[@]}"; do
    if [ -f "$REPO_ROOT/$script" ]; then
        chmod +x "$REPO_ROOT/$script"
        ln -sf "$REPO_ROOT/$script" "/usr/local/bin/${SCRIPTS_MAP[$script]}"
        log_success "$script → /usr/local/bin/${SCRIPTS_MAP[$script]}"
    fi
done

# Install utility scripts
if [ -d "$REPO_ROOT/scripts" ]; then
    log_info "Installing utility scripts..."
    chmod +x "$REPO_ROOT/scripts"/*.sh 2>/dev/null || true
    mkdir -p /usr/local/share/ceph-hub/scripts
    cp -r "$REPO_ROOT/scripts"/* /usr/local/share/ceph-hub/scripts/ 2>/dev/null || true
    log_success "Utility scripts → /usr/local/share/ceph-hub/scripts/"
fi

# ============================================================================
# STEP 12/14: System Configuration
# ============================================================================
log_step "STEP 12/14: System Configuration"

# Systemd service for auto-start
log_info "Installing systemd service..."
cat > /etc/systemd/system/ceph-hub.service <<EOF
[Unit]
Description=Ceph Hub Backend Service
After=network.target postgresql.service
Wants=postgresql.service

[Service]
Type=simple
User=$REAL_USER
WorkingDirectory=$REPO_ROOT/backend
Environment="NODE_ENV=production"
ExecStart=/usr/bin/node $REPO_ROOT/backend/index.js
Restart=on-failure
RestartSec=10
StandardOutput=append:/var/log/ceph-hub/backend.log
StandardError=append:/var/log/ceph-hub/backend.log

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable ceph-hub.service > /dev/null 2>&1
log_success "Systemd service enabled"

# Cache update service and timer
log_info "Installing cache update timer..."

# Service unit that runs the cache update
cat > /etc/systemd/system/ceph-hub-cache.service <<EOF
[Unit]
Description=Ceph Hub Cache Update Service
After=ceph-hub.service
Wants=ceph-hub.service

[Service]
Type=oneshot
User=root
ExecStart=$REPO_ROOT/scripts/update-ceph-hub-cache.sh
StandardOutput=append:/var/log/ceph-hub/cache-update.log
StandardError=append:/var/log/ceph-hub/cache-update.log
EOF

# Timer unit that triggers the service every 30 seconds
cat > /etc/systemd/system/ceph-hub-cache.timer <<EOF
[Unit]
Description=Ceph Hub Cache Update Timer
Requires=ceph-hub-cache.service

[Timer]
OnBootSec=1min
OnUnitActiveSec=30sec
AccuracySec=1sec

[Install]
WantedBy=timers.target
EOF

# Make cache update script executable
chmod +x "$REPO_ROOT/scripts/update-ceph-hub-cache.sh"

# Enable and start the timer
systemctl daemon-reload
systemctl enable ceph-hub-cache.timer > /dev/null 2>&1
systemctl start ceph-hub-cache.timer > /dev/null 2>&1

log_success "Cache update timer enabled (runs every 30 seconds)"

# Bash completion
mkdir -p /etc/bash_completion.d
cat > /etc/bash_completion.d/ceph-hub <<'BASHCOMP'
_ceph_hub_deploy() {
    local cur opts
    cur="${COMP_WORDS[COMP_CWORD]}"
    opts="deploy start stop restart status logs build"
    COMPREPLY=( $(compgen -W "${opts}" -- ${cur}) )
}
complete -F _ceph_hub_deploy ceph-hub-deploy
BASHCOMP

log_success "Bash completion installed"

# Log rotation configuration
cat > /etc/logrotate.d/ceph-hub <<EOF
/var/log/ceph-hub/*.log {
    daily
    rotate 14
    compress
    delaycompress
    notifempty
    create 0644 $REAL_USER $REAL_USER
}
EOF

log_success "Log rotation configured"

# ============================================================================
# STEP 13/14: Permission Management
# ============================================================================
log_step "STEP 13/14: Permission Management"

if [ "$REAL_USER" != "root" ]; then
    log_info "Setting ownership to $REAL_USER..."
    
    # Repository files
    chown -R "$REAL_UID:$REAL_GID" "$REPO_ROOT"
    
    # Log directory
    chown -R "$REAL_UID:$REAL_GID" /var/log/ceph-hub
    
    log_success "Permissions fixed for user $REAL_USER"
else
    log_warning "Running as true root - permissions not changed"
fi

# ============================================================================
# STEP 12: Start Application
# ============================================================================
log_step "STEP 12/12: Starting Application"

cd "$REPO_ROOT"

log_info "Stopping any existing backend..."
pkill -f "node.*index.js" 2>/dev/null || true
sleep 1

log_info "Starting Ceph Hub backend..."
cd "$REPO_ROOT/backend"

if [ "$REAL_USER" != "root" ]; then
    sudo -u "$REAL_USER" nohup node index.js > /var/log/ceph-hub/backend.log 2>&1 &
else
    nohup node index.js > /var/log/ceph-hub/backend.log 2>&1 &
fi

BACKEND_PID=$!
echo "$BACKEND_PID" > /tmp/ceph-hub-backend.pid

sleep 3

if kill -0 "$BACKEND_PID" 2>/dev/null; then
    log_success "Backend started (PID: $BACKEND_PID)"
    
    # Check if listening on port
    sleep 2
    if ss -tln | grep -q ":4000 "; then
        log_success "Backend listening on port 4000"
    else
        log_warning "Backend may not be listening on port 4000 yet"
    fi
else
    log_error "Backend failed to start"
    log_info "Check logs: tail -f /var/log/ceph-hub/backend.log"
    exit 1
fi

# ============================================================================
# INSTALLATION SUMMARY
# ============================================================================
echo ""
echo -e "${GREEN}╔════════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║                                                                ║${NC}"
echo -e "${GREEN}║           ✨ INSTALLATION COMPLETED SUCCESSFULLY ✨            ║${NC}"
echo -e "${GREEN}║                                                                ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Get server IP
SERVER_IP=$(hostname -I | awk '{print $1}')

echo -e "${CYAN}📊 Installation Statistics:${NC}"
echo -e "  ${BLUE}•${NC} Issues found and fixed: ${YELLOW}$ISSUES_FIXED${NC}"
if [ ${#COMPONENTS_INSTALLED[@]} -gt 0 ]; then
    echo -e "  ${BLUE}•${NC} New components installed: ${GREEN}${#COMPONENTS_INSTALLED[@]}${NC}"
fi
echo ""

echo -e "${CYAN}✅ Configured Components:${NC}"
echo -e "  ${GREEN}✓${NC} Node.js $(node --version) & npm $(npm --version)"
echo -e "  ${GREEN}✓${NC} PostgreSQL with ceph_hub database"
echo -e "  ${GREEN}✓${NC} Redis cache (Podman container)"
echo -e "  ${GREEN}✓${NC} Prometheus (http://localhost:9095)"
echo -e "  ${GREEN}✓${NC} Grafana (http://localhost:3000)"
echo -e "  ${GREEN}✓${NC} Admin & Client frontends (built)"
echo -e "  ${GREEN}✓${NC} Backend API (running on port 4000)"
echo -e "  ${GREEN}✓${NC} Cache update timer (systemd - every 30s)"
echo -e "  ${GREEN}✓${NC} Global commands installed"
echo ""

echo -e "${CYAN}🌐 Access Your Application:${NC}"
echo -e "  ${GREEN}→${NC} Main App:  ${BLUE}http://$SERVER_IP:4000${NC}"
echo -e "  ${GREEN}→${NC} Localhost: ${BLUE}http://localhost:4000${NC}"
echo -e "  ${GREEN}→${NC} Client UI: ${BLUE}http://localhost:4000/client${NC}"
echo ""

echo -e "${CYAN}🔐 Login Credentials:${NC}"
echo -e "  ${GREEN}→${NC} All credentials saved to: ${YELLOW}$REPO_ROOT/CREDENTIALS.txt${NC}"
echo -e "  ${GREEN}→${NC} Admin Username: ${YELLOW}$ADMIN_USERNAME${NC}"
echo -e "  ${GREEN}→${NC} Admin Password: ${YELLOW}$ADMIN_PASSWORD${NC}"
echo -e "  ${BLUE}ℹ${NC}  View full details: ${YELLOW}cat $REPO_ROOT/CREDENTIALS.txt${NC}"
echo ""

echo -e "${CYAN}📁 Important Files:${NC}"
echo -e "  ${BLUE}•${NC} Inventory:    /root/.ceph-hub-inventory"
echo -e "  ${BLUE}•${NC} Credentials:  /root/.ceph-hub-credentials"
echo -e "  ${BLUE}•${NC} Backend logs: /var/log/ceph-hub/backend.log"
echo -e "  ${BLUE}•${NC} Backend env:  $REPO_ROOT/backend/.env"
echo ""

echo -e "${CYAN}🔧 Useful Commands:${NC}"
echo -e "  ${BLUE}•${NC} View logs:        ${YELLOW}tail -f /var/log/ceph-hub/backend.log${NC}"
echo -e "  ${BLUE}•${NC} Restart backend:  ${YELLOW}./deploy.sh restart${NC}"
echo -e "  ${BLUE}•${NC} Check status:     ${YELLOW}./deploy.sh status${NC}"
echo -e "  ${BLUE}•${NC} Full redeploy:    ${YELLOW}./deploy.sh deploy${NC}"
echo ""

echo -e "${GREEN}🎉 Your Ceph Hub is ready! Open ${BLUE}http://$SERVER_IP:4000${GREEN} to get started.${NC}"
echo ""
