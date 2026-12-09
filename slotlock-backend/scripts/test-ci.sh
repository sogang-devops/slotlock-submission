#!/usr/bin/env bash
# Run only on a Jenkins agent or developer machine with a local Docker engine.
set -euo pipefail
cd "$(dirname "$0")/.."
run_id=$(openssl rand -hex 8)
image="slotlock-demo-ci:$run_id"
db="slotlock-ci-db-$run_id"
network="slotlock-ci-$run_id"
reports="${REPORTS_DIR:-$PWD/reports}"
mkdir -p "$reports"
cleanup() {
    docker rm -fv "$db" >/dev/null 2>&1 || true
    docker network rm "$network" >/dev/null 2>&1 || true
    docker image rm "$image" >/dev/null 2>&1 || true
}
trap cleanup EXIT
docker build -t "$image" .
docker network create "$network" >/dev/null
export POSTGRES_PASSWORD=$(openssl rand -hex 32)
docker run -d --name "$db" --network "$network" --network-alias db \
    -e POSTGRES_USER=demo -e POSTGRES_PASSWORD -e POSTGRES_DB=slotlock_test postgres:16-alpine >/dev/null
for attempt in {1..30}; do
    if docker exec "$db" pg_isready -h 127.0.0.1 -U demo -d slotlock_test >/dev/null; then break; fi
    sleep 2
done
docker exec "$db" pg_isready -h 127.0.0.1 -U demo -d slotlock_test >/dev/null
docker exec "$db" createdb -U demo slotlock_migration
export TEST_DATABASE_URL="postgresql+psycopg2://demo:$POSTGRES_PASSWORD@db/slotlock_test"
export DATABASE_URL="postgresql+psycopg2://demo:$POSTGRES_PASSWORD@db/slotlock_migration"
export SECRET_KEY=$(openssl rand -hex 48)
docker run --rm --network "$network" \
    -e DATABASE_URL -e TEST_DATABASE_URL -e SECRET_KEY -e REDIS_ENABLED=false \
    -v "$reports:/reports" "$image" sh -ec '
        python -m pip install --quiet coverage==7.6.10
        printf "[run]\nrelative_files = True\nsource = app,alembic\n" > .coveragerc
        coverage run -m alembic upgrade head
        coverage run --append -m pytest -q --junitxml=/reports/junit.xml
        coverage xml -o /reports/coverage.xml
    '
