#!/usr/bin/env bash
# Browser tests against a simulated Supabase (no real accounts or data needed).
# Needs: Python 3 + Playwright (pip install playwright && playwright install chromium)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy \
  NEXT_PUBLIC_BASE_PATH=/jumpymouse-resume NEXT_PUBLIC_CALCOM_LINK=jumpymouse/consultation npm run build >/dev/null
SITE="$(mktemp -d)"; cp -r out "$SITE/jumpymouse-resume"
python3 -m http.server 8088 --directory "$SITE" >/dev/null 2>&1 & SERVER=$!
trap 'kill $SERVER; rm -rf "$SITE"' EXIT
sleep 1
for t in auth_flow stage2_uploads stage3_admin_messaging stage4_checkout stage5_scheduling stage6_public_pages; do
  echo "=== $t ==="; python3 "tests/browser/$t.py"
done
