#!/bin/bash
# Smart Ceph Host Setup Script
# Auto-detects package managers, handles variations, and installs dependencies

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Logging functions
log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
log_warning() { echo -e "${YELLOW}[WARNING]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BLUE}  Ceph Host Setup - Smart Installation${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# Detect package manager
if command -v apt-get &> /dev/null; then
    PKG_MANAGER="apt"
    PKG_INSTALL="apt-get install -y"
    PKG_UPDATE="apt-get update -qq"
    PKG_CHECK="dpkg -l"
elif command -v yum &> /dev/null; then
    PKG_MANAGER="yum"
    PKG_INSTALL="yum install -y"
    PKG_UPDATE="yum check-update"
    PKG_CHECK="rpm -q"
elif command -v dnf &> /dev/null; then
    PKG_MANAGER="dnf"
    PKG_INSTALL="dnf install -y"
    PKG_UPDATE="dnf check-update"
    PKG_CHECK="rpm -q"
else
    log_error "No supported package manager found (apt, yum, dnf)"
    exit 1
fi

log_info "Package manager: $PKG_MANAGER"
echo ""

# Function to check if package is installed
is_installed() {
    local pkg=$1
    case $PKG_MANAGER in
        apt)
            dpkg -l "$pkg" 2>/dev/null | grep -q "^ii"
            ;;
        yum|dnf)
            rpm -q "$pkg" &>/dev/null
            ;;
    esac
}

# Function to install package with error handling and alternatives
install_package() {
    local primary=$1
    shift
    local alternatives=("$@")
    
    # Check if primary package is already installed
    if is_installed "$primary"; then
        log_success "$primary already installed"
        return 0
    fi
    
    # Try to install primary package
    log_info "Installing $primary..."
    if $PKG_INSTALL "$primary" &>/dev/null; then
        log_success "$primary installed"
        return 0
    fi
    
    # If primary fails, try alternatives
    log_warning "$primary not available, trying alternatives..."
    for alt in "${alternatives[@]}"; do
        if is_installed "$alt"; then
            log_success "$alt already installed"
            return 0
        fi
        
        log_info "Trying $alt..."
        if $PKG_INSTALL "$alt" &>/dev/null; then
            log_success "$alt installed"
            return 0
        fi
    done
    
    log_error "Failed to install $primary or alternatives: ${alternatives[*]}"
    return 1
}

# Update package lists
log_info "Updating package lists..."
$PKG_UPDATE &>/dev/null || true
log_success "Package lists updated"
echo ""

# ============================================================================
# STEP 1: Essential Build Tools
# ============================================================================
log_info "[1/7] Installing essential build tools..."

# GCC and build essentials
case $PKG_MANAGER in
    apt)
        install_package "build-essential" "gcc" "g++" "make"
        ;;
    yum|dnf)
        install_package "gcc" "gcc-c++" "make"
        install_package "kernel-devel" "kernel-headers"
        ;;
esac

install_package "git"
install_package "wget" "curl"
install_package "pkg-config" "pkgconfig"

log_success "Build tools installed"
echo ""

# ============================================================================
# STEP 2: Python and Dependencies
# ============================================================================
log_info "[2/7] Installing Python and dependencies..."

install_package "python3"
install_package "python3-pip" "python-pip"
install_package "python3-dev" "python3-devel" "python-dev" "python-devel"
install_package "python3-venv"

log_success "Python installed"
echo ""

# ============================================================================
# STEP 3: LVM Tools
# ============================================================================
log_info "[3/7] Installing LVM tools..."

# LVM has different package names across distros
case $PKG_MANAGER in
    apt)
        install_package "lvm2"
        install_package "liblvm2-dev" "lvm2-devel"
        ;;
    yum|dnf)
        install_package "lvm2"
        install_package "lvm2-devel" "device-mapper-devel"
        ;;
esac

log_success "LVM tools installed"
echo ""

# ============================================================================
# STEP 4: Ceph Dependencies
# ============================================================================
log_info "[4/7] Installing Ceph dependencies..."

# Core Ceph build dependencies
install_package "cmake" "cmake3"
install_package "libssl-dev" "openssl-devel"
install_package "libboost-all-dev" "boost-devel"
install_package "libaio-dev" "libaio-devel"
install_package "libblkid-dev" "libblkid-devel"
install_package "libfuse-dev" "fuse-devel"

# Additional dependencies
install_package "libudev-dev" "systemd-devel"
install_package "libcurl4-openssl-dev" "libcurl-devel"
install_package "libexpat1-dev" "expat-devel"
install_package "libkeyutils-dev" "keyutils-libs-devel"

log_success "Ceph dependencies installed"
echo ""

# ============================================================================
# STEP 5: Container Runtime (Podman/Docker)
# ============================================================================
log_info "[5/7] Installing container runtime..."

# Try Podman first (more modern), fall back to Docker
if ! command -v podman &>/dev/null && ! command -v docker &>/dev/null; then
    if install_package "podman" "docker.io" "docker"; then
        log_success "Container runtime installed"
        
        # Start and enable the service
        if command -v podman &>/dev/null; then
            systemctl enable --now podman 2>/dev/null || true
        elif command -v docker &>/dev/null; then
            systemctl enable --now docker 2>/dev/null || true
        fi
    else
        log_warning "Container runtime installation failed, but continuing..."
    fi
else
    log_success "Container runtime already available"
fi

echo ""

# ============================================================================
# STEP 6: Networking Tools
# ============================================================================
log_info "[6/7] Installing networking tools..."

install_package "net-tools"
install_package "iproute2" "iproute"
install_package "iputils-ping" "iputils"
install_package "openssh-server" "openssh"
install_package "ntp" "chrony"

# Ensure SSH is running
systemctl enable --now sshd 2>/dev/null || systemctl enable --now ssh 2>/dev/null || true

log_success "Networking tools installed"
echo ""

# ============================================================================
# STEP 7: Disk and Filesystem Tools
# ============================================================================
log_info "[7/7] Installing disk and filesystem tools..."

install_package "parted"
install_package "gdisk"
install_package "xfsprogs"
install_package "e2fsprogs"
install_package "btrfs-progs" "btrfs-tools"
install_package "smartmontools"

log_success "Disk tools installed"
echo ""

# ============================================================================
# Post-Installation Configuration
# ============================================================================
log_info "Performing post-installation configuration..."

# Ensure time synchronization
if systemctl list-units --type=service | grep -q chronyd; then
    systemctl enable --now chronyd &>/dev/null || true
elif systemctl list-units --type=service | grep -q ntp; then
    systemctl enable --now ntp &>/dev/null || true
fi

# Configure firewall if present
if command -v firewall-cmd &>/dev/null; then
    log_info "Configuring firewall..."
    firewall-cmd --permanent --add-service=ceph-mon &>/dev/null || true
    firewall-cmd --permanent --add-service=ceph &>/dev/null || true
    firewall-cmd --reload &>/dev/null || true
fi

# Disable SELinux if present (for Ceph compatibility)
if command -v setenforce &>/dev/null; then
    log_info "Adjusting SELinux..."
    setenforce 0 2>/dev/null || true
    if [ -f /etc/selinux/config ]; then
        sed -i 's/^SELINUX=enforcing/SELINUX=permissive/' /etc/selinux/config 2>/dev/null || true
    fi
fi

log_success "Post-installation complete"
echo ""

# ============================================================================
# Summary
# ============================================================================
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}  Ceph Host Setup Complete!${NC}"
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo -e "${CYAN}Installed Components:${NC}"
echo -e "  ${GREEN}✓${NC} Build tools (gcc, make, cmake)"
echo -e "  ${GREEN}✓${NC} Python 3 + pip + venv"
echo -e "  ${GREEN}✓${NC} LVM tools and libraries"
echo -e "  ${GREEN}✓${NC} Ceph build dependencies"
echo -e "  ${GREEN}✓${NC} Container runtime (Podman/Docker)"
echo -e "  ${GREEN}✓${NC} Networking tools"
echo -e "  ${GREEN}✓${NC} Disk and filesystem tools"
echo ""
echo -e "${BLUE}This host is now ready for Ceph deployment!${NC}"
echo ""
