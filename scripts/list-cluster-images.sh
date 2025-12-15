#!/bin/bash
#
# list-cluster-images.sh
#
# Lists all available cluster images with their metadata

set -e
set -o pipefail

# --- Constants ---
readonly IMAGE_DIR="/var/lib/ceph-hub/cluster-images"
readonly INDEX_FILE="$IMAGE_DIR/images-index.json"

# --- Helper Functions ---
log_error() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1" >&2
}

# Main function
main() {
    local filter_tag=""
    local filter_status="active"
    
    # Parse arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --filter)
                filter_tag="$2"
                shift 2
                ;;
            --status)
                filter_status="$2"
                shift 2
                ;;
            --all)
                filter_status=""
                shift
                ;;
            *)
                log_error "Unknown parameter: $1"
                echo "Usage: $0 [--filter <tag>] [--status <active|archived>] [--all]"
                exit 1
                ;;
        esac
    done
    
    # Check if storage exists
    if [ ! -d "$IMAGE_DIR" ] || [ ! -f "$INDEX_FILE" ]; then
        echo "[]"
        exit 0
    fi
    
    # Read index and get image IDs
    local image_names=$(jq -r '.images[].name' "$INDEX_FILE" 2>/dev/null || echo "")
    
    if [ -z "$image_names" ]; then
        echo "[]"
        exit 0
    fi
    
    # Build JSON array
    echo "["
    local first=true
    
    while IFS= read -r name; do
        if [ -z "$name" ]; then
            continue
        fi
        
        local metadata_file="$IMAGE_DIR/${name}.json"
        
        if [ ! -f "$metadata_file" ]; then
            continue
        fi
        
        # Read full metadata
        local metadata=$(cat "$metadata_file")
        
        # Apply status filter
        if [ -n "$filter_status" ]; then
            local status=$(echo "$metadata" | jq -r '.status // "active"')
            if [ "$status" != "$filter_status" ]; then
                continue
            fi
        fi
        
        # Apply tag filter if specified
        if [ -n "$filter_tag" ]; then
            local has_tag=$(echo "$metadata" | jq -e ".tags | contains([\"$filter_tag\"])" 2>/dev/null || echo "false")
            if [ "$has_tag" = "false" ]; then
                continue
            fi
        fi
        
        # Add comma separator
        if [ "$first" = true ]; then
            first=false
        else
            echo ","
        fi
        
        # Output metadata
        echo "$metadata" | jq -c '.'
        
    done <<< "$image_names"
    
    echo "]"
}

# Run main function
main "$@"

# Explicit success exit
exit 0
