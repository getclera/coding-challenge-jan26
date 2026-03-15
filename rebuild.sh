#!/bin/bash

################################################################################
# Rebuild Script - Rebuild Images After Code Changes
################################################################################
#
# Rebuilds Docker images after you've modified code.
# Use this when you've changed backend/frontend code and need fresh images.
#
# Usage:
#   ./rebuild.sh                        # Rebuild all images
#   ./rebuild.sh matchmaking-backend    # Rebuild only backend
#   ./rebuild.sh matchmaking-frontend   # Rebuild only frontend
#
# Note: Always uses --no-cache for clean builds
#
################################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Detect podman compose command
if command -v podman-compose &> /dev/null; then
    COMPOSE_CMD="podman-compose"
elif command -v podman &> /dev/null; then
    COMPOSE_CMD="podman compose"
else
    echo -e "${RED}✗ Podman not found!${NC}"
    exit 1
fi

SERVICE="${1:-}"
NO_CACHE="--no-cache"  # Always use --no-cache for clean builds

echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║              Rebuilding Docker Images                      ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

if [ -n "$SERVICE" ]; then
    echo -e "${YELLOW}Rebuilding ${SERVICE} (without cache)...${NC}"
    $COMPOSE_CMD build $NO_CACHE $SERVICE
else
    echo -e "${YELLOW}Rebuilding all images (without cache)...${NC}"
    $COMPOSE_CMD build $NO_CACHE
fi

echo ""
echo -e "${GREEN}✅ Rebuild complete!${NC}"
echo ""
echo -e "${BLUE}Next steps:${NC}"
echo -e "  1. Restart services:    ${GREEN}./stop.sh && ./start.sh${NC}"
echo -e "  2. Or just restart one: ${YELLOW}$COMPOSE_CMD restart ${SERVICE:-backend}${NC}"
echo ""
