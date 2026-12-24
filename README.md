# enterprise-chat-assistant-prototype

> **Sanitised reference implementation.** This is a public copy of a private client project. Client, product and people names, hosts, keys and all data are replaced with made-up values; no client data, screenshots or source files are included. Git history starts fresh.

## NextJS Deployment
- Deployment Scripts
    - ./shell/dev.sh <branch_to_deploy_from>
    - ./shell/prod.sh <branch_to_deploy_from>
    - Can be found at [Shell/prod.sh](./shell/prod.sh)
- Leverages Makefile 
    - [Makefile](./Makefile)

## Ekon setup 
- Flow: 
    - Generate keys: npm run generate-keys (run once)
    - Encrypt: npm run encrypt:dev
    - Decrypt: npm run decrypt:dev
    - Everything is handled byy [Pre commit hook](./hooks/pre-commit.sh)
- can be found at [Ekon Documentation](./docs/EKON.md)

## Containers 
- Docker Compose:
    - [docker-compose-dev.yaml](./docker-compose-dev.yaml)
    - [docker-compose-prod.yaml](./docker-compose-prod.yaml)
- Dockerfile:
    - [Dockerfile.dev](./Dockerfile.dev)
        - Uses port 3000
    - [Dockerfile.prod](./Dockerfile)
        - Uses port 3001 of the host machine

## Nginx Proxy Manager
It's a simple dockerized Nginx Proxy Manager that helps us port forward to our containers.
    - Configuration can be found in <server>/root/nginx-proxy ( Bro, Please do not interfere here without server or devops person, please )
    - For connecting to containers, use <public_ip>:81 for the dashboard. Password would be shared on email.

## MongoDB
- Running mongoDB replicaSets as container "mongo-replica", can be found in <server>/home/ubuntu/repos/mongo-replicaset
- MongoDB Scripts for creating the same can be found in <server>/home/ubuntu/Scripts/mongodb_backup.sh (for backup generation)
- Backup dumps available in <server>/home/ubuntu/mongo_backups

## Comments for devOps Team
- Create different users with roles and access levels