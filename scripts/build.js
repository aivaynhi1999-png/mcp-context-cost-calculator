'use strict';
// Static site generator: dist/ with relative asset links (works at / and at /<repo>/ on GitHub Pages).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'); const C = require('../src/core.js');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/site.json'), 'utf8'));
const SITE = (process.env.SITE_URL || cfg.siteUrl).replace(/\/+$/, '');
const AFF = process.env.AFFILIATE_URL !== undefined ? process.env.AFFILIATE_URL : cfg.affiliateUrl;
const AFF_LABEL = process.env.AFFILIATE_LABEL || cfg.affiliateLabel || 'Recommended tool';
const DIST = process.env.DIST_DIR || path.join(ROOT, 'dist');
const NAME = 'MCP Context Cost Calculator';
// Own digital products (Gumroad) + bio link hub. URLs are verified live and validated here; no affiliate/exchange links.
const GUM_RE = /^https:\/\/aivaynhi\.gumroad\.com\/l\/[a-z0-9-]+$/;
const PRODUCTS = (cfg.products || []).filter((p) => p && GUM_RE.test(p.url));
// Primary contextual CTA: MCP Ship-Safe Kit (own Gumroad product #5). Standard UTM: utm_source=mcp-context-cost-calculator.
const KIT = cfg.featuredProduct && GUM_RE.test(cfg.featuredProduct.url || '') ? cfg.featuredProduct : null;
const kitUtm = (content) => KIT.url + '?utm_source=mcp-context-cost-calculator&utm_medium=cta&utm_campaign=mcp-ship-safe-kit&utm_content=' + content;
function kitFeature(slug) {
  if (!KIT) return '';
  return '<a class="kit-feature" id="kit-cta" href="' + esc(kitUtm('footer_' + (slug || 'home'))) + '" rel="noopener" target="_blank" data-product="' + esc(KIT.id) + '"><span class="badge">Recommended for MCP builders</span><b>' + esc(KIT.name) + '</b><span class="price">' + esc(KIT.price) + '</span><span>' + esc(KIT.pitch) + '</span><span class="go">Get the kit on Gumroad &rarr;</span></a>';
}
const HUB = /^https:\/\/[^\s"'<>]+\/$/.test(cfg.hubUrl || '') ? cfg.hubUrl : '';
const utm = (u, campaign) => u + '?utm_source=mcp_calc&utm_medium=cta&utm_campaign=' + campaign;
function productsHtml(slug) {
  if (!PRODUCTS.length) return '';
  const camp = 'footer_' + (slug || 'home');
  return '<section class="card prods" id="gumroad-cta"><h2>Ready-made AI kits from the maker of this tool</h2><p class="note">Our own digital products on Gumroad - instant download, no subscription.</p>' + kitFeature(slug) + '<div class="pgrid">' +
    PRODUCTS.map((p) => '<a class="prod" href="' + esc(utm(p.url, camp)) + '" rel="noopener" target="_blank" data-product="' + esc(p.id) + '"><b>' + esc(p.name) + '</b><span class="price">' + esc(p.price) + '</span><span>' + esc(p.pitch) + '</span><span class="go">Get it on Gumroad &rarr;</span></a>').join('') +
    '</div>' + (HUB ? '<p class="note">All free tools and products in one place: <a id="hub-link" href="' + esc(HUB) + '" rel="noopener" target="_blank">lipi hub</a>.</p>' : '') + '</section>';
}
function inlineCta(slug) {
  if (KIT) return '<p class="upsell kit-upsell" id="cta-inline"><b>Measured it? Now ship it safely.</b> <a class="kit-link" href="' + esc(kitUtm('inline_' + (slug || 'home'))) + '" rel="noopener" target="_blank" data-product="' + esc(KIT.id) + '">' + esc(KIT.name) + '</a> - ' + esc(KIT.pitch) + ' <span class="price">' + esc(KIT.price) + '</span> <a class="kit-btn" href="' + esc(kitUtm('inline_btn_' + (slug || 'home'))) + '" rel="noopener" target="_blank" data-product="' + esc(KIT.id) + '">Get the kit &rarr;</a></p>';
  const p = PRODUCTS[0]; if (!p) return '';
  return '<p class="upsell" id="cta-inline">Next step after the audit: <a href="' + esc(utm(p.url, 'inline_' + (slug || 'home'))) + '" rel="noopener" target="_blank" data-product="' + esc(p.id) + '">' + esc(p.name) + '</a> - ' + esc(p.pitch) + ' (' + esc(p.price) + ')</p>';
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SD = 'Serverdex, "The MCP context tax" (data as of Dec 12, 2026): median answering MCP server has ~9 tools and ~4,540 tokens of tool definitions; p90 ~12k; heaviest ~249k.';
const COMMON_FAQ = [
  ['Why do MCP tool definitions cost money on every turn?', 'An MCP client shows the model every enabled tool (name, description and JSON Schema) as input so the model can decide what to call. Those input tokens are billed on each request unless they are served from a prompt cache, where they are billed at the lower cached-input price.'],
  ['How accurate is the token estimate?', 'It is a character-based estimate (default 4 characters per token, adjustable). Real counts depend on each provider\'s tokenizer and on how the client wraps tools. Calibrate the ratio with your provider\'s token counting endpoint for exact numbers.'],
  ['Is my tool list uploaded anywhere?', 'No. Everything runs in your browser. There is no backend, no cookies and no account. A shared link only contains the tool list if you copy it in paste mode, and it stays in the URL fragment, which browsers do not send to servers.'],
  ['Where do the model prices come from?', 'From the official OpenAI, Anthropic and Google pricing pages, verified ' + C.VERIFIED + '. Prices change often, so every price field is editable and a Custom option is available.']
];
const PAGES = [
  { slug: '', title: 'MCP Context Cost Calculator - tokens & USD your MCP tools cost per turn', h1: 'MCP Context Cost Calculator',
    desc: 'Free calculator: how many tokens your MCP servers\' tool definitions use, what share of the context window they take, and what they cost per turn, session and month on GPT, Claude and Gemini.',
    lead: 'Every enabled MCP tool is resent to the model as input. Estimate that hidden "context tax" in tokens, % of context window and USD - then see what caching or trimming saves.',
    body: ['<h2>How the calculation works</h2><p>Definition tokens x (cache-hit share x cached price + miss share x input price) / 1,000,000 = cost per turn. Multiply by turns per session, sessions per day and days per month.</p>',
      '<h2>Quick mode default</h2><p>The default of 504 tokens per tool comes from ' + esc(SD) + ' Change it to match your own servers, or switch to paste mode to measure an actual <code>tools/list</code> response.</p>'],
    faq: [] , defaults: {} },
  { slug: 'mcp-token-counter', title: 'MCP Token Counter - paste tools/list JSON, get tokens per tool', h1: 'MCP Token Counter (tools/list)',
    desc: 'Paste an MCP tools/list response and get estimated tokens per tool, the heaviest tools, schema issues and the monthly cost of keeping them enabled. Runs 100% in your browser.',
    lead: 'Paste the JSON your MCP server returns for tools/list. The table ranks tools by estimated tokens so you know which ones to trim first.',
    body: ['<h2>Where to get the JSON</h2><p>Use the MCP Inspector or your client\'s debug log and copy the <code>tools/list</code> result. Accepted shapes: an array of tools, <code>{"tools":[...]}</code> or a full JSON-RPC response <code>{"result":{"tools":[...]}}</code>.</p>',
      '<h2>What counts toward the estimate</h2><p>Each tool\'s name, description and input schema serialized as JSON. Client-specific wrapping is not included, so treat the result as a floor and calibrate the characters-per-token ratio.</p>'],
    faq: [['Which tool should I remove first?', 'The table is sorted by estimated tokens. The "Trim top 3" figure shows the monthly saving from disabling the three heaviest tools under your current traffic assumptions.']], defaults: { mode: 'paste' } },
  { slug: 'claude-mcp-context-cost', title: 'Claude MCP Context Cost - tool definition tokens on Sonnet, Opus, Haiku', h1: 'Claude MCP tool cost calculator',
    desc: 'Estimate what MCP tool definitions cost on Claude Sonnet 5.5, Opus 5.5, Haiku 5.5 and Fable 5.2 per turn and per month, including prompt-cache hits. Prices verified ' + C.VERIFIED + '.',
    lead: 'Preset to Claude Sonnet 5.5 ($2 input / $0.10 cache hit per 1M tokens, official Anthropic pricing). Switch models or edit prices freely.',
    body: ['<h2>Prompt caching on Claude</h2><p>Anthropic bills cache hits and refreshes at a much lower rate than base input, while cache writes cost more than base input (see the official pricing page). This calculator models hits only; set the hit rate you actually observe in your usage dashboard.</p>',
      '<h2>Haiku long-prompt note</h2><p>Anthropic lists Claude Haiku 5.5 at $0.10 per 1M input tokens for prompts up to 100,000 tokens and $0.50 above that. The preset uses the lower tier; edit the price if your prompts are longer.</p>'],
    faq: [], defaults: { model: 'claude-sonnet-5.5', inp: 2, cached: 0.1, hit: 70 } },
  { slug: 'openai-tools-token-cost', title: 'OpenAI Tools Token Cost - function/MCP definitions on GPT-6 models', h1: 'OpenAI tool & function definition cost',
    desc: 'Calculate the input-token cost of tool/function and MCP definitions on GPT-6.3 Astra, GPT-6.2 Sol, GPT-6.1 Terra and GPT-6 Luna per turn and per month. Official prices verified ' + C.VERIFIED + '.',
    lead: 'Preset to GPT-6.2 Sol ($2 input / $0.10 cached input per 1M tokens, Standard tier). Background and Fast-mode tiers are priced differently - use Custom.',
    body: ['<h2>Standard vs other tiers</h2><p>OpenAI\'s pricing page lists separate rates for Standard, background requests and Fast mode. The presets use Standard; enter other tiers as a custom price.</p>'],
    faq: [], defaults: { model: 'gpt-6.2-sol', inp: 2, cached: 0.1, hit: 50 } },
  { slug: 'gemini-function-declarations-cost', title: 'Gemini Function Declarations Cost - tool tokens on Gemini 4', h1: 'Gemini function declaration cost',
    desc: 'Estimate the input cost of function declarations and MCP tools on Gemini 4 Carbon, Neon and Hydrogen, with implicit context caching. Prices verified ' + C.VERIFIED + '.',
    lead: 'Preset to Gemini 4 Neon ($3 input / $0.15 context caching per 1M tokens, paid tier). Google\'s pricing page states that every token the model processes is billed.',
    body: ['<h2>Caching note</h2><p>Google lists implicit caching only (explicit caching not supported) for these Gemini 4 models and announces that cache writes on all Gemini 4 models cost 1.25x from January 12, 2027. Re-check the official page before budgeting past that date.</p>'],
    faq: [], defaults: { model: 'gemini-4-neon', inp: 3, cached: 0.15, hit: 50, ctx: 1000000 } },
  { slug: 'mcp-schema-linter', title: 'MCP Tool Schema Linter - find bloated or invalid tool definitions', h1: 'MCP tool schema linter',
    desc: 'Check MCP tool definitions for missing descriptions, duplicate or invalid names, over-long descriptions, deep schemas and oversized property lists - with token weight per tool.',
    lead: 'Paste a tools/list response. Each tool is checked against simple, explainable rules and weighted by estimated tokens.',
    body: ['<h2>Rules</h2><ul><li>Name present, unique and matching <code>^[a-zA-Z0-9_-]{1,64}$</code> (the pattern most model APIs accept for tool names).</li><li>Description present and at most 1,024 characters.</li><li><code>inputSchema</code> present.</li><li>Schema nesting depth at most 8 and at most 30 properties in total.</li></ul><p>The thresholds are heuristics to flag bloat, not protocol requirements.</p>'],
    faq: [], defaults: { mode: 'paste' } },
  { slug: 'reduce-mcp-context-usage', title: 'How to Reduce MCP Context Usage - and what it saves', h1: 'Reduce MCP context usage: 5 levers, priced',
    desc: 'Practical ways to cut the tokens MCP tools consume - disable unused servers, trim descriptions, split servers, load tools on demand, cache - with a calculator to price each change.',
    lead: 'Use the calculator to compare before/after. Start with the tools that dominate your token count.',
    body: ['<h2>1. Disable servers you do not use in this project</h2><p>Every enabled server\'s tools are sent each turn. Removing one median server removes roughly 4.5k tokens per turn (' + esc(SD) + '). Heavy servers often have their own switches - see <a href="../github-mcp-server-token-cost/">GitHub MCP server toolsets</a>.</p>',
      '<h2>2. Shorten descriptions</h2><p>Keep descriptions to what the model needs to choose the tool; move examples and long docs elsewhere.</p>',
      '<h2>3. Split large servers</h2><p>Expose a small default toolset and put rarely used tools in a separate server you enable when needed.</p>',
      '<h2>4. Load tools on demand where your client supports it</h2><p>Some clients can search or defer tool definitions instead of loading all of them up front. Check your client\'s documentation.</p>',
      '<h2>5. Keep the tool block cache-friendly</h2><p>Put tool definitions in a stable prefix so prompt caching can serve them at the cached-input price. Compare 0% vs your real hit rate below.</p>'],
    faq: [], defaults: { hit: 0 } },
  { slug: 'prompt-caching-mcp-tools', title: 'Prompt Caching for MCP Tools - savings calculator', h1: 'Prompt caching savings for tool definitions',
    desc: 'See how much prompt caching saves on MCP tool definitions per month at your cache-hit rate on GPT, Claude and Gemini, using official cached-input prices.',
    lead: 'Set the cache-hit rate you observe. The "saved by cache" figure compares it with paying full input price on every turn.',
    body: ['<h2>What this does not include</h2><p>Cache write premiums (Anthropic, and Google from Jan 12, 2027) and storage fees are not modeled. With very low traffic, writes can outweigh hits; check the official pages.</p>'],
    faq: [], defaults: { hit: 80 } },
  { slug: 'mcp-server-optimization-checklist', title: 'MCP Server Optimization Checklist - cut tool tokens before you ship', h1: 'MCP server optimization checklist',
    desc: 'A practical checklist to make MCP servers lighter for AI agents: fewer tools, shorter descriptions, clean JSON Schemas, valid names and cache-friendly tool lists - with a token counter to verify.',
    lead: 'Run through this checklist before you publish or enable an MCP server, then paste its tools/list output below to see the token weight of every tool.',
    body: ['<h2>The checklist</h2><ol><li><b>Count the tools.</b> Every enabled tool is sent to the model on each turn. Expose only what the typical task needs and move rarely used tools to a separate server.</li><li><b>Measure, do not guess.</b> Paste your <code>tools/list</code> response in paste mode and sort by estimated tokens; trim the heaviest tools first.</li><li><b>Keep descriptions short and specific.</b> Say what the tool does and when to use it. Move long examples and documentation out of the description (the linter flags descriptions over 1,024 characters).</li><li><b>Flatten schemas.</b> Deeply nested objects and long property lists add tokens on every turn. The linter flags nesting deeper than 8 levels and more than 30 properties in total.</li><li><b>Use valid, unique names.</b> Most model APIs accept tool names matching <code>^[a-zA-Z0-9_-]{1,64}$</code>; duplicates confuse the model and some clients.</li><li><b>Always ship an inputSchema.</b> Missing schemas lead to malformed calls and retries, which cost more than the schema itself.</li><li><b>Keep the tool list stable.</b> A tool block that does not change between turns can be served from the provider prompt cache at the cached-input price. Compare 0% and your real cache-hit rate in the calculator.</li><li><b>Re-check after every release.</b> Tool lists tend to grow. Share a link to your calculation with your team to track it over time.</li></ol>',
      '<h2>Why it matters</h2><p>' + esc(SD) + ' At those sizes the tool block alone can take a noticeable share of the context window and of the monthly input bill, before any user message is sent.</p>'],
    faq: [['What is a good token budget for one MCP server?', 'There is no official limit. Use the median server from the Serverdex data (about 4,540 tokens of tool definitions) as a reference point and measure your own server against it in paste mode.']], defaults: { mode: 'paste' } },
  { slug: 'ai-agent-token-budget-guide', title: 'AI Agent Token Budget Guide - plan context and cost per session', h1: 'AI agent token budget guide',
    desc: 'How to plan an AI agent token budget: what fills the context window each turn, how tool definitions add up across turns and sessions, and how to price it on GPT, Claude and Gemini.',
    lead: 'An agent pays for its tool definitions on every model turn. Budget them like any other fixed cost, then decide how much room is left for instructions, history and tool results.',
    body: ['<h2>What fills the context on each turn</h2><ul><li><b>Tool definitions</b> - every enabled tool name, description and JSON Schema (this calculator).</li><li><b>System prompt and instructions.</b></li><li><b>Conversation history</b> - grows with every turn unless you summarize or truncate it.</li><li><b>Tool results</b> - file contents, search results and API responses returned to the model.</li></ul>',
      '<h2>The budget formula</h2><p>Monthly tool-definition cost = tokens per turn x turns per session x sessions per day x days per month x blended input price. The blended price mixes the cached-input price (for cache hits) and the full input price (for misses).</p>',
      '<h2>Worked example (the calculator default)</h2><p>5 servers x 9 tools x 504 tokens = 22,680 tokens of tool definitions per turn, which is 11.34% of a 200,000-token context window. On Claude Sonnet 5.5 at $2 per 1M input tokens with no cache hits, 20 turns x 50 sessions x 30 days = 30,000 turns per month, so the tool block alone costs about $1,360.80 per month. Raise the cache-hit rate or trim tools to see the saving.</p>',
      '<h2>Setting a budget</h2><p>Pick a ceiling for the tool block as a share of the context window and a monthly dollar cap, then check every new server against both before enabling it.</p>'],
    faq: [['Does this include the system prompt and history?', 'No. The calculator prices tool definitions only. Add your system prompt and typical history size separately when you plan the full context budget.']], defaults: {} },
  { slug: 'mcp-vs-function-calling-tokens', title: 'MCP vs Function Calling Tokens - what each costs per turn', h1: 'MCP vs function calling: token cost',
    desc: 'Do MCP tools cost more tokens than native function calling? How MCP clients pass tool definitions to the model, where the real difference comes from, and how to measure it.',
    lead: 'For the model, an MCP tool and a native function are both tool definitions in the request. The cost difference comes from how many tools you load and how the client wraps them.',
    body: ['<h2>How MCP tools reach the model</h2><p>An MCP client asks each server for its tools with <code>tools/list</code> and passes the returned names, descriptions and input schemas to the model as tool definitions. With native function calling you write those definitions into the API request yourself. For the same name, description and schema, the token weight is roughly the same.</p>',
      '<h2>Where the difference comes from</h2><ul><li><b>Tool count.</b> MCP makes it easy to enable many servers at once, and every tool of every enabled server is sent each turn. With native function calling you usually send only the functions that request needs.</li><li><b>Description style.</b> Third-party servers often ship long descriptions written for humans; hand-written functions tend to be shorter.</li><li><b>Client wrapping.</b> Each client adds its own formatting around tools, which this estimate does not include. Calibrate the characters-per-token ratio against your provider token counter.</li></ul>',
      '<h2>How to compare for your stack</h2><p>Paste the <code>tools/list</code> output of your MCP servers, note the tokens per turn, then paste the equivalent hand-written function list in the same format. The difference per turn multiplied by your monthly turns is the real cost gap.</p>'],
    faq: [['Is MCP always more expensive?', 'No. Token cost depends on the definitions sent, not on the protocol. A small, well-described MCP server can be cheaper than a large hand-written function list.']], defaults: { mode: 'paste' } },
  { slug: 'mcp-tool-limit', limits: true, title: 'MCP Tool Limit Checker - VS Code 128, Cursor 40 warning, per-server caps', h1: 'MCP tool limit checker',
    desc: 'Check your MCP setup against client tool limits: VS Code Copilot Chat 128 tools per request, the Cursor 40-tool warning, a 128-per-server cap, and Claude Code tool search - plus the token cost of every enabled tool.',
    lead: 'Hit "Cannot have more than 128 tools per request" or a Cursor "Exceeding total tools limit" warning? Enter your servers and tools (or paste a tools/list response) to see which client limit you cross and what those tool definitions cost per month.',
    body: ['<h2>The limits, client by client</h2><ul><li><b>VS Code (GitHub Copilot Chat): 128 tools per chat request.</b> The VS Code docs say that if a request reports <i>Cannot have more than 128 tools per request</i>, open <b>Configure Tools</b> and deselect unneeded tools or MCP servers; the experimental <code>github.copilot.chat.virtualTools.threshold</code> setting groups tools for on-demand discovery. Source: <a href="https://code.visualstudio.com/docs/agents/run/tools" rel="nofollow noopener">VS Code docs - tools</a>.</li>' +
      '<li><b>Cursor: the 40-tool warning.</b> Cursor has shown <i>Exceeding total tools limit. You have 56 tools from enabled servers... some models may not respect more than 40 tools</i> (quoted by <a href="https://www.speakeasy.com/mcp/using-mcp/using-tools" rel="nofollow noopener">Speakeasy</a>). Cursor\'s current MCP docs do not state a number and newer builds load tool details on demand, so treat 40 as a planning number, not a hard error.</li>' +
      '<li><b>Cursor IDE agent: 128 tools per server.</b> On Dec 14, 2026 a user reported on the <a href="https://forum.cursor.com/t/in-the-ide-the-agent-can-only-call-the-first-128-mcp-tools-the-agents-window-can-call-them-all/180665" rel="nofollow noopener">Cursor forum</a> that a server with 167 tools only exposed the first 128 in the IDE window; staff replied that since 3.34 the IDE path lists at most 128 tools per server and suggested the Agents Window or splitting the server.</li>' +
      '<li><b>Claude Code: no fixed cap.</b> Tool search defers MCP tool definitions, so the context window is the practical limit - see the <a href="../claude-code-mcp-context-usage/">Claude Code MCP context usage</a> guide.</li></ul>',
      '<h2>Why people hit the 128 limit</h2><p>The cap counts every enabled tool, not servers. Four or five SaaS servers with 25-40 tools each pass 128 quickly, and tools contributed by editor extensions count too (see <a href="https://github.com/microsoft/vscode/issues/253539" rel="nofollow noopener">vscode issue #253539</a>). A <a href="https://www.reddit.com/r/GithubCopilot/comments/1yecgbx/my_workaround_for_vs_code_copilots_128tool_mcp/" rel="nofollow noopener">December 2026 r/GithubCopilot thread</a> describes the daily chore of toggling servers to stay under it.</p>',
      '<h2>Fixes, cheapest first</h2><ol><li><b>Turn off servers per task</b> - keep project-specific servers in the project config, everyday ones global.</li><li><b>Deselect tools you never call</b> - admin, delete and duplicate tools are common.</li><li><b>Trim the heaviest definitions</b> - paste a <code>tools/list</code> response above; the table ranks tools by tokens, so the same cut fixes the limit and the bill.</li><li><b>Split very large servers</b> into servers of 128 tools or fewer.</li><li><b>Use on-demand loading</b> (VS Code virtual tools, Claude Code tool search) when available.</li></ol>',
      '<h2>Limit vs cost</h2><p>Staying under a tool limit does not make tools free: every enabled definition is resent as input on each turn. The default example below (6 servers x 25 tools x 504 tokens = 75,600 tokens) is over the VS Code cap and costs far more per month than a trimmed set - change the numbers to your setup.</p>'],
    faq: [['What is the MCP tool limit in VS Code?', 'VS Code allows at most 128 enabled tools in one Copilot Chat request. Above that the request fails with "Cannot have more than 128 tools per request" until you deselect tools or servers in Configure Tools.'],
      ['Does Cursor still limit MCP tools to 40?', 'Cursor has shown a warning above 40 total tools and older builds sent only the first 40. Current docs give no number and newer builds load tools on demand, so 40 is a safe planning target. Separately, a per-server 128-tool issue in the IDE window was reported on Dec 14, 2026.'],
      ['Is the limit per server or total?', 'VS Code and the Cursor warning count all enabled tools across servers. The Cursor IDE 128 issue is per server.']], defaults: { servers: 6, tools: 25, tpt: 504 } },
  { slug: 'claude-code-mcp-context-usage', title: 'Claude Code MCP Context Usage - measure and cut MCP token overhead', h1: 'Claude Code MCP context usage',
    desc: 'Why MCP servers fill the Claude Code context window, how to check it with /context and /mcp, and a free calculator that prices the tool-definition overhead per turn and per month.',
    lead: 'Run /context in Claude Code to see how much of the window your MCP tools take, then put the numbers below to see what that overhead costs over a month and what removing a server saves.',
    body: ['<h2>Step 1: see what is in the context window</h2><p>The <code>/context</code> command in Claude Code shows how the current context window is split, including the share used by MCP tools. Note the MCP figure and the number of servers you have connected.</p>',
      '<h2>Step 2: review connected servers</h2><p>Use <code>/mcp</code> to list connected servers and <code>claude mcp remove &lt;name&gt;</code> to remove a server a project does not need. Every server you keep adds its tool names - and, once a tool is used, its full definition - to the session.</p>',
      '<h2>Step 3: check deferred tool loading</h2><p>Recent Claude Code versions can defer full MCP tool definitions and load them on demand through tool search, so only names enter the context at startup. If your MCP share is high, check that you have not turned this behavior off, and confirm the details for your version in the official Claude Code documentation.</p>',
      '<h2>Step 4: prefer a CLI when one exists</h2><p>When the same job can be done with a command-line tool the agent already runs through Bash (for example <code>gh</code> instead of a <a href="../github-mcp-server-token-cost/">GitHub MCP server</a>), there is no tool definition to load on each turn.</p>',
      '<h2>Step 5: price it</h2><p>Enter servers, tools per server and tokens per tool below (or paste a server\'s <code>tools/list</code> JSON). The calculator is preset to Claude Sonnet 5.5 so the monthly figure matches API billing; on a subscription plan read it as context-window share rather than dollars.</p>'],
    faq: [['Does a Claude subscription plan pay per token for MCP tools?', 'Subscription plans are not billed per token, but tool definitions still take room in the context window and count toward usage limits. Use the share-of-context figure; the dollar figures apply to API usage.'], ['Why is the estimate different from /context?', 'This page estimates tokens from characters (4 per token by default) and does not include how the client wraps tools. Adjust the characters-per-token ratio until the total matches what /context reports.']], defaults: { model: 'claude-sonnet-5.5', inp: 2, cached: 0.1, hit: 70 } },
  { slug: 'github-mcp-server-token-cost', title: 'GitHub MCP Server Token Cost - cut tool tokens with toolsets, tools and read-only', h1: 'GitHub MCP server token cost',
    desc: 'How many tokens the official GitHub MCP server adds to every turn, and how to cut it with --toolsets, --tools, --exclude-tools and read-only mode (official config docs linked), plus a calculator that prices it per month.',
    lead: 'The official GitHub MCP server is one of the heaviest servers people enable. Pick only the toolsets you use, then check the result below: the preset is the default toolset size measured in the server\'s own pull request #1159 (52 tools, about 30.3k tokens).',
    body: ['<h2>What the GitHub MCP server costs per turn</h2><p>Every enabled tool sends its name, description and JSON Schema to the model on each turn. In <a href="https://github.com/github/github-mcp-server/pull/1159" rel="nofollow noopener">github-mcp-server pull request #1159</a> (merged Sep 2025) the maintainers measured <b>102 tools and 64.6k tokens</b> with every tool enabled, and <b>52 tools and 30.3k tokens</b> with the new default toolsets - a 53% cut. The server has changed since, so measure your own version: paste its <code>tools/list</code> response into the <a href="../mcp-token-counter/">MCP token counter</a>.</p>',
      '<h2>The switches, from the official configuration docs</h2><p>All of these are documented in <a href="https://github.com/github/github-mcp-server/blob/main/docs/server-configuration.md" rel="nofollow noopener">docs/server-configuration.md</a> and can be combined.</p><table><thead><tr><th>Goal</th><th>Remote server</th><th>Local server</th></tr></thead><tbody>' +
      '<tr><td>Only some toolsets</td><td><code>X-MCP-Toolsets</code> header or <code>/x/{toolset}</code> URL</td><td><code>--toolsets</code> or <code>GITHUB_TOOLSETS</code></td></tr>' +
      '<tr><td>Only named tools</td><td><code>X-MCP-Tools</code> header</td><td><code>--tools</code> or <code>GITHUB_TOOLS</code></td></tr>' +
      '<tr><td>Drop specific tools</td><td><code>X-MCP-Exclude-Tools</code> header</td><td><code>--exclude-tools</code> or <code>GITHUB_EXCLUDE_TOOLS</code></td></tr>' +
      '<tr><td>No write tools</td><td><code>X-MCP-Readonly</code> header or <code>/readonly</code> URL</td><td><code>--read-only</code> or <code>GITHUB_READ_ONLY</code></td></tr></tbody></table>' +
      '<p>With no configuration the server uses the <b>default toolsets</b>: <code>context</code>, <code>issues</code>, <code>pull_requests</code>, <code>repos</code>, <code>users</code>. The special toolset <code>all</code> turns everything on (<a href="https://github.com/github/github-mcp-server#available-toolsets" rel="nofollow noopener">README - toolsets</a>). Read-only mode wins over every other option, and excluded tools win over toolsets and <code>--tools</code>.</p>',
      '<h2>Recipes</h2><ul><li><b>Issue and PR triage:</b> <code>--toolsets=issues,pull_requests --read-only</code> (remote: <code>X-MCP-Toolsets: issues,pull_requests</code> plus <code>X-MCP-Readonly: true</code>).</li><li><b>Code review only:</b> <code>--toolsets=pull_requests --exclude-tools=create_pull_request,merge_pull_request</code> - the example the docs give for read and review tools only.</li><li><b>A handful of tools:</b> <code>--tools=get_file_contents,get_me,pull_request_read</code> loads just those three.</li><li><b>Avoid <code>all</code></b> unless a task really needs Actions, security or Copilot tools; add a single toolset for that task instead.</li></ul>',
      '<h2>Tool results cost tokens too</h2><p>Definitions are only half the bill. In <a href="https://github.com/github/github-mcp-server/issues/142" rel="nofollow noopener">issue #142</a> a user reported that 30 results from <code>list_commits</code> pushed the next model call above 64k tokens, and a maintainer suggested using the <code>gh</code> CLI filtered through <code>jq</code> when that is a blocker. Ask for fewer results per page and prefer the CLI for bulk listings.</p>',
      '<h2>Related limits</h2><p>Many GitHub tools plus a few other servers can also cross client tool caps - check the <a href="../mcp-tool-limit/">MCP tool limit checker</a> (VS Code allows 128 tools per request). In Claude Code, see <a href="../claude-code-mcp-context-usage/">Claude Code MCP context usage</a>.</p>'],
    faq: [['How many tokens does the GitHub MCP server use?', 'It depends on the version and the toolsets you enable. The maintainers measured 102 tools and 64.6k tokens with everything on and 52 tools and 30.3k tokens with the default toolsets (pull request #1159, Sep 2025). Paste your own tools/list output into the token counter for a current figure.'],
      ['How do I enable only some GitHub MCP toolsets?', 'Local server: --toolsets=repos,issues (or the GITHUB_TOOLSETS environment variable). Remote server: the X-MCP-Toolsets header or a /x/{toolset} URL. Add --tools or X-MCP-Tools for single extra tools.'],
      ['Does read-only mode reduce tokens?', 'Yes, as a side effect: it removes every write tool from the list, so their definitions are no longer sent. The docs describe it as a security filter that takes precedence over all other settings.']], defaults: { servers: 1, tools: 52, tpt: 583 } }
];
function calcHtml(p) {
  return '<form id="calc" class="grid" autocomplete="off">' +
  '<div class="card"><div class="modes"><label><input type="radio" name="mode" id="mode-quick" value="quick">Quick estimate</label><label><input type="radio" name="mode" id="mode-paste" value="paste">Paste tools/list JSON</label></div>' +
  '<div id="quick-box"><div class="row"><div><label for="servers">MCP servers enabled</label><input id="servers" type="number" min="0" step="1"></div><div><label for="tools">Avg tools per server</label><input id="tools" type="number" min="0" step="1"></div></div>' +
  '<label for="tpt">Avg tokens per tool definition</label><input id="tpt" type="number" min="0" step="1"></div>' +
  '<div id="paste-box" hidden><label for="tools-json">tools/list JSON</label><textarea id="tools-json" spellcheck="false" placeholder="{&quot;tools&quot;:[...]}"></textarea>' +
  '<button type="button" id="analyze">Analyze</button><button type="button" class="sec" id="sample">Load sample</button><div id="paste-error" class="err" role="alert"></div>' +
  '<label for="cpt">Characters per token (calibration)</label><input id="cpt" type="number" min="1" max="10" step="0.1"></div>' +
  '<label for="model">Model (official price, verified ' + C.VERIFIED + ')</label><select id="model"></select>' +
  '<div class="row"><div><label for="inp">Input $ / 1M tokens</label><input id="inp" type="number" min="0" step="0.001"></div><div><label for="cached">Cached input $ / 1M</label><input id="cached" type="number" min="0" step="0.001"></div></div>' +
  '<div class="row"><div><label for="hit">Cache-hit rate %</label><input id="hit" type="number" min="0" max="100" step="1"></div><div><label for="ctx">Context window (tokens) - set yours</label><input id="ctx" type="number" min="1000" step="1000"></div></div>' +
  '<div class="row"><div><label for="turns">Model turns per session</label><input id="turns" type="number" min="1" step="1"></div><div><label for="sessions">Sessions per day</label><input id="sessions" type="number" min="0" step="1"></div></div>' +
  '<label for="days">Days per month</label><input id="days" type="number" min="1" max="31" step="1"></div>' +
  '<div class="card" aria-live="polite"><div id="o-label" class="note"></div><div class="kpis">' +
  '<div class="kpi"><span>Definition tokens / turn</span><b id="o-tokens">-</b></div><div class="kpi"><span>Share of context window</span><b id="o-ctx">-</b></div>' +
  '<div class="kpi"><span>Cost per turn</span><b id="o-turn">-</b></div><div class="kpi"><span>Cost per session</span><b id="o-session">-</b></div>' +
  '<div class="kpi"><span>Cost per month</span><b id="o-month">-</b></div><div class="kpi"><span>Tokens per month</span><b id="o-mtok">-</b></div>' +
  '<div class="kpi"><span>Saved by cache / month</span><b id="o-cache">-</b></div><div class="kpi"><span>Trim top 3 tools / month</span><b id="o-trim">-</b></div>' +
  '<div class="kpi"><span>Tools</span><b id="o-tools">-</b></div><div class="kpi"><span>Schema issues</span><b id="o-issues">-</b></div></div>' +
  '<div class="bar" title="share of context window"><i id="ctx-bar"></i></div><div class="note" id="o-trim-names"></div>' +
  '<button type="button" id="copy-link">Copy share link</button><button type="button" class="sec" id="dl-csv">CSV</button><button type="button" class="sec" id="dl-json">JSON</button><div id="copy-done" class="note"></div>' +
  inlineCta(p.slug) + affHtml() + '</div></form>' + (p.limits ? limitsHtml() : '') +
  '<div class="card" style="margin-top:16px"><table><thead><tr><th>Tool</th><th>Est. tokens</th><th>Desc.</th><th>Schema</th><th>Props</th><th>Issues</th></tr></thead><tbody id="tool-rows"></tbody></table><p class="note">Tool table fills in paste mode. Estimates only - see FAQ.</p></div>';
}
function limitsHtml() {
  return '<div class="card" id="limit-check" style="margin-top:16px" aria-live="polite"><h2>Tool limit check</h2><p class="note">Quick mode: total = servers x tools, per-server = avg tools per server. Paste mode: the pasted server\'s tool count. Limits checked ' + C.LIMITS_CHECKED + '.</p><p><b id="o-limit">-</b></p>' +
  '<table><thead><tr><th>Client</th><th>Your tools / limit</th><th>Status</th><th>What happens</th></tr></thead><tbody id="limit-rows"></tbody></table></div>';
}
function affHtml() { return /^https:\/\/[^\s"'<>]+$/.test(AFF || '') ? '<div><a class="ad" id="aff" href="' + esc(AFF) + '" rel="sponsored noopener" target="_blank"><small>Ad</small>' + esc(AFF_LABEL) + '</a></div>' : ''; }
function rel(depth) { return depth ? '../' : './'; }
function nav(depth) { const r = rel(depth); return '<header><a class="brand" href="' + r + '">' + NAME + '</a><nav>' +
  PAGES.filter((p) => p.slug).map((p) => '<a href="' + r + p.slug + '/">' + esc(p.h1.replace(/ calculator$/i, '')) + '</a>').join('') + '<a href="' + r + 'pricing-sources/">Price sources</a></nav></header>'; }
function shell(o) {
  const url = SITE + '/' + (o.slug ? o.slug + '/' : ''); const r = rel(o.depth);
  const ld = o.ld.map((x) => '<script type="application/ld+json">' + JSON.stringify(x).replace(/</g, '\\u003c') + '<\/script>').join('');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>' + esc(o.title) + '</title><meta name="description" content="' + esc(o.desc) + '"><link rel="canonical" href="' + url + '">' +
  '<meta property="og:type" content="website"><meta property="og:title" content="' + esc(o.title) + '"><meta property="og:description" content="' + esc(o.desc) + '"><meta property="og:url" content="' + url + '">' +
  '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 32 32\'%3E%3Crect width=\'32\' height=\'32\' rx=\'7\' fill=\'%236ee7b7\'/%3E%3C/svg%3E"><meta name="twitter:card" content="summary"><link rel="stylesheet" href="' + r + 'assets/style.css">' + ld + '</head>' +
  '<body' + (o.defaults ? ' data-defaults="' + esc(JSON.stringify(o.defaults)) + '"' : '') + '>' + nav(o.depth) + '<main>' + o.main + '</main>' +
  '<footer><p>Free, runs in your browser. No cookies, no account, no data sent anywhere. Prices verified ' + C.VERIFIED + ' from official vendor pages - <a href="' + r + 'pricing-sources/">sources</a>. Not affiliated with Anthropic, OpenAI or Google.</p><p class="note pioneer-note">Pioneers: DM <a href="https://x.com/lipiDaiViet" rel="noopener">@lipiDaiViet</a> for community pricing</p></footer>' +
  (o.scripts ? '<script src="' + r + 'assets/core.js"><\/script><script src="' + r + 'assets/app.js"><\/script>' : '') + '</body></html>\n';
}
function faqHtml(f) { return '<h2>FAQ</h2>' + f.map(([q, a]) => '<details><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>').join(''); }
function write(rp, s) { const f = path.join(DIST, rp); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); }
function build() {
  fs.rmSync(DIST, { recursive: true, force: true }); fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });
  for (const a of ['core.js', 'app.js', 'style.css']) fs.copyFileSync(path.join(ROOT, 'src', a), path.join(DIST, 'assets', a));
  const urls = [];
  for (const p of PAGES) {
    const depth = p.slug ? 1 : 0; const faq = p.faq.concat(COMMON_FAQ); const url = SITE + '/' + (p.slug ? p.slug + '/' : '');
    const ld = [{ '@context': 'https://schema.org', '@type': 'WebApplication', name: p.h1, url, applicationCategory: 'DeveloperApplication', operatingSystem: 'Any', browserRequirements: 'Requires JavaScript', description: p.desc, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }];
    const main = '<h1>' + esc(p.h1) + '</h1><p class="lead">' + esc(p.lead) + '</p>' + calcHtml(p) + '<article>' + p.body.join('') + faqHtml(faq) + '</article>' + productsHtml(p.slug);
    write((p.slug ? p.slug + '/' : '') + 'index.html', shell({ slug: p.slug, depth, title: p.title, desc: p.desc, ld, main, defaults: p.defaults, scripts: true })); urls.push(url);
  }
  const rows = C.MODELS.map((m) => '<tr><td>' + esc(m.vendor) + '</td><td>' + esc(m.label) + '</td><td>$' + m.input + '</td><td>$' + m.cached + '</td><td><a href="' + esc(m.src) + '" rel="nofollow noopener">official page</a></td></tr>').join('');
  const sdesc = 'Official per-1M-token input and cached-input prices used by the MCP Context Cost Calculator, with source links and verification date ' + C.VERIFIED + '.';
  write('pricing-sources/index.html', shell({ slug: 'pricing-sources', depth: 1, title: 'Model price sources - MCP Context Cost Calculator', desc: sdesc,
    ld: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: 'Model price sources', url: SITE + '/pricing-sources/', description: sdesc }],
    main: '<h1>Model price sources</h1><p class="lead">Verified ' + C.VERIFIED + '. USD per 1M tokens, standard tier. Always confirm on the vendor page before budgeting.</p><div class="card"><table><thead><tr><th>Vendor</th><th>Model</th><th>Input</th><th>Cached input / cache hit</th><th>Source</th></tr></thead><tbody>' + rows + '</tbody></table></div><p class="note">Quick-mode default: ' + esc(SD) + ' Source: <a href="https://serverdex.io/articles/mcp-context-tax" rel="nofollow noopener">serverdex.io</a>.</p>' + productsHtml('pricing-sources') }));
  urls.push(SITE + '/pricing-sources/');
  write('404.html', shell({ slug: '', depth: 0, title: 'Page not found - ' + NAME, desc: 'Page not found.', ld: [], main: '<h1>Page not found</h1><p><a href="' + SITE + '/">Open the MCP Context Cost Calculator</a></p>' }).replace(/href="\.\//g, 'href="' + SITE + '/'));
  const today = new Date().toISOString().slice(0, 10);
  write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map((u) => '  <url><loc>' + u + '</loc><lastmod>' + today + '</lastmod></url>').join('\n') + '\n</urlset>\n');
  write('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + SITE + '/sitemap.xml\n');
  write('.nojekyll', '');
  return urls;
}
const urls = build(); console.log('built ' + urls.length + ' pages -> ' + DIST);
module.exports = { PAGES };
