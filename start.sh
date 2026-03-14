#!/bin/bash

################################################################################
# Start Script - Run Services
################################################################################
#
# Starts all pre-built services.
# Assumes you've already run ./setup.sh to install and build.
#
# Usage:
#   ./start.sh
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
    echo -e "  Install podman: https://podman.io/"
    exit 1
fi

echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║         Apple & Orange Matchmaking System                  ║${NC}"
echo -e "${BLUE}║              Starting Services                             ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

################################################################################
# Check if images are built
################################################################################

echo -e "${YELLOW}Checking for built images...${NC}"

# Check if images exist
if ! podman images | grep -q "coding-challenge-jan26_matchmaking"; then
    echo -e "${RED}✗ Images not found!${NC}"
    echo -e "${YELLOW}  Please run setup first:${NC}"
    echo -e "${YELLOW}    ./setup.sh${NC}"
    echo ""
    exit 1
fi

echo -e "${GREEN}✓ Images found${NC}"
echo ""

################################################################################
# Start Services
################################################################################

echo -e "${YELLOW}Starting services...${NC}"

$COMPOSE_CMD up -d

echo -e "${GREEN}✓ Services started${NC}"
echo ""

################################################################################
# Wait for Services
################################################################################

echo -e "${YELLOW}Waiting for services to be ready...${NC}"

# Function to check if a service is responding
check_service() {
    local url=$1
    local name=$2
    local max_attempts=30
    local attempt=1

    while [ $attempt -le $max_attempts ]; do
        if curl -s -f "$url" > /dev/null 2>&1; then
            echo -e "${GREEN}✓ $name is ready${NC}"
            return 0
        fi
        echo -ne "  Waiting for $name... ($attempt/$max_attempts)\r"
        sleep 2
        attempt=$((attempt + 1))
    done

    echo -e "${RED}✗ $name failed to start${NC}"
    return 1
}

# Wait for backend
check_service "http://localhost:54321/health" "Backend"

# Wait for SurrealDB
check_service "http://localhost:8000/health" "SurrealDB"

# Wait for Ollama
echo -e "  ${BLUE}Note: Ollama may take 30-60s to load the model...${NC}"
check_service "http://localhost:11434/api/tags" "Ollama"

# Wait a bit more for init to complete
echo -e "  Waiting for database initialization..."
sleep 5

echo ""

################################################################################
# Success!
################################################################################

echo -e "${GREEN}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║                 🎉 All Services Ready! 🎉                  ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}Access the application:${NC}"
echo -e "  🌐 Frontend Dashboard:  ${GREEN}http://localhost:3000${NC}"
echo -e "  🔧 Backend API:         ${GREEN}http://localhost:54321${NC}"
echo -e "  💾 SurrealDB:           ${GREEN}http://localhost:8000${NC}"
echo -e "  🤖 Ollama:              ${GREEN}http://localhost:11434${NC}"
echo ""
echo -e "${BLUE}Useful commands:${NC}"
echo -e "  📊 View logs:           ${YELLOW}$COMPOSE_CMD logs -f${NC}"
echo -e "  🔍 Check status:        ${YELLOW}$COMPOSE_CMD ps${NC}"
echo -e "  🛑 Stop services:       ${YELLOW}./stop.sh${NC}"
echo -e "  🔄 Reset database:      ${YELLOW}./reset_db.sh${NC}"
echo ""
echo -e "${GREEN}Happy matchmaking! 🍎🍊${NC}"
