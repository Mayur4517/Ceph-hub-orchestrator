#!/bin/bash
#
# setup-ceph-host.sh
#
# Automates ssh-copy-id AND installs base packages.
# NOW: Automatically installs 'sshpass' on the hub if missing.

# --- Exit on error ---
set -e

# --- Constants ---
readonly ADMIN_USER="root"
readonly SSH_KEY_FILE="/root/.ssh/id_rsa"
readonly SSH_PUB_KEY_PATH="/root/.ssh/id_rsa.pub"
readonly PACKAGES="podman lvm2 lvm2-devel cephadm curl cockpit chrony"

# --- Main Function ---
main() {
    #
    # --- [1/5] NEW: HUB DEPENDENCY CHECK ---
    #
    # Check if 'sshpass' is installed on *this* machine (the hub)
    if ! command -v sshpass &> /dev/null; then
        echo "--- 'sshpass' not found on the hub node. Installing it now... ---"
        # We assume the hub is also an apt-based (Ubuntu/Debian) system
        apt update
        apt install -y sshpass
        echo "--- 'sshpass' installed. Continuing... ---"
    fi
    # --- END NEW LOGIC ---

    local new_host=$1
    local password="" # Initialize empty password

    if [ -z "$new_host" ]; then
      echo "Error: No host specified." >&2
      echo "Usage: $0 <new-host-ip-or-name>" >&2
      exit 1
    fi

    # --- [2/5] CHECK FOR AND GENERATE HUB SSH KEY ---
    if [ ! -f "$SSH_PUB_KEY_PATH" ]; then
        echo "Warning: Hub public key not found at $SSH_PUB_KEY_PATH" >&2
        echo "Generating new SSH keypair for the hub node..." >&2
        
        mkdir -p /root/.ssh
        chmod 700 /root/.ssh
        
        ssh-keygen -t rsa -b 4096 -f "$SSH_KEY_FILE" -N ""
        
        echo "Hub key successfully generated."
    fi

    echo "--- [3/5] Preparing to copy SSH key to $ADMIN_USER@$new_host ---"

    # --- Password Logic ---
    # --- Password Logic ---
    if [ -n "$HUB_PASSWORD" ]; then
        echo "Using password provided from --password flag (or env)."
        password="$HUB_PASSWORD"
    else
        # Check if we can already SSH without a password
        if ssh -n -i "$SSH_KEY_FILE" -o BatchMode=yes -o ConnectTimeout=5 "$ADMIN_USER@$new_host" "echo 'SSH OK'" >/dev/null 2>/dev/null; then
            echo "Passwordless SSH already configured for $new_host. Skipping password prompt."
            password="" # No password needed
        else
            # Check if we are in an interactive shell
            if [ -t 0 ]; then
                echo "You will be prompted for the $ADMIN_USER password one time."
                read -s -p "Enter password for $ADMIN_USER@$new_host: " password
                echo "" # Newline after password prompt

                if [ -z "$password" ]; then
                    echo "Error: No password provided. Aborting." >&2
                    exit 1
                fi
            else
                echo "Error: Password required for non-interactive setup (HUB_PASSWORD not set and no SSH key)." >&2
                exit 1
            fi
        fi
    fi
    # --- End Password Logic ---

    if [ -n "$password" ]; then
        echo "Sending key..."
        sshpass -p "$password" ssh-copy-id -i "$SSH_PUB_KEY_PATH" -o StrictHostKeyChecking=no "$ADMIN_USER@$new_host"
        echo "SSH key sent."
    else
        echo "Skipping key copy (already accessible)."
    fi
    
    echo "--- [4/5] Installing prerequisites on $new_host ($PACKAGES) ---"
    # We can now SSH without a password to run this
    ssh "$ADMIN_USER@$new_host" "apt update && apt install -y $PACKAGES"
    
    # Verify LVM tools are installed
    echo "Verifying LVM tools installation..."
    if ssh "$ADMIN_USER@$new_host" "command -v lvcreate && command -v vgcreate && command -v pvcreate" &>/dev/null; then
        echo "✓ LVM tools verified successfully"
    else
        echo "⚠ Warning: Some LVM tools may be missing. Attempting to install lvm2 package..."
        ssh "$ADMIN_USER@$new_host" "apt install -y lvm2 || dnf install -y lvm2 || yum install -y lvm2"
    fi
    
    echo "Prerequisites installed."

    echo "--- [5/5] Final SSH check ---"
    if ! ssh -n -i "$SSH_KEY_FILE" -o BatchMode=yes -o ConnectTimeout=5 "$ADMIN_USER@$new_host" "echo 'SSH OK'" >/dev/null 2>/dev/null; then
         echo "Error: Passwordless SSH *still* failing after setup. Check password or SSH config." >&2
         exit 1
    fi
    
    echo "✅ Success! Host $new_host is fully prepared."
}

# --- Run the main function ---
main "$@"

# Explicit success exit
exit 0
