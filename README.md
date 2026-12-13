# MCP Context Cost Calculator

Free, 100% client-side web tool: estimate how many tokens MCP tool definitions consume, their share of the context window, and their cost per turn / session / month on GPT, Claude and Gemini — plus prompt-cache and "trim heaviest tools" savings and a schema linter.

- Live target: https://aivaynhi1999-png.github.io/mcp-context-cost-calculator/ (not published yet — needs Li's approval)
- No backend, no cookies, no accounts, no analytics. Shared links put the tool list only in the URL fragment (#tools=), never sent to a server.

## Features
- Quick mode (servers × tools × tokens/tool; default 504 tokens/tool from Serverdex median ≈4,540 tokens / 9 tools, Dec 12 2026).
- Paste mode: tools/list JSON (array, {tools}, or JSON-RPC {result:{tools}}) → per-tool tokens, sorted table, lint issues.
- 11 model presets, prices verified 2026-12-13 from official pages (see /pricing-sources/), all editable + Custom.
- Export CSV (formula-injection safe) / JSON; copy share link (query string + optional #tools=).
- 9 SEO pages + 404, sitemap.xml, robots.txt, .nojekyll, canonical, OpenGraph, JSON-LD (WebApplication + FAQPage).
- Affiliate slot hidden until `config/site.json → affiliateUrl` (https only) is set; renders with "Ad" + rel="sponsored".

## Commands
```
npm run build     # -> dist/
npm test          # core + build/SEO/no-secrets + headless Chrome DOM (served at subpath)
bash scripts/publish_github.sh   # ONLY after Li approves: creates PUBLIC repo + enables Pages
```
Token counts are estimates (chars/token, default 4, calibratable). Prices change — re-verify monthly.
