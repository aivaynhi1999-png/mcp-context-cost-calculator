# MVP #2 — 3 options analysis (2026-12-13, ICT)

Evidence = real WebSearch results run 2026-12-13. **No keyword-volume tool was available**, so demand is inferred from the number and freshness of competing pages/data reports, not from search-volume numbers. Li should verify volume in Google Search Console / Keyword Planner after launch.

| | A. AI API token cost calculator | B. Zapier/Make/n8n cost calculator | **C. MCP context-cost calculator + schema linter (CHOSEN)** |
|---|---|---|---|
| Demand evidence | Many live tools: llmapicosts.com, ai.checkedtoday.com/models, dailytech.ai, listtariff.com (prices "verified 9 Dec 2026"), apicost.app, polarison.com | stackprice.dev (checked Dec 12 2026), dev.to/flowcostlab, opsthrive.tech, vatech.io, worcflows.com | Fresh data reports Nov–Dec 2026: serverdex.io "MCP context tax" (median server ≈4,540 tokens, heaviest ≈249k), testedmcp.com, metomic.io, okaneland.com, leanzero.net (145 tools = 40,784 tokens), modelmarket.dev (34,374 servers counted), firecrawl.dev "MCP limitations 2027", pluginstackai.com guide (Dec 9 2026) |
| Competition | Saturated (≥6 near-identical) | Saturated + plan prices change monthly | Existing: mcpplaygroundonline.com (URL-based counter), apify actor (paid runs), single-HTML dev.to tool. Fewer, and none found combining paste-audit + lint + per-model USD/month + caching/trim savings |
| 100% client-side, $0 | Yes | Yes | Yes (no tokenizer download; char-ratio estimate, user-calibrated) |
| Monetization | LLM gateway/API affiliate | Make/n8n affiliate (recurring) | AI dev-tool / LLM gateway / observability affiliates; Pro: team report / CI lint |
| Main risk | No differentiation | Fast-changing plan data; 0 edge | Niche smaller; estimate ≠ exact tokenizer; MCP could ship native tool-search reducing pain |
| Score (subjective) | 3/10 | 3/10 | **6/10** |

**Choice: C** — slug `mcp-context-cost-calculator`. Pain is new (agents with many MCP servers), documented by several independent Nov–Dec 2026 reports, and the remaining tools are thinner. Prices are verified from official pages (OpenAI, Anthropic, Google) on 2026-12-13 and editable.
