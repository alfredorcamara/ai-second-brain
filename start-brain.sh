#!/usr/bin/env sh
# ========================================================
#   AI Second Brain — Live Server (macOS & Linux)
#   Uso / Usage: sh start-brain.sh [--pt | --en]
#                ./start-brain.sh [--pt | --en]
# ========================================================

set -e

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
cd "$SCRIPT_DIR"

echo "========================================================"
echo "  AI Second Brain — Live Server (PT / EN)"
echo "  Iniciando servidor dinamico / Starting dynamic server"
echo "========================================================"
echo ""

if ! command -v node >/dev/null 2>&1; then
    echo "❌ Node.js nao encontrado no PATH / Node.js not found in PATH." >&2
    echo "   Instale Node.js 18+ em / Install Node.js 18+ from: https://nodejs.org" >&2
    exit 1
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)"
case "$NODE_MAJOR" in
    ''|*[!0-9]*) NODE_MAJOR=0 ;;
esac

if [ "$NODE_MAJOR" -lt 18 ]; then
    NODE_VER="$(node -v 2>/dev/null || echo 'unknown')"
    echo "❌ Versao do Node.js incompativel (${NODE_VER}). Requer Node.js 18+." >&2
    echo "   Incompatible Node.js version (${NODE_VER}). Node.js 18+ is required." >&2
    echo "   Atualize em / Upgrade at: https://nodejs.org" >&2
    exit 1
fi

exec node server.js "$@"
