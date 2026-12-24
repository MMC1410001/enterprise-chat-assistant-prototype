#!/bin/bash
set -e

echo "Running production Release script\n"
export NODE_OPTIONS="--max-old-space-size=4096"

BRANCH=${1:-dev}

echo "Switching to branch '$BRANCH'..."
git checkout "$BRANCH"

echo "Pulling latest changes for '$BRANCH' from 'origin'..."
git pull origin "$BRANCH"

echo "Decrypting .env.prod.ekon to .env.local..."
make decrypt-prod

echo "Copying .env.prod to .env.local..."
cp .env.prod .env.local

echo "Building application..."
docker-compose -p Prod_Acmeassist -f docker-compose-prod.yaml build --build-arg NODE_ENV=production

echo "Removing existing Docker containers and volumes..."
docker-compose -p Prod_Acmeassist -f docker-compose-prod.yaml down -v --remove-orphans

echo "Building and starting docker-compose services..."
docker-compose -p Prod_Acmeassist -f docker-compose-prod.yaml up -d

echo "Deleting the temporary environment files..."
rm .env.local && rm .env.prod

echo "Script completed successfully."
