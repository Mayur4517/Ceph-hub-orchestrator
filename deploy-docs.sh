#!/bin/bash

# Deploy Documentation Script

# Ensure virtual environment exists
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
source venv/bin/activate

echo "Installing documentation dependencies..."
pip install mkdocs mkdocs-material

echo "Building documentation site..."
cd /root/ceph-hub
mkdocs build

echo "Documentation build complete."
echo "The static site is available in /root/ceph-hub/site"
echo ""
echo "To serve the documentation locally:"
echo "  source venv/bin/activate"
echo "  mkdocs serve -a 0.0.0.0:8000"
echo ""
echo "OR serve the static files directly:"
echo "  python3 -m http.server 8000 --directory /root/ceph-hub/site --bind 0.0.0.0"
