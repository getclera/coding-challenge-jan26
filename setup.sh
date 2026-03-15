#!/bin/bash

################################################################################
# Setup Script - One-Time Installation
################################################################################
#
# This script performs one-time setup:
# 1. Checks prerequisites (podman/docker)
# 2. Installs frontend dependencies
# 3. Builds all Docker images
#
# Run this ONCE before first use, or after major changes.
# After setup, use ./start.sh to run the system.
#
# Usage:
#   ./setup.sh              # Use podman (default)
#   ./setup.sh docker       # Use docker
#   ./setup.sh podman gpu   # Use GPU for Ollama
#
################################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
COMPOSE_CMD="${1:-podman-compose}"
USE_GPU="${2:-cpu}"

if [ "$1" = "docker" ]; then
    COMPOSE_CMD="docker-compose"
fi

echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║         Apple & Orange Matchmaking System                  ║${NC}"
echo -e "${BLUE}║              One-Time Setup & Build                        ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

################################################################################
# Step 1: Check Prerequisites
################################################################################

echo -e "${YELLOW}[1/3] Checking prerequisites...${NC}"

# Check for podman or docker
if ! command -v podman &> /dev/null && ! command -v docker &> /dev/null; then
    echo -e "${RED}✗ Neither podman nor docker found!${NC}"
    echo -e "  Please install one of them:"
    echo -e "  - Podman: https://podman.io/getting-started/installation"
    echo -e "  - Docker: https://docs.docker.com/get-docker/"
    exit 1
fi

# Set compose command based on what's available
if [ "$COMPOSE_CMD" = "podman-compose" ]; then
    if ! command -v podman-compose &> /dev/null; then
        echo -e "${YELLOW}⚠ podman-compose not found, checking for podman...${NC}"
        if command -v podman &> /dev/null; then
            echo -e "${YELLOW}  Using 'podman compose' instead${NC}"
            COMPOSE_CMD="podman compose"
        else
            echo -e "${RED}✗ podman not found!${NC}"
            exit 1
        fi
    fi
fi

echo -e "${GREEN}✓ Container runtime: $COMPOSE_CMD${NC}"

# Check for pnpm (for frontend dependencies)
if ! command -v pnpm &> /dev/null; then
    echo -e "${YELLOW}⚠ pnpm not found. Will install via npm if needed.${NC}"
fi

echo ""

################################################################################
# Step 2: Install Frontend Dependencies
################################################################################

echo -e "${YELLOW}[2/3] Installing frontend dependencies...${NC}"

cd frontend

if [ ! -d "node_modules" ]; then
    echo -e "  Installing packages..."
    if command -v pnpm &> /dev/null; then
        pnpm install
    else
        npm install
    fi
    echo -e "${GREEN}✓ Dependencies installed${NC}"
else
    echo -e "${GREEN}✓ Dependencies already installed${NC}"
fi

cd ..
echo ""

################################################################################
# Step 3: Build Docker Images
################################################################################

echo -e "${YELLOW}[3/3] Building Docker images...${NC}"
echo -e "  Building without cache for clean install..."
echo -e "  This may take a few minutes on first run..."

if [ "$USE_GPU" = "gpu" ]; then
    echo -e "${YELLOW}  Configuring GPU support...${NC}"
    export OLLAMA_COMPUTE=gpu
    export OLLAMA_NUM_PARALLEL=4
else
    export OLLAMA_COMPUTE=cpu
    export OLLAMA_NUM_PARALLEL=1
fi

$COMPOSE_CMD build --no-cache

echo -e "${GREEN}✓ Images built successfully${NC}"
echo ""

################################################################################
# Success!
################################################################################

echo -e "${GREEN}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║                 ✅ Setup Complete! ✅                      ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}Next steps:${NC}"
echo -e "  1. Start the system:    ${GREEN}./start.sh${NC}"
echo -e "  2. Stop when done:      ${GREEN}./stop.sh${NC}"
echo -e "  3. Reset database:      ${GREEN}./reset_db.sh${NC}"
echo ""
echo -e "${BLUE}After code changes:${NC}"
echo -e "  1. Rebuild images:      ${GREEN}./rebuild.sh${NC}"
echo -e "  2. Restart system:      ${GREEN}./stop.sh && ./start.sh${NC}"
echo ""
