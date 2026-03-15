#!/bin/bash

################################################################################
# Reset Database Script
################################################################################
#
# This script resets the SurrealDB database to its initial state by:
# 1. Clearing all existing data
# 2. Loading the 40 verified fruits from dataset-modified.json
#
# Usage:
#   ./reset_db.sh
#
# Prerequisites:
#   - SurrealDB must be running (start system first)
#   - Deno must be installed
#
################################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║              Reset Database to Initial State               ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Check if SurrealDB is running
echo -e "${YELLOW}[1/3] Checking if SurrealDB is running...${NC}"
if ! curl -s -f http://localhost:8000/health > /dev/null 2>&1; then
    echo -e "${RED}✗ SurrealDB is not running!${NC}"
    echo -e "${YELLOW}  Please start the system first:${NC}"
    echo -e "${YELLOW}    ./start_matchmaking.sh${NC}"
    echo -e "${YELLOW}  or:${NC}"
    echo -e "${YELLOW}    podman-compose up -d${NC}"
    exit 1
fi
echo -e "${GREEN}✓ SurrealDB is running${NC}"
echo ""

# Check if Deno is installed
echo -e "${YELLOW}[2/3] Checking for Deno...${NC}"
if ! command -v ~/.deno/bin/deno &> /dev/null; then
    echo -e "${RED}✗ Deno not found at ~/.deno/bin/deno${NC}"
    echo -e "${YELLOW}  Please install Deno: https://deno.land/${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Deno found${NC}"
echo ""

# Run database setup script
echo -e "${YELLOW}[3/3] Resetting database...${NC}"
echo -e "${BLUE}  This will:${NC}"
echo -e "${BLUE}  - Clear all existing fruits${NC}"
echo -e "${BLUE}  - Clear all existing matches${NC}"
echo -e "${BLUE}  - Load 40 verified fruits from dataset${NC}"
echo ""

~/.deno/bin/deno run --allow-net --allow-read --allow-env scripts/setup-database.ts

echo ""
echo -e "${GREEN}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║           ✅ Database Reset Complete! ✅                   ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}Database now contains:${NC}"
echo -e "${GREEN}  • 40 verified fruits (20 apples + 20 oranges)${NC}"
echo -e "${GREEN}  • 0 generated fruits${NC}"
echo -e "${GREEN}  • 0 matches${NC}"
echo ""
echo -e "${BLUE}Next steps:${NC}"
echo -e "  • Frontend: ${GREEN}http://localhost:3000${NC}"
echo -e "  • Generate fruits manually or wait for scheduler${NC}"
echo ""
