#!/usr/bin/env bash
# HTTP status of live URLs after deploy.
B=https://aivaynhi1999-png.github.io/mcp-context-cost-calculator
for p in / /mcp-token-counter/ /claude-mcp-context-cost/ /openai-tools-token-cost/ /gemini-function-declarations-cost/ /mcp-schema-linter/ /reduce-mcp-context-usage/ /prompt-caching-mcp-tools/ /pricing-sources/ /sitemap.xml /robots.txt /assets/app.js /assets/core.js /assets/style.css; do
  printf '%s %s\n' "$(curl -s -o /dev/null -w '%{http_code}' "$B$p")" "$p"; done
