#!/bin/bash
#
# deploy.sh - Ceph Hub Deployment Script
# Handles building frontend and restarting backend server

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Detect Directory
SCRIPT_DIR="$(dirname "$(readlink -f "$0")")"
REPO_ROOT="$SCRIPT_DIR"

# Configuration
BACKEND_DIR="$REPO_ROOT/backend"
FRONTEND_DIR="$REPO_ROOT/frontend"
CLIENT_FRONTEND_DIR="$REPO_ROOT/client-frontend"
LOG_FILE="/var/log/ceph-hub/backend.log"
PID_FILE="/tmp/ceph-hub-backend.pid"

# Helper functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to stop backend
stop_backend() {
    log_info "Stopping backend server..."
    
    # Try to kill by PID file first
    if [ -f "$PID_FILE" ]; then
        local pid=$(cat "$PID_FILE")
        if kill -0 "$pid" 2>/dev/null; then
            kill "$pid" 2>/dev/null || true
            sleep 1
            # Force kill if still running
            if kill -0 "$pid" 2>/dev/null; then
                kill -9 "$pid" 2>/dev/null || true
            fi
            rm -f "$PID_FILE"
            log_success "Backend stopped (PID: $pid)"
        else
            rm -f "$PID_FILE"
        fi
    fi
    
    # Fallback: kill by process name
    if pgrep -f "node.*index.js" > /dev/null; then
        pkill -f "node.*index.js" || true
        sleep 1
        log_success "Backend stopped (by process name)"
    fi
}

# Function to build frontend
build_frontend() {
    log_info "Building frontend..."
    
    if [ ! -d "$FRONTEND_DIR" ]; then
        log_error "Frontend directory not found: $FRONTEND_DIR"
        exit 1
    fi
    
    cd "$FRONTEND_DIR"
    
    # Check if node_modules exists
    if [ ! -d "node_modules" ]; then
        log_warning "node_modules not found, installing dependencies..."
        npm install
    fi
    
    # Build
    npm run build
    
    if [ $? -eq 0 ]; then
        log_success "Frontend built successfully"
        log_info "Build output: $FRONTEND_DIR/dist/"
    else
        log_error "Frontend build failed"
        exit 1
    fi
}

# Function to build client frontend
build_client_frontend() {
    log_info "Building client frontend..."
    
    if [ ! -d "$CLIENT_FRONTEND_DIR" ]; then
        log_error "Client Frontend directory not found: $CLIENT_FRONTEND_DIR"
        exit 1
    fi
    
    cd "$CLIENT_FRONTEND_DIR"
    
    # Check if node_modules exists
    if [ ! -d "node_modules" ]; then
        log_warning "node_modules not found, installing dependencies..."
        npm install
    fi
    
    # Build
    npm run build
    
    if [ $? -eq 0 ]; then
        log_success "Client Frontend built successfully"
        log_info "Build output: $CLIENT_FRONTEND_DIR/dist/"
    else
        log_error "Client Frontend build failed"
        exit 1
    fi
}

# Function to start backend
start_backend() {
    log_info "Starting backend server..."
    
    if [ ! -d "$BACKEND_DIR" ]; then
        log_error "Backend directory not found: $BACKEND_DIR"
        exit 1
    fi
    
    cd "$BACKEND_DIR"
    
    # Check if node_modules exists
    if [ ! -d "node_modules" ]; then
        log_warning "node_modules not found, installing dependencies..."
        npm install
    fi
    
    # Start in background
    nohup node index.js > "$LOG_FILE" 2>&1 &
    local pid=$!
    echo "$pid" > "$PID_FILE"
    
    # Wait and verify
    sleep 2
    
    if kill -0 "$pid" 2>/dev/null; then
        log_success "Backend started successfully (PID: $pid)"
        log_info "Logs: tail -f $LOG_FILE"
    else
        log_error "Backend failed to start. Check logs: $LOG_FILE"
        rm -f "$PID_FILE"
        exit 1
    fi
}

# Function to check status
check_status() {
    log_info "Checking application status..."
    
    # Check backend
    if [ -f "$PID_FILE" ]; then
        local pid=$(cat "$PID_FILE")
        if kill -0 "$pid" 2>/dev/null; then
            log_success "Backend is running (PID: $pid)"
            
            # Check if listening on port
            if ss -tln | grep -q ":4000 "; then
                log_success "Backend is listening on port 4000"
                
                # Get server IP
                local server_ip=$(hostname -I | awk '{print $1}')
                echo ""
                log_success "Application is accessible at:"
                echo -e "  ${GREEN}→${NC} http://$server_ip:4000"
                echo -e "  ${GREEN}→${NC} http://localhost:4000"
            else
                log_warning "Backend is running but not listening on port 4000"
            fi
        else
            log_warning "Backend PID file exists but process is not running"
            rm -f "$PID_FILE"
        fi
    else
        log_warning "Backend is not running (no PID file)"
    fi
    
    # Check frontend build
    if [ -d "$FRONTEND_DIR/dist" ] && [ -f "$FRONTEND_DIR/dist/index.html" ]; then
        log_success "Frontend is built"
    else
        log_warning "Frontend build not found"
    fi
    
    # Show recent logs
    if [ -f "$LOG_FILE" ]; then
        echo ""
        log_info "Recent logs (last 10 lines):"
        tail -10 "$LOG_FILE" | sed 's/^/  /'
    fi
}

# Function to show usage
show_usage() {
    cat <<EOF
Ceph Hub Deployment Script

Usage: $0 [COMMAND]

Commands:
    start           Start the backend server (without rebuilding frontend)
    stop            Stop the backend server
    restart         Stop and start the backend server
    build           Build frontend only
    deploy          Build frontend and restart backend (full deployment)
    status          Check application status
    logs            Follow backend logs
    help            Show this help message

Examples:
    $0 deploy       # Full deployment (build + restart)
    $0 restart      # Quick restart (no rebuild)
    $0 status       # Check if app is running
    $0 logs         # Watch logs in real-time

EOF
}

# Main script logic
case "${1:-deploy}" in
    start)
        start_backend
        check_status
        ;;
    stop)
        stop_backend
        ;;
    restart)
        stop_backend
        start_backend
        check_status
        ;;
    build)
        build_frontend
        ;;
    deploy)
        log_info "=== Starting Full Deployment ==="
        build_frontend
        build_client_frontend
        stop_backend
        start_backend
        check_status
        log_success "=== Deployment Complete ==="
        ;;
    status)
        check_status
        ;;
    logs)
        log_info "Following logs (Ctrl+C to exit)..."
        tail -f "$LOG_FILE"
        ;;
    help|--help|-h)
        show_usage
        ;;
    *)
        log_error "Unknown command: $1"
        echo ""
        show_usage
        exit 1
        ;;
esac
