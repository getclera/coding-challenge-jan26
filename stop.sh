#!/bin/bash

################################################################################
# Stop Script - Stop Services
################################################################################
#
# Stops all running services.
#
# Usage:
#   ./stop.sh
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

echo -e "${YELLOW}🛑 Stopping matchmaking system...${NC}"

$COMPOSE_CMD down

echo ""
echo -e "${GREEN}✅ All services stopped.${NC}"
echo ""
echo -e "${BLUE}To start again:${NC}"
echo -e "  ${GREEN}./start.sh${NC}"
echo ""
