#!/bin/bash
# RenTEX ngrok tunnel starter
# Run: ./start-tunnel.sh

set -e

PROJECT_DIR="/home/whoami/Desktop/TekNix/OngoingProjects/RenTEX"
NGROK_DOMAIN="unmoralistic-pedro-nonorthographical.ngrok-free.dev"
CLIENT_PORT=5678
API_PORT=6757

cd "$PROJECT_DIR"

echo "=== Starting RenTEX services ==="

# Kill existing ngrok
pkill -f "ngrok.*$CLIENT_PORT" 2>/dev/null || true
sleep 1

# Start API server if not running
if ! curl -s -o /dev/null --max-time 2 http://localhost:$API_PORT/; then
    echo "Starting API server..."
    nohup npm run dev:server > /tmp/rentex-api.log 2>&1 &
    sleep 3
fi

# Start Vite dev server if not running
if ! curl -s -o /dev/null --max-time 2 http://localhost:$CLIENT_PORT/; then
    echo "Starting Vite dev server..."
    nohup npm run dev:client > /tmp/rentex-vite.log 2>&1 &
    sleep 5
fi

# Start ngrok tunnel
echo "Starting ngrok tunnel on $NGROK_DOMAIN..."
nohup ngrok http $CLIENT_PORT --domain=$NGROK_DOMAIN --config /home/whoami/.config/ngrok/ngrok.yml > /tmp/ngrok.log 2>&1 &
sleep 3

# Verify
echo ""
echo "=== Verification ==="
curl -s -o /dev/null -w "Frontend: HTTP %{http_code}\n" -H "ngrok-skip-browser-warning: true" "https://$NGROK_DOMAIN/"
curl -s -o /dev/null -w "API: HTTP %{http_code} (401 = reachable)\n" -H "ngrok-skip-browser-warning: true" "https://$NGROK_DOMAIN/api/auth/session"

echo ""
echo "=== Access URLs ==="
echo "Frontend:  https://$NGROK_DOMAIN"
echo "Login:     demo@rentex.app / demo123"
echo ""
echo "Note: ngrok free tier shows a warning page in browsers."
echo "Click 'Visit site' to proceed, or use curl with -H 'ngrok-skip-browser-warning: true'"
echo ""
echo "To stop: pkill -f 'ngrok.*$CLIENT_PORT'"