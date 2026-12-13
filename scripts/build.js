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
    body: ['<h2>1. Disable servers you do not use in this project</h2><p>Every enabled server\'s tools are sent each turn. Removing one median server removes roughly 4.5k tokens per turn (' + esc(SD) + ').</p>',
      '<h2>2. Shorten descriptions</h2><p>Keep descriptions to what the model needs to choose the tool; move examples and long docs elsewhere.</p>',
      '<h2>3. Split large servers</h2><p>Expose a small default toolset and put rarely used tools in a separate server you enable when needed.</p>',
      '<h2>4. Load tools on demand where your client supports it</h2><p>Some clients can search or defer tool definitions instead of loading all of them up front. Check your client\'s documentation.</p>',
      '<h2>5. Keep the tool block cache-friendly</h2><p>Put tool definitions in a stable prefix so prompt caching can serve them at the cached-input price. Compare 0% vs your real hit rate below.</p>'],
    faq: [], defaults: { hit: 0 } },
  { slug: 'prompt-caching-mcp-tools', title: 'Prompt Caching for MCP Tools - savings calculator', h1: 'Prompt caching savings for tool definitions',
    desc: 'See how much prompt caching saves on MCP tool definitions per month at your cache-hit rate on GPT, Claude and Gemini, using official cached-input prices.',
    lead: 'Set the cache-hit rate you observe. The "saved by cache" figure compares it with paying full input price on every turn.',
    body: ['<h2>What this does not include</h2><p>Cache write premiums (Anthropic, and Google from Jan 12, 2027) and storage fees are not modeled. With very low traffic, writes can outweigh hits; check the official pages.</p>'],
    faq: [], defaults: { hit: 80 } }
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
  affHtml() + '</div></form>' +
  '<div class="card" style="margin-top:16px"><table><thead><tr><th>Tool</th><th>Est. tokens</th><th>Desc.</th><th>Schema</th><th>Props</th><th>Issues</th></tr></thead><tbody id="tool-rows"></tbody></table><p class="note">Tool table fills in paste mode. Estimates only - see FAQ.</p></div>';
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
  '<meta name="twitter:card" content="summary"><link rel="stylesheet" href="' + r + 'assets/style.css">' + ld + '</head>' +
  '<body' + (o.defaults ? ' data-defaults="' + esc(JSON.stringify(o.defaults)) + '"' : '') + '>' + nav(o.depth) + '<main>' + o.main + '</main>' +
  '<footer><p>Free, runs in your browser. No cookies, no account, no data sent anywhere. Prices verified ' + C.VERIFIED + ' from official vendor pages - <a href="' + r + 'pricing-sources/">sources</a>. Not affiliated with Anthropic, OpenAI or Google.</p></footer>' +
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
    const main = '<h1>' + esc(p.h1) + '</h1><p class="lead">' + esc(p.lead) + '</p>' + calcHtml(p) + '<article>' + p.body.join('') + faqHtml(faq) + '</article>';
    write((p.slug ? p.slug + '/' : '') + 'index.html', shell({ slug: p.slug, depth, title: p.title, desc: p.desc, ld, main, defaults: p.defaults, scripts: true })); urls.push(url);
  }
  const rows = C.MODELS.map((m) => '<tr><td>' + esc(m.vendor) + '</td><td>' + esc(m.label) + '</td><td>$' + m.input + '</td><td>$' + m.cached + '</td><td><a href="' + esc(m.src) + '" rel="nofollow noopener">official page</a></td></tr>').join('');
  const sdesc = 'Official per-1M-token input and cached-input prices used by the MCP Context Cost Calculator, with source links and verification date ' + C.VERIFIED + '.';
  write('pricing-sources/index.html', shell({ slug: 'pricing-sources', depth: 1, title: 'Model price sources - MCP Context Cost Calculator', desc: sdesc,
    ld: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: 'Model price sources', url: SITE + '/pricing-sources/', description: sdesc }],
    main: '<h1>Model price sources</h1><p class="lead">Verified ' + C.VERIFIED + '. USD per 1M tokens, standard tier. Always confirm on the vendor page before budgeting.</p><div class="card"><table><thead><tr><th>Vendor</th><th>Model</th><th>Input</th><th>Cached input / cache hit</th><th>Source</th></tr></thead><tbody>' + rows + '</tbody></table></div><p class="note">Quick-mode default: ' + esc(SD) + ' Source: <a href="https://serverdex.io/articles/mcp-context-tax" rel="nofollow noopener">serverdex.io</a>.</p>' }));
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
