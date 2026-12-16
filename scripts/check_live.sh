#!/usr/bin/env bash
# Live check after deploy. Own pages must be 200 (else FAIL, exit 1).
# Gumroad product links: 200 = OK; 429 (rate limit) = WARN/skip, not a failure; anything else = FAIL.
B=https://aivaynhi1999-png.github.io/mcp-context-cost-calculator
cd "$(dirname "$0")/.." || exit 1
fail=0; warn=0
for p in / /mcp-token-counter/ /claude-mcp-context-cost/ /openai-tools-token-cost/ /gemini-function-declarations-cost/ /mcp-schema-linter/ /reduce-mcp-context-usage/ /prompt-caching-mcp-tools/ /mcp-server-optimization-checklist/ /ai-agent-token-budget-guide/ /mcp-vs-function-calling-tokens/ /claude-code-mcp-context-usage/ /mcp-tool-limit/ /github-mcp-server-token-cost/ /pricing-sources/ /sitemap.xml /robots.txt /assets/app.js /assets/core.js /assets/style.css; do
  c=$(curl -s -o /dev/null -w '%{http_code}' "$B$p"); printf '%s %s\n' "$c" "$p"; [ "$c" = 200 ] || fail=$((fail+1)); done
for u in $(node -e 'const c=require("./config/site.json");console.log(c.products.map(p=>p.url).concat(c.featuredProduct.url).join("\n"))'); do
  c=$(curl -s -L -o /dev/null -w '%{http_code}' -A 'Mozilla/5.0 (link-check)' "$u")
  case "$c" in
    200) printf 'OK   %s %s\n' "$c" "$u";;
    429) printf 'WARN %s %s (Gumroad rate limit - skipped, retry later)\n' "$c" "$u"; warn=$((warn+1));;
    *)   printf 'FAIL %s %s\n' "$c" "$u"; fail=$((fail+1));;
  esac; done
echo "live check: $fail fail, $warn warn (429 skipped)"
[ "$fail" -eq 0 ]
