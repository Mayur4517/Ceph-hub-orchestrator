#!/bin/bash
#
# delete-cluster-image.sh
#
# Deletes a cluster image (metadata and spec file)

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
    local force=false
    
    # Parse arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --image-name)
                image_name="$2"
                shift 2
                ;;
            --force)
                force=true
                shift
                ;;
            *)
                log_error "Unknown parameter: $1"
                echo "Usage: $0 --image-name <name> [--force]"
                exit 1
                ;;
        esac
    done
    
    # Validate input
    if [ -z "$image_name" ]; then
        log_error "Missing required parameter: --image-name"
        echo "Usage: $0 --image-name <name> [--force]"
        exit 1
    fi
    
    local metadata_file="$IMAGE_DIR/${image_name}.json"
    local spec_file="$IMAGE_DIR/${image_name}.yaml"
    
    # Check if image exists
    if [ ! -f "$metadata_file" ]; then
        log_error "Image not found: $image_name"
        exit 1
    fi
    
    # Check for active deployments
    local deployment_count=$(jq -r '.deployments.count // 0' "$metadata_file")
    
    if [ "$deployment_count" -gt 0 ] && [ "$force" = false ]; then
        log_error "Image has $deployment_count active deployment(s). Use --force to delete anyway."
        exit 1
    fi
    
    log_info "Deleting image: $image_name"
    
    # Archive files
    if [ ! -d "$IMAGE_DIR/archived" ]; then
        mkdir -p "$IMAGE_DIR/archived"
    fi
    
    local timestamp=$(date +%Y%m%d-%H%M%S)
    mv "$metadata_file" "$IMAGE_DIR/archived/${image_name}-${timestamp}.json" 2>/dev/null || true
    mv "$spec_file" "$IMAGE_DIR/archived/${image_name}-${timestamp}.yaml" 2>/dev/null || true
    
    # Update index
    local temp_index=$(mktemp)
    jq --arg name "$image_name" \
       'del(.images[] | select(.name == $name)) | 
        .last_updated = (now | strftime("%Y-%m-%dT%H:%M:%S%z"))' \
       "$INDEX_FILE" > "$temp_index"
    
    mv "$temp_index" "$INDEX_FILE"
    
    log_info "Image deleted successfully"
    
    # Output success JSON
    cat <<EOF
{
  "status": "success",
  "image_name": "$image_name",
  "archived": true,
  "deleted_at": "$(date -Iseconds)"
}
EOF
}

# Run main function
main "$@"

# Explicit success exit
exit 0
