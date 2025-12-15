#!/bin/bash
#
# deploy-from-image.sh
#
# Deploys a new cluster using a saved cluster image template

set -e
set -o pipefail

# --- Constants ---
readonly IMAGE_DIR="/var/lib/ceph-hub/cluster-images"
readonly LOG_DIR="/var/log/ceph-hub"
readonly SETUP_HOST_SCRIPT="/usr/local/bin/setup-ceph-host.sh"
readonly CREATE_FROM_SPEC_SCRIPT="/usr/local/bin/create-from-spec.sh"

# --- Helper Functions ---
log_info() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] INFO: $1"
}

log_error() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1" >&2
}

# Load image metadata
load_image() {
    local image_name=$1
    local metadata_file="$IMAGE_DIR/${image_name}.json"
    local spec_file="$IMAGE_DIR/${image_name}.yaml"
    
    if [ ! -f "$metadata_file" ]; then
        log_error "Image metadata not found: $metadata_file"
        return 1
    fi
    
    # Check if this is a spec-based image
    local has_spec_file=$(jq -r '.specFile // empty' "$metadata_file")
    
    if [ -n "$has_spec_file" ]; then
        # Spec-based image - verify spec file exists
        if [ ! -f "$spec_file" ]; then
            log_error "Image spec file not found: $spec_file"
            return 1
        fi
        log_info "Spec-based image detected" >&2
        echo "$metadata_file|$spec_file"
    else
        # Regular image - no spec file needed
        log_info "Regular image (no spec file)" >&2
        echo "$metadata_file|"
    fi
    
    return 0
}

# Setup all hosts
setup_hosts() {
    local hosts_json=$1
    local num_hosts=$(echo "$hosts_json" | jq '. | length')
    
    log_info "Setting up $num_hosts hosts..."
    
    for ((i=0; i<num_hosts; i++)); do
        local host_ip=$(echo "$hosts_json" | jq -r ".[$i].ip")
        local host_pass=$(echo "$hosts_json" | jq -r ".[$i].password")
        
        log_info "Setting up host $((i+1))/$num_hosts: $host_ip"
        
        # Check if already setup
        if ssh -o BatchMode=yes -o ConnectTimeout=5 root@$host_ip "echo connected" &>/dev/null; then
            log_info "Host $host_ip is already setup (SSH accessible)"
        else
            log_info "Host $host_ip needs setup, running setup-ceph-host.sh..."
            
            # Export password for setup-host script to use
            # If individual host password is provided, use it; otherwise use HUB_PASSWORD env var
            if [ -n "$host_pass" ] && [ "$host_pass" != "null" ]; then
                export HUB_PASSWORD="$host_pass"
            fi
            
            "$SETUP_HOST_SCRIPT" "$host_ip" || {
                log_error "Failed to setup host $host_ip"
                return 1
            }
        fi
    done
    
    log_info "All hosts setup successfully"
    return 0
}

# Generate final spec from template
generate_final_spec() {
    local template_file=$1
    local cluster_name=$2
    local hosts_json=$3
    local output_file=$4
    
    log_info "Generating final spec file..."
    
    # Copy template
    cp "$template_file" "$output_file"
    
    # Replace cluster name
    sed -i "s/{CLUSTER_NAME}/$cluster_name/g" "$output_file"
    
    # Replace host IPs and hostnames
    local num_hosts=$(echo "$hosts_json" | jq '. | length')
    for ((i=0; i<num_hosts; i++)); do
        local node_num=$((i+1))
        local host_ip=$(echo "$hosts_json" | jq -r ".[$i].ip")
        local hostname=$(echo "$hosts_json" | jq -r ".[$i].hostname")
        
        sed -i "s/{NODE_IP_${node_num}}/$host_ip/g" "$output_file"
        sed -i "s/{HOSTNAME_${node_num}}/$hostname/g" "$output_file"
    done
    
    log_info "Final spec generated: $output_file"
}

# Update image deployment counter
update_deployment_counter() {
    local image_name=$1
    local cluster_name=$2
    local timestamp=$3
    local metadata_file="$IMAGE_DIR/${image_name}.json"
    
    local temp_file=$(mktemp)
    
    jq --arg cluster "$cluster_name" \
       --arg timestamp "$timestamp" \
       '.deployments.count += 1 |
        .deployments.clusters += [{
            cluster_name: $cluster,
            deployed_at: $timestamp,
            status: "active"
        }]' "$metadata_file" > "$temp_file"
    
    mv "$temp_file" "$metadata_file"
    log_info "Updated deployment counter for image: $image_name"
}

# Main function
main() {
    local image_name=""
    local cluster_name=""
    local hosts_json=""
    local dash_user="admin"
    local dash_pass=""
    local extra_args=""
    
    # Parse arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --image-name)
                image_name="$2"
                shift 2
                ;;
            --cluster-name)
                cluster_name="$2"
                shift 2
                ;;
            --hosts)
                hosts_json="$2"
                shift 2
                ;;
            --dash-user)
                dash_user="$2"
                shift 2
                ;;
            --dash-pass)
                dash_pass="$2"
                shift 2
                ;;
            --ceph-version)
                # Capture for logging, version is in image
                shift 2
                ;;
            *)
                log_error "Unknown parameter: $1"
                echo "Usage: $0 --image-name <name> --cluster-name <name> --hosts <json> --dash-user <user> --dash-pass <pass>"
                exit 1
                ;;
        esac
    done
    
    # Validate inputs
    if [ -z "$image_name" ] || [ -z "$cluster_name" ] || [ -z "$hosts_json" ]; then
        log_error "Missing required parameters"
        echo "Usage: $0 --image-name <name> --cluster-name <name> --hosts <json> --dash-user <user> --dash-pass <pass>"
        exit 1
    fi
    
    log_info "Starting deployment from image: $image_name"
    log_info "New cluster name: $cluster_name"
    
    # Load image
    local image_files=$(load_image "$image_name")
    if [ $? -ne 0 ]; then
        exit 1
    fi
    
    local metadata_file=$(echo "$image_files" | cut -d'|' -f1)
    local spec_template=$(echo "$image_files" | cut -d'|' -f2)
    
    # Validate host count matches image requirements
    local required_nodes=$(jq -r '.nodes // .cluster_config.nodes // 0' "$metadata_file")
    local provided_nodes=$(echo "$hosts_json" | jq '. | length')
    
    if [ "$required_nodes" != "$provided_nodes" ] && [ "$required_nodes" != "0" ]; then
        log_error "Image requires $required_nodes nodes but $provided_nodes were provided"
        exit 1
    fi
    
    log_info "Image requires $required_nodes nodes, validated"
    
    # Setup all hosts
    if ! setup_hosts "$hosts_json"; then
        log_error "Host setup failed"
        exit 1
    fi
    
    # Generate final spec file
    local final_spec="/tmp/${cluster_name}-spec.yaml"
    generate_final_spec "$spec_template" "$cluster_name" "$hosts_json" "$final_spec"
    
    # Set environment variables for dashboard credentials
    export HUB_DASHBOARD_USER="$dash_user"
    export HUB_DASHBOARD_PASS="$dash_pass"
    
    # Deploy cluster using create-from-spec
    log_info "Deploying cluster using create-from-spec.sh..."
    "$CREATE_FROM_SPEC_SCRIPT" "$cluster_name" "$final_spec" $extra_args
    
    if [ $? -eq 0 ]; then
        log_info "Cluster deployed successfully!"
        
        # Update deployment counter
        local timestamp=$(date -Iseconds)
        update_deployment_counter "$image_name" "$cluster_name" "$timestamp"
        
        # Get bootstrap node
        local bootstrap_ip=$(echo "$hosts_json" | jq -r '.[0].ip')
        
        # Output success JSON
        cat <<EOF
{
  "status": "success",
  "cluster_name": "$cluster_name",
  "image_used": "$image_name",
  "hosts_configured": $provided_nodes,
  "spec_file": "$final_spec",
  "bootstrap_node": "$bootstrap_ip",
  "deployment_time": "$timestamp"
}
EOF
    else
        log_error "Cluster deployment failed"
        exit 1
    fi
}

# Run main function
main "$@"
