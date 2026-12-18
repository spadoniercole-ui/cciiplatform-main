#!/usr/bin/env bash
set -u
export PATH="/c/Users/espadoni/.config/freebuff-desktop/local-projects/freebuff-saved-files (1)/.tools/node-v24.22.3-win-x64:$PATH"
export NODE_TLS_REJECT_UNAUTHORIZED=0
D="/c/Users/espadoni/.config/freebuff-desktop/local-projects/freebuff-saved-files (1)/cciiplatform-main-main"
cd "$D" || { echo "cd fallito" > /tmp/chk7-stato.txt; exit 1; }
rm -f /tmp/chk7-*.exit
rm -rf .next/types
npm run type-check > /tmp/chk7-tc.log 2>&1; echo $? > /tmp/chk7-tc.exit
npm run lint > /tmp/chk7-lint.log 2>&1; echo $? > /tmp/chk7-lint.exit
npm test > /tmp/chk7-test.log 2>&1; echo $? > /tmp/chk7-test.exit
npm run build > /tmp/chk7-build.log 2>&1; echo $? > /tmp/chk7-build.exit
npm run check:rotte > /tmp/chk7-rotte.log 2>&1; echo $? > /tmp/chk7-rotte.exit
echo "fatto" > /tmp/chk7-stato.txt
