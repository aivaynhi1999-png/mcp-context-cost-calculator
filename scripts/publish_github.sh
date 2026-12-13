#!/usr/bin/env bash
# PUBLISH (irreversible, public). Run ONLY after Li explicitly approves. Needs gh logged in as aivaynhi1999-png.
set -euo pipefail
cd "$(dirname "$0")/.."
REPO=aivaynhi1999-png/mcp-context-cost-calculator
npm test
git rev-parse --git-dir >/dev/null 2>&1 || { git init -b main; }
git add -A && git commit -qm "MCP Context Cost Calculator v0.1.0" || true
gh repo create "$REPO" --public --description "Free client-side MCP context/token cost calculator" --source=. --remote=origin --push
gh api -X POST "repos/$REPO/pages" -f build_type=workflow || gh api -X PUT "repos/$REPO/pages" -f build_type=workflow
sleep 5; gh workflow run pages.yml -R "$REPO" || true
gh run list -R "$REPO" -L 3
echo "Watch: gh run watch -R $REPO \$(gh run list -R $REPO -L1 --json databaseId -q '.[0].databaseId')"
echo "Live: https://aivaynhi1999-png.github.io/mcp-context-cost-calculator/"
