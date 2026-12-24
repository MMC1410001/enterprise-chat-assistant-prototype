#!/bin/bash
set -e

echo "Running Dev Release script\n"
export NODE_OPTIONS="--max-old-space-size=4096"

BRANCH=${1:-dev}

echo "Switching to branch '$BRANCH'..."
git checkout "$BRANCH"

echo "Pulling latest changes for '$BRANCH' from 'origin'..."
git pull origin "$BRANCH"

echo "Decrypting .env.dev.ekon to .env.local..."
make decrypt-dev # .env.dev.ekon ==> .env.dev

echo "Copying .env.dev to .env.local..."
cp .env.dev .env.local # .env.dev ==> .env.local

echo "Building application..."
docker-compose -p Dev_Acmeassist -f docker-compose-dev.yaml build

echo "Removing existing Docker containers and volumes..."
docker-compose -p Dev_Acmeassist -f docker-compose-dev.yaml down -v --remove-orphans

echo "Building and starting docker-compose services..."
docker-compose -p Dev_Acmeassist -f docker-compose-dev.yaml up -d

echo "Deleting the temporary environment files..."
rm .env.local && rm .env.dev

echo "Script completed successfully." 
