#!/usr/bin/env bash
set -euo pipefail

repo_root=$(dirname "$(readlink -f "$0")")
service=ceph-hub.service

build_frontends() {
    for ui in frontend client-frontend; do
        npm ci --prefix "$repo_root/$ui"
        npm run build --prefix "$repo_root/$ui"
    done
}

ready() {
    curl --fail --silent --show-error --retry 10 --retry-connrefused --max-time 5 \
        http://127.0.0.1:4000/api/v1/health/ready
}

case "${1:-deploy}" in
    build) build_frontends ;;
    start|restart) systemctl "$1" "$service"; ready ;;
    stop|status) systemctl "$1" "$service" ;;
    logs) tail -F /var/log/ceph-hub/backend.log ;;
    deploy)
        build_frontends
        npm ci --prefix "$repo_root/backend"
        systemctl restart "$service"
        ready
        ;;
    help|--help|-h) echo "Usage: $0 {deploy|build|start|stop|restart|status|logs}" ;;
    *) echo "Unknown command: $1" >&2; exit 2 ;;
esac
