#!/bin/bash
set -e

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${YELLOW}Running pre-commit hook...${NC}"

# Get the git root directory
ROOT_DIR=$(git rev-parse --show-toplevel)
cd "$ROOT_DIR"

# Check if the build works first - run build with output directed to null
echo -e "${YELLOW}Checking if build passes...${NC}"
if npm run build --silent > /dev/null 2>&1; then
  echo -e "${GREEN}✓ Build successful${NC}"
else
  echo -e "${RED}✗ Build failed. Commit aborted.${NC}"
  echo -e "${YELLOW}Please fix build errors before committing.${NC}"
  exit 1
fi

# Check if environment files exist and encrypt them
if [ -f .env.dev ]; then
  echo -e "${GREEN}Encrypting .env.dev to .env.dev.ekon...${NC}"
  make encrypt-dev
  # Stage the encrypted file
  git add .env.dev.ekon
  echo -e "${GREEN}✓ Successfully encrypted and staged .env.dev.ekon${NC}"
else
  echo -e "${YELLOW}⚠ .env.dev not found, skipping encryption${NC}"
fi

if [ -f .env.prod ]; then
  echo -e "${GREEN}Encrypting .env.prod to .env.prod.ekon...${NC}"
  make encrypt-prod
  # Stage the encrypted file
  git add .env.prod.ekon
  echo -e "${GREEN}✓ Successfully encrypted and staged .env.prod.ekon${NC}"
else
  echo -e "${YELLOW}⚠ .env.prod not found, skipping encryption${NC}"
fi

# Make sure no .env files are accidentally committed
if git diff --cached --name-only | grep -E '\.env\.(dev|prod)$'; then
  echo -e "${RED}ERROR: Trying to commit .env.dev or .env.prod files.${NC}"
  echo -e "${RED}These files should not be committed. Only the encrypted .ekon files should be committed.${NC}"
  echo -e "${YELLOW}The commit has been aborted.${NC}"
  exit 1
fi

echo -e "${GREEN}✓ Pre-commit hook completed successfully${NC}"
exit 0
