/* MCP Context Cost Calculator - pure logic (browser + Node). No network, no storage. */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.MCC = f(); })(this, function () {
  'use strict';
  // Prices: USD per 1M INPUT tokens (standard tier) + cached-input/cache-hit price. Verified 2026-12-13 from the official pages below.
  var VERIFIED = '2026-12-13';
  var SRC = {
    openai: 'https://developers.openai.com/api/docs/pricing',
    anthropic: 'https://platform.claude.com/docs/en/about-claude/pricing',
    google: 'https://ai.google.dev/gemini-api/docs/pricing'
  };
  var MODELS = [
    { id: 'gpt-6.3-astra', vendor: 'OpenAI', label: 'GPT-6.3 Astra', input: 8.00, cached: 0.40, src: SRC.openai },
    { id: 'gpt-6.2-sol', vendor: 'OpenAI', label: 'GPT-6.2 Sol', input: 2.00, cached: 0.10, src: SRC.openai },
    { id: 'gpt-6.1-terra', vendor: 'OpenAI', label: 'GPT-6.1 Terra', input: 1.00, cached: 0.05, src: SRC.openai },
    { id: 'gpt-6-luna', vendor: 'OpenAI', label: 'GPT-6 Luna', input: 0.10, cached: 0.01, src: SRC.openai },
    { id: 'claude-fable-5.2', vendor: 'Anthropic', label: 'Claude Fable 5.2', input: 8.00, cached: 0.20, src: SRC.anthropic },
    { id: 'claude-opus-5.5', vendor: 'Anthropic', label: 'Claude Opus 5.5', input: 4.00, cached: 0.20, src: SRC.anthropic },
    { id: 'claude-sonnet-5.5', vendor: 'Anthropic', label: 'Claude Sonnet 5.5', input: 2.00, cached: 0.10, src: SRC.anthropic },
    { id: 'claude-haiku-5.5', vendor: 'Anthropic', label: 'Claude Haiku 5.5 (prompts <=100k)', input: 0.10, cached: 0.01, src: SRC.anthropic },
    { id: 'gemini-4-carbon', vendor: 'Google', label: 'Gemini 4 Carbon', input: 4.00, cached: 0.20, src: SRC.google },
    { id: 'gemini-4-neon', vendor: 'Google', label: 'Gemini 4 Neon', input: 3.00, cached: 0.15, src: SRC.google },
    { id: 'gemini-4-hydrogen', vendor: 'Google', label: 'Gemini 4 Hydrogen', input: 1.50, cached: 0.075, src: SRC.google }
  ];
  // Quick-mode default: Serverdex "The MCP context tax" (Dec 12 2026): median server ~9 tools, ~4,540 tokens of definitions -> ~504 tokens/tool.
  var DEFAULT_STATE = { mode: 'quick', model: 'claude-sonnet-5.5', inp: 2, cached: 0.1, hit: 0, turns: 20, sessions: 50, days: 30, ctx: 200000,
    servers: 5, tools: 9, tpt: 504, cpt: 4, label: '' };

  function num(v, lo, hi, def) {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return def;
    var n = Number(v); if (!isFinite(n)) return def; return Math.min(hi, Math.max(lo, n));
  }
  function findModel(id) { for (var i = 0; i < MODELS.length; i++) if (MODELS[i].id === id) return MODELS[i]; return null; }
  function estimateTokens(s, cpt) { cpt = num(cpt, 1, 10, 4); return Math.ceil(String(s == null ? '' : s).length / cpt); }

  function parseTools(text) {
    var j; if (typeof text !== 'string' || !text.trim()) return { tools: [], error: 'Paste a tools/list JSON response first.' };
    if (text.length > 2000000) return { tools: [], error: 'Input too large (max 2 MB).' };
    try { j = JSON.parse(text); } catch (e) { return { tools: [], error: 'Invalid JSON: ' + e.message }; }
    var t = Array.isArray(j) ? j : (j && Array.isArray(j.tools)) ? j.tools : (j && j.result && Array.isArray(j.result.tools)) ? j.result.tools : null;
    if (!t) return { tools: [], error: 'No tools array found. Expected [...], {"tools":[...]} or {"result":{"tools":[...]}}.' };
    t = t.filter(function (x) { return x && typeof x === 'object' && !Array.isArray(x); });
    if (t.length > 2000) return { tools: [], error: 'Too many tools (max 2000).' };
    return { tools: t, error: null };
  }
  function depth(o, d) { if (!o || typeof o !== 'object' || d > 60) return d; var m = d; for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) m = Math.max(m, depth(o[k], d + 1)); return m; }
  function countProps(o, d) { d = d || 0; if (!o || typeof o !== 'object' || d > 60) return 0; var n = 0;
    for (var k in o) { if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
      if (k === 'properties' && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) n += Object.keys(o[k]).length;
      n += countProps(o[k], d + 1); } return n; }

  function analyzeTools(tools, cpt) {
    var seen = {}, rows = [], total = 0, issues = 0;
    (tools || []).forEach(function (t, i) {
      var name = typeof t.name === 'string' ? t.name : '';
      var desc = typeof t.description === 'string' ? t.description : '';
      var schema = t.inputSchema || t.input_schema || t.parameters || null;
      var tokens = estimateTokens(JSON.stringify({ name: name, description: desc, inputSchema: schema }), cpt);
      var iss = [];
      if (!name) iss.push('missing name'); else if (!/^[a-zA-Z0-9_-]{1,64}$/.test(name)) iss.push('name not ^[a-zA-Z0-9_-]{1,64}$');
      if (name && seen[name]) iss.push('duplicate name'); seen[name] = 1;
      if (!desc) iss.push('missing description'); else if (desc.length > 1024) iss.push('description > 1024 chars');
      if (!schema) iss.push('missing inputSchema');
      var dp = schema ? depth(schema, 0) : 0; if (dp > 8) iss.push('schema depth ' + dp + ' > 8');
      var props = countProps(schema); if (props > 30) iss.push(props + ' properties > 30');
      total += tokens; issues += iss.length;
      rows.push({ idx: i + 1, name: name || '(unnamed #' + (i + 1) + ')', tokens: tokens, descTokens: estimateTokens(desc, cpt),
        schemaTokens: schema ? estimateTokens(JSON.stringify(schema), cpt) : 0, props: props, depth: dp, issues: iss });
    });
    return { rows: rows, totalTokens: total, issueCount: issues, toolCount: rows.length };
  }
  function quickTokens(servers, tools, tpt) { return Math.round(num(servers, 0, 1000, 0) * num(tools, 0, 1000, 0) * num(tpt, 0, 100000, 0)); }

  function costModel(p) {
    var defTokens = num(p.defTokens, 0, 1e9, 0), inp = num(p.inp, 0, 1000, 0), cached = num(p.cached, 0, 1000, 0), hit = num(p.hit, 0, 100, 0);
    var turns = num(p.turns, 1, 100000, 1), sessions = num(p.sessions, 0, 1e7, 0), days = num(p.days, 1, 31, 30), ctx = num(p.ctx, 1000, 1e9, 200000);
    var blended = (hit / 100) * cached + (1 - hit / 100) * inp; // USD per 1M tokens
    var perTurn = defTokens * blended / 1e6, perSession = perTurn * turns, perDay = perSession * sessions, perMonth = perDay * days;
    var noCacheMonth = defTokens * inp / 1e6 * turns * sessions * days;
    return { defTokens: defTokens, blended: blended, perTurn: perTurn, perSession: perSession, perDay: perDay, perMonth: perMonth,
      monthlyTokens: defTokens * turns * sessions * days, ctxPct: defTokens / ctx * 100, noCacheMonth: noCacheMonth, cacheSavingMonth: noCacheMonth - perMonth };
  }
  function trimSavings(rows, n, params) {
    var sorted = (rows || []).slice().sort(function (a, b) { return b.tokens - a.tokens; }); n = Math.max(0, Math.min(sorted.length, Math.floor(num(n, 0, 1e6, 0))));
    var removed = sorted.slice(0, n).reduce(function (s, r) { return s + r.tokens; }, 0);
    var all = sorted.reduce(function (s, r) { return s + r.tokens; }, 0);
    var before = costModel(Object.assign({}, params, { defTokens: all })), after = costModel(Object.assign({}, params, { defTokens: all - removed }));
    return { removedTools: sorted.slice(0, n).map(function (r) { return r.name; }), removedTokens: removed, monthlySaving: before.perMonth - after.perMonth };
  }

  var KEYS = { inp: [0, 1000], cached: [0, 1000], hit: [0, 100], turns: [1, 100000], sessions: [0, 1e7], days: [1, 31], ctx: [1000, 1e9], servers: [0, 1000], tools: [0, 1000], tpt: [0, 100000], cpt: [1, 10] };
  function sanitize(s) {
    var out = {}, d = DEFAULT_STATE; s = s || {};
    out.mode = s.mode === 'paste' ? 'paste' : 'quick';
    out.model = (s.model === 'custom' || findModel(s.model)) ? s.model : d.model;
    Object.keys(KEYS).forEach(function (k) { out[k] = num(s[k], KEYS[k][0], KEYS[k][1], d[k]); });
    out.label = typeof s.label === 'string' ? s.label.replace(/[\u0000-\u001f]/g, '').slice(0, 80) : '';
    return out;
  }
  function parseQuery(search) {
    var o = {}; if (typeof search !== 'string') return o; var q = search.charAt(0) === '?' ? search.slice(1) : search;
    q.split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); var k, v;
      try { k = decodeURIComponent((i < 0 ? kv : kv.slice(0, i)).replace(/\+/g, ' ')); v = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { return; }
      if (k === 'mode' || k === 'model' || k === 'label' || KEYS[k]) o[k] = v; });
    var r = {}; Object.keys(o).forEach(function (k) {
      if (KEYS[k]) { var n = Number(o[k]); if (o[k] !== '' && isFinite(n)) r[k] = Math.min(KEYS[k][1], Math.max(KEYS[k][0], n)); }
      else if (k === 'mode') { if (o[k] === 'paste' || o[k] === 'quick') r.mode = o[k]; }
      else if (k === 'model') { if (o[k] === 'custom' || findModel(o[k])) r.model = o[k]; }
      else if (k === 'label') r.label = o[k].replace(/[\u0000-\u001f]/g, '').slice(0, 80);
    }); return r;
  }
  function toQuery(s) { s = sanitize(s); var parts = []; ['mode', 'model'].concat(Object.keys(KEYS)).forEach(function (k) { parts.push(k + '=' + encodeURIComponent(String(s[k]))); });
    if (s.label) parts.push('label=' + encodeURIComponent(s.label)); return '?' + parts.join('&'); }
  function csvCell(v) { var s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function toCSV(rows) { var h = ['#', 'tool', 'est_tokens', 'description_tokens', 'schema_tokens', 'properties', 'schema_depth', 'issues'];
    return [h.join(',')].concat((rows || []).map(function (r) { return [r.idx, r.name, r.tokens, r.descTokens, r.schemaTokens, r.props, r.depth, r.issues.join('; ')].map(csvCell).join(','); })).join('\n') + '\n'; }
  function fmtUsd(n) { if (!isFinite(n)) return '$0'; var a = Math.abs(n);
    if (a === 0) return '$0.00'; if (a < 0.01) return '$' + n.toPrecision(3); if (a < 100) return '$' + n.toFixed(2);
    return '$' + Math.round(n).toLocaleString('en-US'); }
  // Client tool-count limits (sources on /mcp-tool-limit/, checked 2026-12-15). total = enabled tools; perServer = largest single server.
  var LIMITS_CHECKED = '2026-12-15';
  function toolLimits(total, perServer) {
    total = Math.round(num(total, 0, 1e7, 0)); perServer = Math.round(num(perServer, 0, 1e7, 0));
    return [
      { id: 'vscode', client: 'VS Code (Copilot Chat)', limit: 128, scope: 'per chat request', count: total, status: total > 128 ? 'over' : 'ok',
        msg: total > 128 ? 'Over by ' + (total - 128) + ': "Cannot have more than 128 tools per request". Deselect tools or servers in Configure Tools.' : (128 - total) + ' tools of headroom.' },
      { id: 'cursor40', client: 'Cursor (total-tools warning)', limit: 40, scope: 'all enabled servers', count: total, status: total > 40 ? 'warn' : 'ok',
        msg: total > 40 ? 'Above 40: Cursor has shown "Exceeding total tools limit"; older builds sent only the first 40 tools. Toggle servers off per task.' : 'Under the 40-tool planning number.' },
      { id: 'cursor128', client: 'Cursor IDE agent (per server)', limit: 128, scope: 'per MCP server', count: perServer, status: perServer > 128 ? 'over' : 'ok',
        msg: perServer > 128 ? 'Tools after #128 of one server may fail with "tool not found" (bug reported Dec 14, 2026). Split the server or use the Agents Window.' : 'No server above 128 tools.' },
      { id: 'claudecode', client: 'Claude Code', limit: 0, scope: 'no fixed cap', count: total, status: 'ok',
        msg: 'No fixed tool cap; tool search defers definitions, so the context window is the practical limit.' }
    ];
  }
  function fmtInt(n) { return Math.round(n).toLocaleString('en-US'); }
  return { VERIFIED: VERIFIED, SRC: SRC, MODELS: MODELS, DEFAULT_STATE: DEFAULT_STATE, num: num, findModel: findModel, estimateTokens: estimateTokens,
    parseTools: parseTools, analyzeTools: analyzeTools, quickTokens: quickTokens, costModel: costModel, trimSavings: trimSavings,
    sanitize: sanitize, parseQuery: parseQuery, toQuery: toQuery, toCSV: toCSV, csvCell: csvCell, fmtUsd: fmtUsd, fmtInt: fmtInt, toolLimits: toolLimits, LIMITS_CHECKED: LIMITS_CHECKED };
});
