#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
# Never replace a configured demo. Atomic creation keeps concurrent invocations safe.
if [ -e .env ]; then
    echo "Existing .env retained."
    exit 0
fi
draft=$(mktemp ./.env.generated.XXXXXX)
trap 'rm -f "$draft"' EXIT
{
    printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 32)"
    printf 'SECRET_KEY=%s\n' "$(openssl rand -hex 48)"
    printf 'SEED_DEMO_ACCOUNTS=false\n'
    printf 'VAPID_PUBLIC_KEY=\nVAPID_PRIVATE_KEY=\nVAPID_SUBJECT=\n'
} > "$draft"
if ln "$draft" .env; then
    echo "Created .env with fresh local keys."
else
    test -f .env
    echo "Existing .env retained."
fi
