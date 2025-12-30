#!/bin/bash
# List VMs on Hypervisor
# Returns JSON array of VMs with their state

set -e

# Check if virsh is installed
if ! command -v virsh &> /dev/null; then
    echo '{"status":"error","message":"virsh not installed"}'
    exit 1
fi

# List all VMs and format as JSON
virsh list --all 2>/dev/null | tail -n +3 | awk '
BEGIN {
    print "["
    first = 1
}
NF > 0 {
    if (!first) print ","
    first = 0
    # Extract: ID, Name, State
    id = ($1 == "-") ? "null" : $1
    name = $2
    state = ""
    for (i = 3; i <= NF; i++) {
        state = state $i " "
    }
    gsub(/^[ \t]+|[ \t]+$/, "", state)  # trim
    printf "  {\"id\":%s,\"name\":\"%s\",\"state\":\"%s\"}", id, name, state
}
END {
    print ""
    print "]"
}
'
