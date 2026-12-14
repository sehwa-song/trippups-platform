#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
for path in frontend/.env.local backend/.env .env.deploy; do
  if [[ ! -f "$path" ]]; then
    printf 'Missing deployment configuration: %s\n' "$path" >&2
    exit 1
  fi
done
python3 deploy/check_env.py
docker compose --env-file frontend/.env.local --env-file .env.deploy config --quiet
docker compose --env-file frontend/.env.local --env-file .env.deploy build --pull
docker compose --env-file frontend/.env.local --env-file .env.deploy up -d --wait --wait-timeout 120
docker compose --env-file frontend/.env.local --env-file .env.deploy ps
