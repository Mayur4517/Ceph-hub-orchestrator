#!/bin/bash
# ceph-hub setup.sh - Comprehensive Setup Script
# Installs ALL prerequisites, dependencies, configurations, and services for Ceph Hub

set -e

# Detect directories
SCRIPT_DIR="$(dirname "$(readlink -f "$0")")"
REPO_ROOT="$SCRIPT_DIR"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# Helper functions
log_step() {
    echo -e "\n${CYAN}>>> $1${NC}"
}

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[✓]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check for root
if [ "$EUID" -ne 0 ]; then 
  echo -e "${RED}Please run as root or with sudo${NC}"
  exit 1
fi

clear
echo -e "${CYAN}"
echo "╔═══════════════════════════════════════════════════════╗"
echo "║                                                       ║"
echo "║         CEPH HUB - COMPREHENSIVE SETUP                ║"
echo "║                                                       ║"
echo "╚═══════════════════════════════════════════════════════╝"
echo -e "${NC}"
echo -e "${BLUE}Installation Directory: ${REPO_ROOT}${NC}\n"

# ============================================================================
# STEP 1: System Dependencies
# ============================================================================
log_step "[1/11] Installing System Dependencies"

log_info "Updating package lists..."
apt-get update -qq

log_info "Installing core packages..."
apt-get install -y \
    curl \
    wget \
    git \
    jq \
    sshpass \
    gnupg \
    lsb-release \
    ca-certificates \
    software-properties-common \
    apt-transport-https

log_success "System dependencies installed"

# ============================================================================
# STEP 2: Install Node.js (if not present)
# ============================================================================
log_step "[2/11] Installing Node.js and npm"

if command -v node &> /dev/null; then
    NODE_VERSION=$(node --version)
    log_info "Node.js already installed: $NODE_VERSION"
else
    log_info "Installing Node.js via NodeSource repository..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
    log_success "Node.js $(node --version) installed"
fi

# Verify npm
if command -v npm &> /dev/null; then
    NPM_VERSION=$(npm --version)
    log_success "npm $NPM_VERSION available"
else
    log_error "npm not found after Node.js installation"
    exit 1
fi

# ============================================================================
# STEP 3: Install Docker and Docker Compose
# ============================================================================
log_step "[3/11] Installing Docker and Docker Compose"

if command -v docker &> /dev/null; then
    DOCKER_VERSION=$(docker --version)
    log_info "Docker already installed: $DOCKER_VERSION"
else
    log_info "Installing Docker..."
    
    # Add Docker's official GPG key
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
    chmod a+r /etc/apt/keyrings/docker.gpg
    
    # Add Docker repository
    echo \
      "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
      $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
      tee /etc/apt/sources.list.d/docker.list > /dev/null
    
    # Install Docker
    apt-get update -qq
    apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
    
    # Start and enable Docker
    systemctl start docker
    systemctl enable docker
    
    log_success "Docker $(docker --version) installed"
fi

# Verify Docker Compose
if docker compose version &> /dev/null; then
    COMPOSE_VERSION=$(docker compose version --short)
    log_success "Docker Compose $COMPOSE_VERSION available"
else
    log_error "Docker Compose not available"
    exit 1
fi

# ============================================================================
# STEP 4: Install PostgreSQL
# ============================================================================
log_step "[4/11] Installing and Configuring PostgreSQL"

if command -v psql &> /dev/null; then
    PSQL_VERSION=$(psql --version | awk '{print $3}')
    log_info "PostgreSQL already installed: $PSQL_VERSION"
else
    log_info "Installing PostgreSQL..."
    apt-get install -y postgresql postgresql-contrib
fi

# Start and enable PostgreSQL
systemctl start postgresql
systemctl enable postgresql

log_info "Configuring PostgreSQL..."

# Set postgres password
sudo -u postgres psql -c "ALTER USER postgres WITH PASSWORD 'postgres';" > /dev/null 2>&1 || true

# Create Database
if sudo -u postgres psql -lqt | cut -d \| -f 1 | grep -qw ceph_hub; then
    log_info "Database 'ceph_hub' already exists"
else
    sudo -u postgres createdb ceph_hub
    log_success "Database 'ceph_hub' created"
fi

# Apply Schema
log_info "Applying database schema..."
cp "$REPO_ROOT/backend/schema.sql" /tmp/schema.sql
cp "$REPO_ROOT/backend/seed-users.sql" /tmp/seed-users.sql
chmod 644 /tmp/schema.sql /tmp/seed-users.sql

sudo -u postgres psql -d ceph_hub -f /tmp/schema.sql > /dev/null
sudo -u postgres psql -d ceph_hub -f /tmp/seed-users.sql > /dev/null

rm /tmp/schema.sql /tmp/seed-users.sql

log_success "PostgreSQL configured and database ready"

# ============================================================================
# STEP 5: Install and Configure Redis (Podman)
# ============================================================================
log_step "[5/11] Installing Redis via Podman"

if ! command -v podman &> /dev/null; then
    log_info "Installing Podman..."
    apt-get install -y podman
fi

# Pull Redis image
log_info "Pulling Redis Alpine image..."
podman pull docker.io/library/redis:alpine

# Setup Redis Service
log_info "Configuring Redis systemd service..."
cp "$REPO_ROOT/services/ceph-hub-redis.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now ceph-hub-redis.service

# Wait for Redis to start
sleep 2

if systemctl is-active --quiet ceph-hub-redis; then
    log_success "Redis service started and enabled"
else
    log_warning "Redis service may not be running properly"
fi

# ============================================================================
# STEP 6: Setup Prometheus and Grafana (Docker Compose)
# ============================================================================
log_step "[6/11] Deploying Prometheus and Grafana"

cd "$REPO_ROOT/monitoring"

# Check if containers already exist
if docker ps -a | grep -q "ceph-hub-prometheus\|ceph-hub-grafana"; then
    log_info "Monitoring containers already exist, recreating..."
    docker compose down
fi

log_info "Starting Prometheus and Grafana containers..."
docker compose up -d

# Wait for containers to start
sleep 5

# Verify containers are running
if docker ps | grep -q "ceph-hub-prometheus"; then
    log_success "Prometheus running on port 9095"
else
    log_error "Prometheus failed to start"
fi

if docker ps | grep -q "ceph-hub-grafana"; then
    log_success "Grafana running on port 3000"
    log_info "Grafana credentials: admin / admin"
else
    log_error "Grafana failed to start"
fi

cd "$REPO_ROOT"

# ============================================================================
# STEP 7: Configure Cache Services (Systemd Timers)
# ============================================================================
log_step "[7/11] Configuring Cache Update Services"

# Update cache service with correct path
cp "$REPO_ROOT/services/ceph-hub-cache.service" /tmp/ceph-hub-cache.service
sed -i "s|ExecStart=.*|ExecStart=$REPO_ROOT/scripts/update-ceph-hub-cache.sh|g" /tmp/ceph-hub-cache.service

cp /tmp/ceph-hub-cache.service /etc/systemd/system/
cp "$REPO_ROOT/services/ceph-hub-cache.timer" /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now ceph-hub-cache.timer

rm /tmp/ceph-hub-cache.service

if systemctl is-active --quiet ceph-hub-cache.timer; then
    log_success "Cache update timer enabled (runs every 30 seconds)"
else
    log_warning "Cache timer may not be enabled"
fi

# ============================================================================
# STEP 8: Create Configuration Files and Directories
# ============================================================================
log_step "[8/11] Creating Configuration Files and Directories"

# Inventory file
if [ ! -f /root/.ceph-hub-inventory ]; then
    touch /root/.ceph-hub-inventory
    chmod 600 /root/.ceph-hub-inventory
    log_success "Created inventory file: /root/.ceph-hub-inventory"
else
    log_info "Inventory file already exists"
fi

# Credentials file
if [ ! -f /root/.ceph-hub-credentials ]; then
    touch /root/.ceph-hub-credentials
    chmod 600 /root/.ceph-hub-credentials
    log_success "Created credentials file: /root/.ceph-hub-credentials"
else
    log_info "Credentials file already exists"
fi

# Log directory
mkdir -p /var/log/ceph-hub
chmod 755 /var/log/ceph-hub
log_success "Log directory: /var/log/ceph-hub/"

# Backend .env file
ENV_FILE="$REPO_ROOT/backend/.env"
if [ ! -f "$ENV_FILE" ]; then
    echo "PORT=4000" > "$ENV_FILE"
    echo "JWT_SECRET=$(openssl rand -hex 32)" >> "$ENV_FILE"
    log_success "Created backend .env file"
else
    log_info "Backend .env file already exists"
fi

# ============================================================================
# STEP 9: Install Backend Dependencies
# ============================================================================
log_step "[9/11] Installing Backend Node Dependencies"

cd "$REPO_ROOT/backend"
log_info "Running npm install for backend..."
npm install --silent

if [ $? -eq 0 ]; then
    log_success "Backend dependencies installed"
else
    log_error "Backend npm install failed"
    exit 1
fi

# ============================================================================
# STEP 10: Install and Build Frontend Applications
# ============================================================================
log_step "[10/11] Building Frontend Applications"

# Admin Frontend
log_info "Building admin frontend..."
cd "$REPO_ROOT/frontend"

if [ ! -d "node_modules" ]; then
    log_info "Installing admin frontend dependencies..."
    npm install --silent
fi

npm run build

if [ -d "dist" ] && [ -f "dist/index.html" ]; then
    log_success "Admin frontend built successfully"
else
    log_error "Admin frontend build failed"
    exit 1
fi

# Client Frontend
log_info "Building client frontend..."
cd "$REPO_ROOT/client-frontend"

if [ ! -d "node_modules" ]; then
    log_info "Installing client frontend dependencies..."
    npm install --silent
fi

npm run build

if [ -d "dist" ] && [ -f "dist/index.html" ]; then
    log_success "Client frontend built successfully"
else
    log_error "Client frontend build failed"
    exit 1
fi

cd "$REPO_ROOT"

# ============================================================================
# STEP 11: Install and Enable Ceph Hub Backend Service
# ============================================================================
log_step "[11/11] Installing Ceph Hub Backend Service"

# Install systemd service
cp "$REPO_ROOT/ceph-hub.service" /etc/systemd/system/
systemctl daemon-reload
systemctl enable ceph-hub.service

log_success "Ceph Hub backend service installed and enabled"
log_info "Service will auto-start on system boot"

# ============================================================================
# FINAL SUMMARY
# ============================================================================
echo ""
echo -e "${GREEN}╔═══════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║                                                       ║${NC}"
echo -e "${GREEN}║           🎉 SETUP COMPLETED SUCCESSFULLY 🎉          ║${NC}"
echo -e "${GREEN}║                                                       ║${NC}"
echo -e "${GREEN}╚═══════════════════════════════════════════════════════╝${NC}"
echo ""

# Display installed components
echo -e "${CYAN}📦 Installed Components:${NC}"
echo -e "  ${GREEN}✓${NC} Node.js $(node --version)"
echo -e "  ${GREEN}✓${NC} npm $(npm --version)"
echo -e "  ${GREEN}✓${NC} Docker $(docker --version | awk '{print $3}' | tr -d ',')"
echo -e "  ${GREEN}✓${NC} Docker Compose $(docker compose version --short)"
echo -e "  ${GREEN}✓${NC} PostgreSQL (Database: ceph_hub)"
echo -e "  ${GREEN}✓${NC} Redis (Podman container)"
echo -e "  ${GREEN}✓${NC} Prometheus (Port: 9095)"
echo -e "  ${GREEN}✓${NC} Grafana (Port: 3000)"
echo -e "  ${GREEN}✓${NC} Admin Frontend (built)"
echo -e "  ${GREEN}✓${NC} Client Frontend (built)"
echo -e "  ${GREEN}✓${NC} Backend Service (ready)"
echo ""

# Display next steps
echo -e "${CYAN}🚀 Next Steps:${NC}"
echo -e "  ${YELLOW}1.${NC} Start the application:"
echo -e "     ${BLUE}./deploy.sh deploy${NC}"
echo ""
echo -e "  ${YELLOW}2.${NC} Check application status:"
echo -e "     ${BLUE}./deploy.sh status${NC}"
echo ""
echo -e "  ${YELLOW}3.${NC} View logs:"
echo -e "     ${BLUE}./deploy.sh logs${NC}"
echo ""
echo -e "  ${YELLOW}4.${NC} Access the application:"
echo -e "     ${BLUE}http://$(hostname -I | awk '{print $1}'):4000${NC}"
echo ""

# Display service endpoints
echo -e "${CYAN}🌐 Service Endpoints:${NC}"
echo -e "  ${GREEN}•${NC} Main App:      http://localhost:4000"
echo -e "  ${GREEN}•${NC} Grafana:       http://localhost:3000/grafana"
echo -e "  ${GREEN}•${NC} Prometheus:    http://localhost:9095"
echo ""

# Display credentials
echo -e "${CYAN}🔐 Default Credentials:${NC}"
echo -e "  ${GREEN}•${NC} Admin User:    username: ${YELLOW}admin${NC}  password: ${YELLOW}admin123${NC}"
echo -e "  ${GREEN}•${NC} Grafana:       username: ${YELLOW}admin${NC}  password: ${YELLOW}admin${NC}"
echo ""

echo -e "${GREEN}Setup complete! Run './deploy.sh deploy' to start the application.${NC}"
echo ""
