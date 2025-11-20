#!/bin/bash

echo "🔧 Fixing FORGE API Issues..."

# Kill any existing process on port 3001
echo "Checking for processes on port 3001..."
PID=$(lsof -ti:3001)
if [ ! -z "$PID" ]; then
    echo "Killing existing process on port 3001 (PID: $PID)"
    kill -9 $PID
    sleep 2
fi

# Clean up
echo "Cleaning up old installations..."
rm -rf node_modules
rm -f package-lock.json
rm -f pnpm-lock.yaml

# Install with npm directly (avoiding pnpm conflicts)
echo "Installing dependencies with npm..."
npm install --force
npm install axios colors --save

# Create data directories
echo "Creating data directories..."
mkdir -p data/tcode-index
mkdir -p data/contracts
mkdir -p ../../generated

echo ""
echo "✅ Fixed! Starting server..."
echo ""

# Start the server
node src/server.js
