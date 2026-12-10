#!/bin/sh
# Runs once, when the container's data volume is first created.
# Creates the least-privilege application role. It cannot bypass row-level security.
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<SQL
CREATE ROLE praxis_app LOGIN PASSWORD '${PRAXIS_APP_PASSWORD}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
GRANT CONNECT ON DATABASE ${POSTGRES_DB} TO praxis_app;
CREATE DATABASE praxis_test OWNER ${POSTGRES_USER};
GRANT CONNECT ON DATABASE praxis_test TO praxis_app;
SQL
