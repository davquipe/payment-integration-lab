#!/usr/bin/env bash

set -euo pipefail

RUN_ID="$(date +%s)-$$"

NETWORK="nexus-smoke-${RUN_ID}"
DB="nexus-db-${RUN_ID}"
API="nexus-api-${RUN_ID}"
WEB="nexus-web-${RUN_ID}"

ENV_FILE="$(mktemp)"

cleanup() {
    local status=$?

    if [ "$status" -ne 0 ]; then
        docker logs "$API" 2>/dev/null || true
        docker logs "$WEB" 2>/dev/null || true
        docker logs "$DB" 2>/dev/null || true
    fi

    docker rm -f -v "$API" "$WEB" "$DB" \
        >/dev/null 2>&1 || true

    docker network rm "$NETWORK" \
        >/dev/null 2>&1 || true

    rm -f "$ENV_FILE"
}

trap cleanup EXIT

random_hex() {
    node -p \
        "require('node:crypto').randomBytes($1).toString('hex')"
}

DB_PASSWORD="$(random_hex 24)"
JWT_SECRET="$(random_hex 32)"
STRIPE_SECRET="$(random_hex 48)"
WEBHOOK_SECRET="$(random_hex 32)"

cat > "$ENV_FILE" <<EOF
NODE_ENV=production
PORT=3000
API_PREFIX=api
CORS_ORIGIN=https://nexus.example.com
DATABASE_URL=postgresql://payment_user:${DB_PASSWORD}@${DB}:5432/payment_smoke?schema=public
JWT_ACCESS_SECRET=${JWT_SECRET}
STRIPE_SECRET_KEY=sk_test_${STRIPE_SECRET}
STRIPE_RETURN_BASE_URL=https://nexus.example.com/checkout
STRIPE_WEBHOOK_SECRET=whsec_${WEBHOOK_SECRET}
EOF

echo "Creating isolated Docker network..."

docker network create "$NETWORK" >/dev/null

echo "Starting PostgreSQL..."

docker run -d \
    --name "$DB" \
    --network "$NETWORK" \
    -e POSTGRES_USER=payment_user \
    -e POSTGRES_PASSWORD="$DB_PASSWORD" \
    -e POSTGRES_DB=payment_smoke \
    postgres:18-alpine >/dev/null

READY=false

for attempt in $(seq 1 30); do
    if docker exec "$DB" pg_isready \
        -h 127.0.0.1 \
        -U payment_user \
        -d payment_smoke >/dev/null 2>&1; then
        READY=true
        break
    fi

    sleep 1
done

if [ "$READY" != true ]; then
    echo "PostgreSQL failed to become ready."
    exit 1
fi

echo "Applying database migrations..."

docker run --rm \
    --network "$NETWORK" \
    --env-file "$ENV_FILE" \
    nexus-migrate:local

echo "Starting API..."

docker run -d \
    --name "$API" \
    --network "$NETWORK" \
    --env-file "$ENV_FILE" \
    -p 127.0.0.1:13000:3000 \
    nexus-api:local >/dev/null

echo "Starting frontend..."

docker run -d \
    --name "$WEB" \
    --network "$NETWORK" \
    -p 127.0.0.1:18080:8080 \
    nexus-web:local >/dev/null

echo "Checking API readiness..."

API_READY=false
API_RESPONSE=""

for attempt in $(seq 1 60); do
    RUNNING="$(docker inspect \
        --format '{{.State.Running}}' "$API")"

    if [ "$RUNNING" != true ]; then
        echo "ERROR — API container stopped unexpectedly."
        exit 1
    fi

    if API_RESPONSE="$(curl \
        --fail \
        --silent \
        --connect-timeout 2 \
        --max-time 5 \
        http://127.0.0.1:13000/api/health/ready \
        2>/dev/null)"; then

        if [ -n "$API_RESPONSE" ]; then
            API_READY=true
            break
        fi
    fi

    echo "Waiting for API readiness (${attempt}/60)..."

    sleep 1
done

if [ "$API_READY" != true ]; then
    echo "ERROR — API failed to become ready."
    exit 1
fi

printf '%s' "$API_RESPONSE" \
    | node --input-type=module -e '
        import { readFileSync } from "node:fs";

        const result = JSON.parse(
            readFileSync(0, "utf8")
        );

        if (
            result.status !== "ok" ||
            result.database !== "connected"
        ) {
            throw new Error("API readiness failed");
        }

        console.log("PASS — API and database ready");
    '

echo "Checking production security headers..."

HEADERS="$(curl -fsSI \
    http://127.0.0.1:13000/api/health)"

grep -qi '^strict-transport-security:' \
    <<< "$HEADERS"

echo "PASS — Production HSTS header"

echo "Checking Swagger availability..."

SWAGGER_STATUS="$(curl -s \
    -o /dev/null \
    -w '%{http_code}' \
    http://127.0.0.1:13000/api/docs)"

test "$SWAGGER_STATUS" = "404"

echo "PASS — Swagger disabled in production"

echo "Checking frontend..."

HOME_HTML="$(curl -fsS \
    --retry 10 \
    --retry-connrefused \
    --retry-delay 1 \
    http://127.0.0.1:18080/)"

SPA_HTML="$(curl -fsS \
    http://127.0.0.1:18080/admin/orders)"

test -n "$HOME_HTML"

test "$HOME_HTML" = "$SPA_HTML"

echo "PASS — React SPA routing"

API_STATUS="$(curl -s \
    -o /dev/null \
    -w '%{http_code}' \
    http://127.0.0.1:18080/api/health)"

test "$API_STATUS" = "503"

echo "PASS — API paths do not return SPA HTML"

echo "All Docker smoke tests passed."