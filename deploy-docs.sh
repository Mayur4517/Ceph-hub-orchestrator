#!/bin/bash
# Deploy MkDocs documentation for Ceph Hub
# Smart dependency detection and auto-installation

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Auto-detect script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BLUE}  Ceph Hub - Documentation Deployment${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "Working directory: ${YELLOW}$SCRIPT_DIR${NC}"
echo ""

# Check if running as root
IS_ROOT=false
if [ "$EUID" -eq 0 ]; then
    IS_ROOT=true
    echo -e "${GREEN}✓${NC} Running as root (can auto-install packages)"
else
    echo -e "${YELLOW}⚠${NC} Running as regular user (limited auto-fix capability)"
fi
echo ""

# Function to install package
install_package() {
    local pkg=$1
    if [ "$IS_ROOT" = true ]; then
        echo -e "  ${YELLOW}Installing $pkg...${NC}"
        apt-get update -qq > /dev/null 2>&1
        apt-get install -y $pkg > /dev/null 2>&1
        echo -e "  ${GREEN}✓${NC} $pkg installed"
        return 0
    else
        echo -e "${RED}❌ Error: $pkg required but not installed${NC}"
        echo -e "   Run: ${YELLOW}sudo apt install $pkg${NC}"
        return 1
    fi
}

# Check if mkdocs.yml exists
if [ ! -f "mkdocs.yml" ]; then
    echo -e "${RED}❌ Error: mkdocs.yml not found in $SCRIPT_DIR${NC}"
    echo "Make sure you're running this from the ceph-hub directory"
    exit 1
fi

echo -e "${YELLOW}[1/5]${NC} Checking system dependencies..."

# Check Python 3
if ! command -v python3 &> /dev/null; then
    echo -e "  ${YELLOW}python3 not found${NC}"
    install_package python3 || exit 1
else
    echo -e "  ${GREEN}✓${NC} python3 available"
fi

# Get Python version for package name
PYTHON_VERSION=$(python3 --version 2>&1 | awk '{print $2}' | cut -d. -f1,2)

# Check for python3-venv (detect before attempting venv creation)
VENV_PKG="python${PYTHON_VERSION}-venv"
if ! dpkg -l | grep -q "^ii.*python3-venv"; then
    echo -e "  ${YELLOW}python3-venv not found${NC}"
    install_package python3-venv || exit 1
else
    echo -e "  ${GREEN}✓${NC} python3-venv available"
fi

# Check for pip
if ! command -v pip3 &> /dev/null && ! python3 -m pip --version &> /dev/null 2>&1; then
    echo -e "  ${YELLOW}pip3 not found${NC}"
    install_package python3-pip || echo -e "  ${YELLOW}Will install pip in venv${NC}"
else
    echo -e "  ${GREEN}✓${NC} pip available"
fi

echo ""

# Create virtual environment with error handling
echo -e "${YELLOW}[2/5]${NC} Setting up Python virtual environment..."

if [ -d "venv" ] && [ ! -f "venv/bin/activate" ]; then
    echo -e "  ${YELLOW}Corrupted venv detected, removing...${NC}"
    rm -rf venv
fi

if [ ! -f "venv/bin/activate" ]; then
    echo -e "  Creating virtual environment..."
    
    # Try to create venv with error handling
    if ! python3 -m venv venv 2>/dev/null; then
        echo -e "  ${RED}✗${NC} venv creation failed"
        
        # Auto-fix: Install python3-venv if missing
        if [ "$IS_ROOT" = true ]; then
            echo -e "  ${YELLOW}Auto-fixing: Installing python3-venv...${NC}"
            apt-get update -qq
            apt-get install -y python3-venv python3-pip
            
            # Retry venv creation
            echo -e "  Retrying venv creation..."
            if python3 -m venv venv; then
                echo -e "  ${GREEN}✓${NC} Virtual environment created (after auto-fix)"
            else
                echo -e "${RED}❌ Failed to create venv even after installing dependencies${NC}"
                exit 1
            fi
        else
            echo -e "${RED}❌ Cannot auto-fix without root privileges${NC}"
            echo -e "${YELLOW}Please run: sudo apt install python3-venv${NC}"
            exit 1
        fi
    else
        echo -e "  ${GREEN}✓${NC} Virtual environment created"
    fi
else
    echo -e "  ${GREEN}✓${NC} Virtual environment exists"
fi

# Activate virtual environment
echo -e "${YELLOW}[3/5]${NC} Activating virtual environment..."
source venv/bin/activate
echo -e "  ${GREEN}✓${NC} Activated"

# Install/upgrade dependencies
echo -e "${YELLOW}[4/5]${NC} Installing documentation dependencies..."
echo -e "  Upgrading pip..."
pip install --quiet --upgrade pip 2>/dev/null || pip install --upgrade pip
echo -e "  Installing mkdocs and mkdocs-material..."
pip install --quiet mkdocs mkdocs-material 2>/dev/null || pip install mkdocs mkdocs-material
echo -e "  ${GREEN}✓${NC} All dependencies installed"

# Build documentation
echo -e "${YELLOW}[5/5]${NC} Building documentation site..."
if mkdocs build --quiet 2>/dev/null; then
    echo -e "  ${GREEN}✓${NC} Documentation built successfully"
else
    echo -e "  ${YELLOW}Building with verbose output...${NC}"
    mkdocs build
fi

echo ""
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}  Documentation Ready!${NC}"
echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "Static site: ${BLUE}$SCRIPT_DIR/site${NC}"
echo ""
echo -e "${YELLOW}Starting HTTP server on port 8000...${NC}"
echo -e "Access at:   ${BLUE}http://$(hostname -I | awk '{print $1}'):8000${NC}"
echo -e "         or: ${BLUE}http://localhost:8000${NC}"
echo ""
echo -e "Press ${YELLOW}Ctrl+C${NC} to stop"
echo ""

# Serve documentation
python3 -m http.server 8000 --directory "$SCRIPT_DIR/site" --bind 0.0.0.0
