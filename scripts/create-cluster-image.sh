#!/bin/bash
#
# create-cluster-image.sh
#
# Creates a cluster image from configuration

set -e
set -o pipefail

# --- Constants ---
readonly IMAGE_DIR="/var/lib/ceph-hub/cluster-images"
readonly INDEX_FILE="$IMAGE_DIR/images-index.json"

# --- Helper Functions ---
log_info() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] INFO: $1"
}

log_error() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1" >&2
}

# Main function
main() {
    local image_name=""
    local config_json=""
    local spec_file=""
    
    # Parse arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --name)
                image_name="$2"
                shift 2
                ;;
            --config)
                config_json="$2"
                shift 2
                ;;
            --spec-file)
                spec_file="$2"
                shift 2
                ;;
            *)
                log_error "Unknown parameter: $1"
                echo "Usage: $0 --name <image-name> --config <config-json> [--spec-file <path>]"
                exit 1
                ;;
        esac
    done
    
    # Validate inputs
    if [ -z "$image_name" ]; then
        log_error "Image name is required"
        exit 1
    fi
    
    if [ -z "$config_json" ]; then
        log_error "Config JSON is required"
        exit 1
    fi
    
    log_info "Creating cluster image: $image_name"
    
    # Create image directory if not exists
    mkdir -p "$IMAGE_DIR"
    
    # Initialize index file if not exists
    if [ ! -f "$INDEX_FILE" ]; then
        echo '{"images":[]}' > "$INDEX_FILE"
    fi
    
    # Check if image already exists
    local exists=$(jq -e ".images[] | select(.name == \"$image_name\")" "$INDEX_FILE" 2>/dev/null || echo "")
    if [ -n "$exists" ]; then
        log_error "Image '$image_name' already exists"
        exit 1
    fi
    
    # Parse config
    local description=$(echo "$config_json" | jq -r '.description // "No description"')
    local version=$(echo "$config_json" | jq -r '.version // "19.2.3"')
    local nodes=$(echo "$config_json" | jq -r '.nodes // 3')
    
    # Check if spec file exists and extract node count from it
    if [ -n "$spec_file" ] && [ -f "$spec_file" ]; then
        log_info "Spec file provided: $spec_file"
        # Count host entries in spec file
        local spec_nodes=$(grep -c "service_type: host" "$spec_file" || echo "0")
        if [ "$spec_nodes" -gt 0 ]; then
            nodes=$spec_nodes
            log_info "Detected $nodes nodes from spec file"
        fi
    fi
    
    # Create metadata
    local timestamp=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
    
    # Build metadata with optional spec file path
    if [ -n "$spec_file" ] && [ -f "$spec_file" ]; then
        local metadata=$(cat <<EOF
{
  "name": "$image_name",
  "description": "$description",
  "version": "$version",
  "nodes": $nodes,
  "created": "$timestamp",
  "status": "active",
  "size": "0",
  "tags": ["custom"],
  "specFile": "$spec_file",
  "config": $config_json
}
EOF
)
    else
        local metadata=$(cat <<EOF
{
  "name": "$image_name",
  "description": "$description",
  "version": "$version",
  "nodes": $nodes,
  "created": "$timestamp",
  "status": "active",
  "size": "0",
  "tags": ["custom"],
  "config": $config_json
}
EOF
)
    fi
    
    # Save metadata file
    local metadata_file="$IMAGE_DIR/${image_name}.json"
    echo "$metadata" > "$metadata_file"
    
    log_info "Saved metadata to: $metadata_file"
    
    # Add to index
    local updated_index=$(jq ".images += [{\"name\": \"$image_name\", \"created\": \"$timestamp\"}]" "$INDEX_FILE")
    echo "$updated_index" > "$INDEX_FILE"
    
    log_info "Added image to index"
    
    # Create image directory structure
    local image_path="$IMAGE_DIR/$image_name"
    mkdir -p "$image_path"
    
    # Save full config
    echo "$config_json" > "$image_path/config.json"
    
    log_info "Image '$image_name' created successfully"
    echo "✓ Image created: $image_name"
    echo "✓ Config saved"
    echo "✓ Ready to deploy"
}

# Run main function
main "$@"
