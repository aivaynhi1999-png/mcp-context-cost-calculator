'use strict';
const assert = require('assert'); const C = require('../src/core.js');
let n = 0; function t(name, fn) { try { fn(); n++; console.log('ok  ' + name); } catch (e) { console.error('FAIL ' + name + ': ' + e.message); process.exitCode = 1; } }
const near = (a, b) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), a + ' != ' + b);
t('11 model presets, all with https official source + positive prices, cached < input', () => { assert.strictEqual(C.MODELS.length, 11);
  C.MODELS.forEach((m) => { assert.ok(/^https:\/\//.test(m.src)); assert.ok(m.input > 0 && m.cached > 0 && m.cached < m.input); }); });
t('verified prices match official pages (spot check)', () => { assert.strictEqual(C.findModel('gpt-6.2-sol').input, 2); assert.strictEqual(C.findModel('claude-opus-5.5').cached, 0.2); assert.strictEqual(C.findModel('gemini-4-hydrogen').cached, 0.075); });
t('estimateTokens = ceil(len/cpt), bad cpt -> 4', () => { assert.strictEqual(C.estimateTokens('abcdefghi', 4), 3); assert.strictEqual(C.estimateTokens('abcdefghi', 'x'), 3); assert.strictEqual(C.estimateTokens('', 4), 0); assert.strictEqual(C.estimateTokens('abcdef', 2), 3); });
t('quickTokens default = 5 x 9 x 504 = 22,680', () => { assert.strictEqual(C.quickTokens(5, 9, 504), 22680); assert.strictEqual(C.quickTokens(-1, 9, 504), 0); });
t('costModel no cache: 22,680 tok @ $2 -> $0.04536/turn, $1,360.80/month (20x50x30)', () => {
  const c = C.costModel({ defTokens: 22680, inp: 2, cached: 0.1, hit: 0, turns: 20, sessions: 50, days: 30, ctx: 200000 });
  near(c.perTurn, 0.04536); near(c.perSession, 0.9072); near(c.perMonth, 1360.8); near(c.ctxPct, 11.34); assert.strictEqual(c.monthlyTokens, 680400000); near(c.cacheSavingMonth, 0); });
t('costModel 80% cache: blended 0.48 $/M, saving vs no cache', () => {
  const c = C.costModel({ defTokens: 1e6, inp: 2, cached: 0.1, hit: 80, turns: 1, sessions: 1, days: 1, ctx: 1e6 });
  near(c.blended, 0.48); near(c.perTurn, 0.48); near(c.noCacheMonth, 2); near(c.cacheSavingMonth, 1.52); near(c.ctxPct, 100); });
t('costModel clamps garbage (NaN, negative, huge hit)', () => { const c = C.costModel({ defTokens: 'abc', inp: -5, hit: 500, turns: 0, days: 99 });
  assert.strictEqual(c.defTokens, 0); assert.strictEqual(c.perMonth, 0); assert.ok(isFinite(c.ctxPct)); });
t('parseTools accepts array / {tools} / {result:{tools}}', () => { assert.strictEqual(C.parseTools('[{"name":"a"}]').tools.length, 1);
  assert.strictEqual(C.parseTools('{"tools":[{"name":"a"},{"name":"b"}]}').tools.length, 2); assert.strictEqual(C.parseTools('{"jsonrpc":"2.0","id":1,"result":{"tools":[{"name":"a"}]}}').tools.length, 1); });
t('parseTools rejects invalid JSON / wrong shape / empty', () => { assert.ok(C.parseTools('{oops').error); assert.ok(C.parseTools('{"x":1}').error); assert.ok(C.parseTools('').error); assert.ok(C.parseTools(null).error); });
t('analyzeTools tokens = estimate of {name,description,inputSchema} JSON', () => { const tool = { name: 'read_file', description: 'Read a file', inputSchema: { type: 'object', properties: { path: { type: 'string' } } } };
  const a = C.analyzeTools([tool], 4); assert.strictEqual(a.rows[0].tokens, Math.ceil(JSON.stringify({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema }).length / 4)); assert.strictEqual(a.totalTokens, a.rows[0].tokens); assert.deepStrictEqual(a.rows[0].issues, []); assert.strictEqual(a.rows[0].props, 1); });
t('linter flags missing/duplicate/invalid names, long desc, missing schema, >30 props', () => {
  const props = {}; for (let i = 0; i < 31; i++) props['p' + i] = { type: 'string' };
  const a = C.analyzeTools([{ name: 'a b', description: 'x'.repeat(1025) }, { name: 'dup', description: 'd', inputSchema: { type: 'object', properties: props } }, { name: 'dup', description: '', inputSchema: {} }, {}], 4);
  const iss = a.rows.map((r) => r.issues.join('|')); assert.ok(/name not/.test(iss[0]) && /1024/.test(iss[0]) && /missing inputSchema/.test(iss[0]));
  assert.ok(/31 properties/.test(iss[1])); assert.ok(/duplicate name/.test(iss[2]) && /missing description/.test(iss[2])); assert.ok(/missing name/.test(iss[3])); assert.strictEqual(a.toolCount, 4); });
t('linter flags deep schema (depth > 8)', () => { let s = { type: 'string' }; for (let i = 0; i < 6; i++) s = { type: 'object', properties: { x: s } }; const a = C.analyzeTools([{ name: 'deep', description: 'd', inputSchema: s }], 4); assert.ok(/schema depth/.test(a.rows[0].issues.join())); });
t('trimSavings removes heaviest N and prices the delta', () => { const rows = [{ name: 'a', tokens: 100 }, { name: 'b', tokens: 1000 }, { name: 'c', tokens: 500 }];
  const s = C.trimSavings(rows, 2, { inp: 1, cached: 0, hit: 0, turns: 1, sessions: 1, days: 1, ctx: 1e6 }); assert.deepStrictEqual(s.removedTools, ['b', 'c']); assert.strictEqual(s.removedTokens, 1500); near(s.monthlySaving, 1500 / 1e6); });
t('parseQuery: valid values kept, clamped, unknown model/mode/keys dropped', () => { const q = C.parseQuery('?model=gpt-6-luna&hit=150&turns=abc&mode=paste&evil=1&servers=3');
  assert.deepStrictEqual(q, { model: 'gpt-6-luna', hit: 100, mode: 'paste', servers: 3 }); assert.deepStrictEqual(C.parseQuery('?model=<script>&mode=x'), {}); assert.deepStrictEqual(C.parseQuery('?%E0%A4%A=1'), {}); });
t('label sanitized: control chars stripped, max 80 chars', () => { assert.strictEqual(C.parseQuery('?label=a%0Ab' + 'c'.repeat(100)).label.length, 80); assert.strictEqual(C.sanitize({ label: 'x\u0000y' }).label, 'xy'); });
t('toQuery -> parseQuery round-trip', () => { const s = C.sanitize({ mode: 'paste', model: 'custom', inp: 1.25, hit: 33, label: 'team a & b' }); const back = C.sanitize(C.parseQuery(C.toQuery(s))); assert.deepStrictEqual(back, s); });
t('toCSV escapes quotes/commas and neutralizes formula injection', () => { const csv = C.toCSV([{ idx: 1, name: '=HYPERLINK("x")', tokens: 5, descTokens: 1, schemaTokens: 2, props: 0, depth: 0, issues: ['a, b'] }]);
  assert.ok(csv.indexOf('"\'=HYPERLINK(""x"")"') > 0); assert.ok(csv.indexOf('"a, b"') > 0); assert.strictEqual(csv.split('\n')[0], '#,tool,est_tokens,description_tokens,schema_tokens,properties,schema_depth,issues'); });
t('fmtUsd formatting', () => { assert.strictEqual(C.fmtUsd(0), '$0.00'); assert.strictEqual(C.fmtUsd(0.04536), '$0.05'); assert.strictEqual(C.fmtUsd(0.001234), '$0.00123'); assert.strictEqual(C.fmtUsd(1360.8), '$1,361'); });
t('toolLimits: boundaries 128/40 and per-server, bad input -> 0', () => { const st = (a, b) => C.toolLimits(a, b).reduce((o, x) => (o[x.id] = x.status, o), {});
  assert.deepStrictEqual(st(128, 128), { vscode: 'ok', cursor40: 'warn', cursor128: 'ok', claudecode: 'ok' }); assert.deepStrictEqual(st(129, 129), { vscode: 'over', cursor40: 'warn', cursor128: 'over', claudecode: 'ok' });
  assert.deepStrictEqual(st(40, 10), { vscode: 'ok', cursor40: 'ok', cursor128: 'ok', claudecode: 'ok' }); assert.strictEqual(st(41, 10).cursor40, 'warn');
  assert.deepStrictEqual(st('abc', -5), { vscode: 'ok', cursor40: 'ok', cursor128: 'ok', claudecode: 'ok' }); assert.ok(/Over by 22/.test(C.toolLimits(150, 25)[0].msg)); assert.strictEqual(C.LIMITS_CHECKED, '2026-12-15'); });
t('GitHub MCP preset: 1 x 52 x 583 = 30,316 tokens (~30.3k, PR #1159 default toolsets)', () => { assert.strictEqual(C.quickTokens(1, 52, 583), 30316); assert.ok(Math.abs(30316 - 30300) / 30300 < 0.001); });
console.log(n + ' core tests passed' + (process.exitCode ? ' (WITH FAILURES)' : ''));
