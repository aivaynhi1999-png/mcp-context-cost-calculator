'use strict';
// Real headless Chrome against the built site served at a SUBPATH (mirrors GitHub Pages /<repo>/).
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { serve, dump, raw, text } = require('./_browser.js'); const C = require('../src/core.js');
const ROOT = path.join(__dirname, '..'); const SUB = 'mcp-context-cost-calculator';
let n = 0; function t(name, fn) { try { fn(); n++; console.log('ok  ' + name); } catch (e) { console.error('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } }
const near = (a, b) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), a + ' != ' + b);
const b64u = (s) => Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
(async () => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'mcc-dom-')); const d = path.join(top, SUB);
  cp.execFileSync('node', ['scripts/build.js'], { cwd: ROOT, env: Object.assign({}, process.env, { DIST_DIR: d, SITE_URL: 'https://example.test/' + SUB, AFFILIATE_URL: '' }), stdio: 'pipe' });
  const { srv, port } = await serve(top); const base = 'http://127.0.0.1:' + port + '/' + SUB;
  try {
    const home = await dump(base + '/');
    t('home: JS booted at subpath, no NaN/undefined', () => { assert.ok(/data-ready="1"/.test(home)); const b = home.slice(home.indexOf('<body')); assert.ok(!/NaN|undefined|\[object/.test(b.replace(/<script[\s\S]*?<\/script>/g, ''))); });
    t('home: default quick estimate = 22,680 tokens, $1,360.80/month (Sonnet 5.5, 20x50x30)', () => {
      const c = C.costModel({ defTokens: 22680, inp: 2, cached: 0.1, hit: 0, turns: 20, sessions: 50, days: 30, ctx: 200000 });
      near(Number(raw(home, 'o-tokens')), 22680); near(Number(raw(home, 'o-month')), c.perMonth); near(Number(raw(home, 'o-turn')), c.perTurn); near(Number(raw(home, 'o-ctx')), 11.34); assert.strictEqual(text(home, 'o-month'), '$1,361'); });
    t('home: model dropdown has 11 presets + Custom', () => { const sel = /<select id="model">([\s\S]*?)<\/select>/.exec(home)[1]; assert.strictEqual((sel.match(/<option/g) || []).length, 12); });
    t('home: affiliate hidden', () => { assert.ok(!/id="aff"/.test(home)); });
    const q = await dump(base + '/?model=gpt-6-luna&inp=0.1&cached=0.01&hit=50&servers=10&tools=20&tpt=300&turns=10&sessions=100&days=30&ctx=400000&label=Team%20A');
    t('query params drive the calculation (10x20x300 tok, 50% cache on Luna)', () => { const c = C.costModel({ defTokens: 60000, inp: 0.1, cached: 0.01, hit: 50, turns: 10, sessions: 100, days: 30, ctx: 400000 });
      near(Number(raw(q, 'o-tokens')), 60000); near(Number(raw(q, 'o-month')), c.perMonth); near(Number(raw(q, 'o-cache')), c.cacheSavingMonth); near(Number(raw(q, 'o-ctx')), 15); assert.strictEqual(text(q, 'o-label'), 'Scenario: Team A'); });
    const bad = await dump(base + '/?servers=abc&hit=-50&model=nope&mode=zzz&turns=1e99');
    t('bad query params ignored/clamped safely (defaults kept, no crash)', () => { assert.ok(/data-ready="1"/.test(bad)); near(Number(raw(bad, 'o-tokens')), 22680);
      const c = C.costModel({ defTokens: 22680, inp: 2, cached: 0.1, hit: 0, turns: 100000, sessions: 50, days: 30, ctx: 200000 }); near(Number(raw(bad, 'o-month')), c.perMonth); });
    const xss = await dump(base + '/?label=%22%3E%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E&model=%3Cscript%3E');
    t('XSS via label/model query does not inject markup', () => { assert.ok(/data-ready="1"/.test(xss)); assert.ok(!/<img src="?x/i.test(xss)); assert.ok(/&lt;img src=x onerror=alert\(1\)&gt;/.test(xss)); });
    const tools = { tools: [{ name: 'read_file', description: 'Read a file', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
      { name: '<img src=x onerror=alert(2)>', description: '<script>alert(3)<\/script>' }, { name: 'big_tool', description: 'x'.repeat(2000), inputSchema: { type: 'object', properties: {} } }] };
    const a = C.analyzeTools(tools.tools, 4);
    const hp = await dump(base + '/mcp-token-counter/#tools=' + b64u(JSON.stringify(tools)));
    t('shared #tools= hash: paste mode computes per-tool tokens = core', () => { assert.ok(/data-ready="1"/.test(hp)); near(Number(raw(hp, 'o-tokens')), a.totalTokens); near(Number(raw(hp, 'o-tools')), 3); near(Number(raw(hp, 'o-issues')), a.issueCount);
      const tb = /<tbody id="tool-rows">([\s\S]*?)<\/tbody>/.exec(hp)[1]; assert.strictEqual((tb.match(/<tr>/g) || []).length, 3); assert.ok(tb.indexOf('big_tool') < tb.indexOf('read_file'), 'sorted by tokens desc'); });
    t('XSS via pasted tool names/descriptions is rendered as text', () => { assert.ok(!/<img src="?x/i.test(hp) && !/<script>alert\(3\)/.test(hp)); assert.ok(/&lt;img src=x onerror=alert\(2\)&gt;/.test(hp)); });
    const badHash = await dump(base + '/mcp-token-counter/#tools=' + b64u('{not json'));
    t('invalid shared JSON shows an error, page still works', () => { assert.ok(/data-ready="1"/.test(badHash)); assert.ok(/Invalid JSON/.test(text(badHash, 'paste-error') || '')); });
    const cl = await dump(base + '/claude-mcp-context-cost/');
    t('Claude page preset: Sonnet 5.5, 70% cache hit', () => { const c = C.costModel({ defTokens: 22680, inp: 2, cached: 0.1, hit: 70, turns: 20, sessions: 50, days: 30, ctx: 200000 }); near(Number(raw(cl, 'o-month')), c.perMonth); assert.ok(/<option value="claude-sonnet-5.5" selected/.test(cl) || /data-defaults="[^"]*claude-sonnet-5.5/.test(cl)); });
    const cc = await dump(base + '/claude-code-mcp-context-usage/');
    t('Claude Code page: boots in Chrome, Sonnet 5.5 preset, Ship-Safe Kit inline CTA', () => { assert.ok(/data-ready="1"/.test(cc)); assert.ok(/<h1>Claude Code MCP context usage<\/h1>/.test(cc)); const c = C.costModel({ defTokens: 22680, inp: 2, cached: 0.1, hit: 70, turns: 20, sessions: 50, days: 30, ctx: 200000 }); near(Number(raw(cc, 'o-month')), c.perMonth); assert.ok(/utm_content=inline_claude-code-mcp-context-usage/.test(cc)); });
    const gm = await dump(base + '/gemini-function-declarations-cost/');
    t('Gemini page preset: Neon $3/$0.15, 1M ctx', () => { const c = C.costModel({ defTokens: 22680, inp: 3, cached: 0.15, hit: 50, turns: 20, sessions: 50, days: 30, ctx: 1000000 }); near(Number(raw(gm, 'o-month')), c.perMonth); near(Number(raw(gm, 'o-ctx')), 2.268); });
    const ck = await dump(base + '/mcp-server-optimization-checklist/');
    t('new SEO page (checklist) boots in Chrome at subpath with Gumroad CTA + hub link rendered', () => { assert.ok(/data-ready="1"/.test(ck)); assert.ok(/<h1>MCP server optimization checklist<\/h1>/.test(ck));
      assert.strictEqual((ck.match(/class="prod"/g) || []).length, 4); assert.ok(/id="hub-link"/.test(ck) && /id="cta-inline"/.test(ck)); });
    const bg = await dump(base + '/ai-agent-token-budget-guide/');
    t('token budget guide: default calc matches the worked example ($1,361/month, 11.34% ctx)', () => { near(Number(raw(bg, 'o-tokens')), 22680); near(Number(raw(bg, 'o-ctx')), 11.34); assert.strictEqual(text(bg, 'o-month'), '$1,361'); assert.ok(/1,360\.80/.test(bg)); });
    const tl = await dump(base + '/mcp-tool-limit/');
    t('tool-limit page in Chrome: 6x25 = 150 tools -> VS Code OVER, Cursor WARNING, per-server OK; cost = core', () => { assert.ok(/data-ready="1"/.test(tl));
      assert.ok(/data-id="vscode" data-status="over"/.test(tl) && /data-id="cursor40" data-status="warn"/.test(tl) && /data-id="cursor128" data-status="ok"/.test(tl) && /data-id="claudecode" data-status="ok"/.test(tl));
      assert.strictEqual(raw(tl, 'o-limit'), 'over'); near(Number(raw(tl, 'o-tokens')), 75600); assert.ok(/150 \/ 128 \(per chat request\)/.test(tl));
      const c = C.costModel({ defTokens: 75600, inp: 2, cached: 0.1, hit: 0, turns: 20, sessions: 50, days: 30, ctx: 200000 }); near(Number(raw(tl, 'o-month')), c.perMonth); assert.ok(/utm_content=inline_mcp-tool-limit/.test(tl)); });
    const tl2 = await dump(base + '/mcp-tool-limit/?servers=3&tools=10');
    t('tool-limit page: 3x10 = 30 tools -> within all limits', () => { assert.strictEqual(raw(tl2, 'o-limit'), 'ok'); assert.ok(!/data-status="(over|warn)"/.test(tl2)); });
    const tl3 = await dump(base + '/mcp-tool-limit/?servers=1&tools=167');
    t('tool-limit page: one 167-tool server -> per-server 128 OVER too', () => { assert.ok(/data-id="cursor128" data-status="over"/.test(tl3) && /data-id="vscode" data-status="over"/.test(tl3)); });
    t('limit panel absent on home', () => { assert.ok(!/id="limit-check"/.test(home)); });
    const gh = await dump(base + '/github-mcp-server-token-cost/');
    t('GitHub MCP page in Chrome: preset 1x52x583 = 30,316 tokens (PR #1159 default size), cost = core, Ship-Safe Kit inline CTA', () => { assert.ok(/data-ready="1"/.test(gh)); assert.ok(/<h1>GitHub MCP server token cost<\/h1>/.test(gh)); near(Number(raw(gh, 'o-tokens')), 30316);
      const c = C.costModel({ defTokens: 30316, inp: 2, cached: 0.1, hit: 0, turns: 20, sessions: 50, days: 30, ctx: 200000 }); near(Number(raw(gh, 'o-month')), c.perMonth); assert.ok(/utm_content=inline_github-mcp-server-token-cost/.test(gh) && /utm_content=footer_github-mcp-server-token-cost/.test(gh)); });
    const src = await dump(base + '/pricing-sources/');
    t('pricing-sources renders 11 rows; 404 page exists', () => { assert.strictEqual((src.match(/official page<\/a>/g) || []).length, 11); assert.ok(fs.existsSync(path.join(d, '404.html'))); });
    t('Ship-Safe Kit CTA rendered in Chrome on home + pricing-sources', () => { assert.ok(/id="kit-cta"/.test(home) && /mcp-ship-safe-kit\?utm_source=mcp-context-cost-calculator/.test(home)); assert.ok(/id="kit-cta"/.test(src) && !/id="cta-inline"/.test(src)); });
  } finally { srv.close(); }
  console.log(n + ' DOM tests passed' + (process.exitCode ? ' (WITH FAILURES)' : ''));
})().catch((e) => { console.error('DOM TEST CRASH', e.message); process.exit(1); });
