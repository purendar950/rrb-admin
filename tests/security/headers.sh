#!/usr/bin/env bash
set -euo pipefail
fail=0
check() {
  if ! grep -qi -- "$2" "$1"; then echo "MISSING in $1: $2"; fail=1; fi
}
check _headers "Content-Security-Policy"
check _headers "frame-ancestors 'none'"
check _headers "Referrer-Policy: no-referrer"
check _headers "X-Content-Type-Options: nosniff"
check _headers "Strict-Transport-Security"
check _headers "Permissions-Policy"
check index.html "Content-Security-Policy"
check index.html 'script-src .self.'
if grep -q "Access-Control-Allow-Origin: \*" supabase/functions/_shared/server.js; then
  echo "Wildcard CORS in server.js"; fail=1
fi
if [ "$fail" -ne 0 ]; then exit 1; fi
echo "Security headers OK."
