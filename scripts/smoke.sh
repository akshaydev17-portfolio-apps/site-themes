#!/usr/bin/env bash
# The site-shell smoke check: does the Worker at <base URL> serve this checkout's
# build of the shared files?
#
#   scripts/smoke.sh https://site-shell.<subdomain>.workers.dev
#
# Requests /_site/<build>/site.js, which must be served immutable, and a missing
# /_site/ file, which must be a 404 that is never cached. Only a version carrying
# this build has /_site/<build>/, so the first request is retried for a minute
# while a new version goes live. The workflows run it against an address outside
# any sign-in gate: the live Worker's workers.dev URL, or a pull request's
# Version URL. It sends no credentials, so it cannot check the pre-prod host.
set -euo pipefail

URL="${1:?usage: scripts/smoke.sh <base URL>}"
URL="${URL%/}"
id=$(node -p "require('./shell/generated/build.json').id")

for _ in 1 2 3 4 5 6; do
  if headers=$(curl -fsSI "$URL/_site/$id/site.js"); then
    printf '%s\n' "$headers" | grep -qi 'cache-control: public, max-age=31536000, immutable' \
      || { echo "::error::$URL/_site/$id/site.js is not served immutable"; exit 1; }
    echo "$URL serves build $id"
    miss=$(curl -sSI "$URL/_site/000000000000/site.js") || { echo "::error::could not fetch a missing /_site/ file from $URL"; exit 1; }
    printf '%s\n' "$miss" | head -1 | grep -q ' 404' \
      || { echo "::error::$URL/_site/000000000000/site.js is not a 404"; exit 1; }
    printf '%s\n' "$miss" | grep -qi 'cache-control: no-store' \
      || { echo "::error::$URL answers a missing /_site/ file without cache-control: no-store"; exit 1; }
    echo "$URL answers a missing /_site/ file 404 no-store"
    exit 0
  fi
  sleep 10
done
echo "::error::$URL does not serve /_site/$id/site.js"
exit 1
