#!/bin/bash
# RenTEX ngrok tunnel starter
# Run: ./start-tunnel.sh

set -e

PROJECT_DIR="/home/whoami/Desktop/TekNix/OngoingProjects/RenTEX"
NGROK_DOMAIN="unmoralistic-pedro-nonorthographical.ngrok-free.dev"
CLIENT_PORT=5174
API_PORT=3000

cd "$PROJECT_DIR"

echo "=== Starting RenTEX services ==="

# Kill existing ngrok
pkill -f "ngrok.*$CLIENT_PORT" 2>/dev/null || true
sleep 1

# Start API server if not running
if ! curl -s http://localhost:$API_PORT/health >/dev/null 2>&1; then
    echo "Starting API server..."
    nohup npm run dev:server > /tmp/rentex-api.log 2>&1 &
    sleep 3
fi

# Start Vite dev server if not running
if ! curl -s http://localhost:$CLIENT_PORT/ >/dev/null 2>&1; then
    echo "Starting Vite dev server..."
    nohup npm run dev:client > /tmp/rentex-vite.log 2>&1 &
    sleep 5
fi

# Start ngrok tunnel
echo "Starting ngrok tunnel on $NGROK_DOMAIN..."
nohup ngrok http $CLIENT_PORT --domain=$NGROK_DOMAIN > /tmp/ngrok.log 2>&1 &
sleep 3

# Verify
echo ""
echo "=== Verification ==="
curl -s -H "ngrok-skip-browser-warning: true" "https://$NGROK_DOMAIN/" | head -1 && echo "Frontend: OK" || echo "Frontend: FAIL"
curl -s -H "ngrok-skip-browser-warning: true" "https://$NGROK_DOMAIN/api/health" | head -1 && echo "API: OK" || echo "API: FAIL"
curl -s -H "ngrok-skip-browser-warning: true" "https://$NGROK_DOMAIN/api/dashboard/combined?startDate=2026-11-01&endDate=2026-11-30" | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'Dashboard API: OK ({len(d[\"data\"][\"units\"])} units)')" 2>/dev/null && echo "Dashboard API: OK" || echo "Dashboard API: FAIL"

echo ""
echo "=== Access URLs ==="
echo "Frontend:  https://$NGROK_DOMAIN"
echo "Login:     demo@rentex.app / demo123"
echo ""
echo "Note: ngrok free tier shows a warning page in browsers."
echo "Click 'Visit site' to proceed, or use curl with -H 'ngrok-skip-browser-warning: true'"
echo ""
echo "To stop: pkill -f 'ngrok.*$CLIENT_PORT'"