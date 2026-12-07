#!/usr/bin/env bash
# Replays every migration on a throwaway local Postgres database, then runs the
# SQL test files given (default: all supabase/tests/*_tests.sql that are
# migration-backed, i.e. start with "-- requires: full-replay").
#
#   scripts/test-db.sh                       # all full-replay suites
#   scripts/test-db.sh supabase/tests/access_matrix_tests.sql
#
# Needs a local Postgres 15+ reachable as the `postgres` superuser (CI starts a
# service container; locally `service postgresql start`). PGHOST/PGUSER/
# PGPASSWORD are honoured. A failing assertion RAISEs and the script exits 1.
set -euo pipefail
cd "$(dirname "$0")/.."
DB="${LEDGERX_TEST_DB:-ledgerx_test}"
PSQL=(psql -X -q -v ON_ERROR_STOP=1)
if [ -z "${PGHOST:-}" ] && [ "$(id -u)" = "0" ] && id postgres >/dev/null 2>&1; then
  run() { su postgres -c "$(printf '%q ' "$@")"; }
else
  run() { "$@"; }
fi
export PGUSER="${PGUSER:-postgres}"

run dropdb --if-exists "$DB" >/dev/null 2>&1 || true
run createdb "$DB"
run "${PSQL[@]}" -d "$DB" < supabase/tests/platform_stub.sql >/dev/null
for f in supabase/migrations/*.sql; do
  if ! out=$(run "${PSQL[@]}" -d "$DB" < "$f" 2>&1); then
    echo "migration failed: $f"; echo "$out" | grep -E 'ERROR|error' | head -5; exit 1
  fi
done
echo "replayed $(ls supabase/migrations/*.sql | wc -l) migrations"

if [ "$#" -gt 0 ]; then files=("$@"); else
  mapfile -t files < <(grep -l '^-- requires: full-replay' supabase/tests/*_tests.sql)
fi
fail=0
for t in "${files[@]}"; do
  if out=$(run "${PSQL[@]}" -d "$DB" < "$t" 2>&1); then
    echo "$out" | grep -E '^(NOTICE:  )?(✓|PASS)' | sed 's/^NOTICE:  //' || true
    echo "ok  $t"
  else
    echo "$out" | sed 's/^NOTICE:  //' | grep -vE '^\s*$' | tail -15
    echo "FAIL $t"; fail=1
  fi
done
run dropdb "$DB" >/dev/null 2>&1 || true
exit $fail
