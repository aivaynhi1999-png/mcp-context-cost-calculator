/* Browser UI. All user/URL text is written with textContent (never innerHTML). */
(function () {
  'use strict';
  var C = window.MCC, $ = function (id) { return document.getElementById(id); };
  var body = document.body, defaults = {};
  try { defaults = JSON.parse(body.getAttribute('data-defaults') || '{}'); } catch (e) { defaults = {}; }
  var state = C.sanitize(Object.assign({}, C.DEFAULT_STATE, defaults, C.parseQuery(location.search)));
  var analysis = null, lastCost = null;
  var SAMPLE = { tools: [
    { name: 'read_file', description: 'Read the complete contents of a file from the file system. Handles text encodings and returns an error if the file does not exist.', inputSchema: { type: 'object', properties: { path: { type: 'string', description: 'Absolute or workspace-relative path' } }, required: ['path'] } },
    { name: 'write_file', description: 'Create a new file or overwrite an existing file with new content.', inputSchema: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } },
    { name: 'search_files', description: 'Recursively search for files and directories matching a glob pattern, with optional exclude patterns.', inputSchema: { type: 'object', properties: { path: { type: 'string' }, pattern: { type: 'string' }, excludePatterns: { type: 'array', items: { type: 'string' } } }, required: ['path', 'pattern'] } },
    { name: 'list_directory', description: 'List files and directories in a path, marking each entry as [FILE] or [DIR].', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } }
  ] };
  var NUM = ['inp', 'cached', 'hit', 'turns', 'sessions', 'days', 'ctx', 'servers', 'tools', 'tpt', 'cpt'];

  function buildModelSelect() {
    var sel = $('model'); if (!sel) return; sel.textContent = '';
    C.MODELS.forEach(function (m) { var o = document.createElement('option'); o.value = m.id; o.textContent = m.vendor + ' - ' + m.label + ' ($' + m.input + ' / $' + m.cached + ' cached)'; sel.appendChild(o); });
    var c = document.createElement('option'); c.value = 'custom'; c.textContent = 'Custom price'; sel.appendChild(c);
  }
  function fill() {
    NUM.forEach(function (k) { var el = $(k); if (el) el.value = String(state[k]); });
    if ($('model')) $('model').value = state.model;
    var q = $('mode-quick'), p = $('mode-paste'); if (q) q.checked = state.mode === 'quick'; if (p) p.checked = state.mode === 'paste';
    showMode();
  }
  function showMode() { var a = $('quick-box'), b = $('paste-box'); if (a) a.hidden = state.mode !== 'quick'; if (b) b.hidden = state.mode !== 'paste'; }
  function read() {
    var s = Object.assign({}, state); NUM.forEach(function (k) { var el = $(k); if (el) s[k] = el.value; });
    if ($('model')) s.model = $('model').value; s.mode = ($('mode-paste') && $('mode-paste').checked) ? 'paste' : 'quick';
    state = C.sanitize(s);
  }
  function out(id, raw, txt) { var el = $(id); if (!el) return; el.setAttribute('data-raw', String(raw)); el.textContent = txt; }
  function renderTable() {
    var tb = $('tool-rows'); if (!tb) return; tb.textContent = '';
    if (!analysis) return;
    analysis.rows.slice().sort(function (a, b) { return b.tokens - a.tokens; }).forEach(function (r) {
      var tr = document.createElement('tr');
      [r.name, C.fmtInt(r.tokens), C.fmtInt(r.descTokens), C.fmtInt(r.schemaTokens), String(r.props), r.issues.join('; ') || 'OK'].forEach(function (v, i) {
        var td = document.createElement('td'); td.textContent = v; if (i === 5 && r.issues.length) td.className = 'warn'; tr.appendChild(td); });
      tb.appendChild(tr);
    });
  }
  function compute() {
    var defTokens = (state.mode === 'paste' && analysis) ? analysis.totalTokens : C.quickTokens(state.servers, state.tools, state.tpt);
    var c = C.costModel({ defTokens: defTokens, inp: state.inp, cached: state.cached, hit: state.hit, turns: state.turns, sessions: state.sessions, days: state.days, ctx: state.ctx });
    lastCost = c;
    out('o-tokens', c.defTokens, C.fmtInt(c.defTokens));
    out('o-ctx', c.ctxPct, c.ctxPct.toFixed(2) + '%');
    out('o-turn', c.perTurn, C.fmtUsd(c.perTurn));
    out('o-session', c.perSession, C.fmtUsd(c.perSession));
    out('o-month', c.perMonth, C.fmtUsd(c.perMonth));
    out('o-mtok', c.monthlyTokens, C.fmtInt(c.monthlyTokens));
    out('o-cache', c.cacheSavingMonth, C.fmtUsd(c.cacheSavingMonth));
    var lim = $('limit-rows');
    if (lim) {
      var total = (state.mode === 'paste' && analysis) ? analysis.toolCount : Math.round(state.servers * state.tools);
      var per = (state.mode === 'paste' && analysis) ? analysis.toolCount : Math.round(state.tools);
      var L = C.toolLimits(total, per), worst = 'ok'; lim.textContent = '';
      L.forEach(function (x) { var tr = document.createElement('tr'); tr.setAttribute('data-id', x.id); tr.setAttribute('data-status', x.status);
        if (x.status === 'over') worst = 'over'; else if (x.status === 'warn' && worst === 'ok') worst = 'warn';
        [x.client, x.limit ? C.fmtInt(x.count) + ' / ' + x.limit + ' (' + x.scope + ')' : C.fmtInt(x.count) + ' (' + x.scope + ')', x.status === 'over' ? 'OVER' : x.status === 'warn' ? 'WARNING' : 'OK', x.msg].forEach(function (v, i) {
          var td = document.createElement('td'); td.textContent = v; if (i === 2 && x.status !== 'ok') td.className = 'warn'; tr.appendChild(td); });
        lim.appendChild(tr); });
      out('o-limit', worst, worst === 'over' ? 'Over a client limit' : worst === 'warn' ? 'Warning in Cursor' : 'Within all limits');
    }
    var bar = $('ctx-bar'); if (bar) bar.style.width = Math.min(100, c.ctxPct).toFixed(2) + '%';
    if (analysis && state.mode === 'paste') {
      var t = C.trimSavings(analysis.rows, 3, { inp: state.inp, cached: state.cached, hit: state.hit, turns: state.turns, sessions: state.sessions, days: state.days, ctx: state.ctx });
      out('o-trim', t.monthlySaving, C.fmtUsd(t.monthlySaving)); out('o-tools', analysis.toolCount, String(analysis.toolCount)); out('o-issues', analysis.issueCount, String(analysis.issueCount));
      var tn = $('o-trim-names'); if (tn) tn.textContent = t.removedTools.join(', ');
    } else { out('o-trim', 0, '-'); out('o-tools', state.servers * state.tools, C.fmtInt(state.servers * state.tools)); out('o-issues', 0, '-'); if ($('o-trim-names')) $('o-trim-names').textContent = ''; }
    var lb = $('o-label'); if (lb) lb.textContent = state.label ? 'Scenario: ' + state.label : '';
    renderTable();
    try { history.replaceState(null, '', location.pathname + C.toQuery(state) + location.hash); } catch (e) {}
  }
  function analyzeText(txt) {
    var r = C.parseTools(txt), err = $('paste-error');
    if (r.error) { analysis = null; if (err) err.textContent = r.error; }
    else { analysis = C.analyzeTools(r.tools, state.cpt); if (err) err.textContent = ''; }
  }
  function b64urlDecode(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder('utf-8').decode(u); }
  function b64urlEncode(str) { var u = new TextEncoder().encode(str), bin = ''; for (var i = 0; i < u.length; i++) bin += String.fromCharCode(u[i]); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function download(name, mime, text) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

  buildModelSelect();
  // Optional shared tool list in the URL hash (#tools=<base64url JSON>) - stays in the browser, never sent to a server.
  var h = location.hash.match(/^#tools=([A-Za-z0-9_-]{1,300000})$/);
  if (h) { try { var txt = b64urlDecode(h[1]); if ($('tools-json')) $('tools-json').value = txt; state.mode = 'paste'; analyzeText(txt); } catch (e) { if ($('paste-error')) $('paste-error').textContent = 'Could not read the shared tool list.'; } }
  fill(); compute();

  var form = $('calc'); if (form) { form.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'model' && state.model !== e.target.value) { var m = C.findModel(e.target.value); if (m) { $('inp').value = m.input; $('cached').value = m.cached; } }
    var oldCpt = state.cpt; read(); showMode(); if (state.cpt !== oldCpt && analysis && $('tools-json')) analyzeText($('tools-json').value); compute(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); }); }
  if ($('model')) $('model').addEventListener('change', function () { var m = C.findModel(this.value); if (m) { $('inp').value = m.input; $('cached').value = m.cached; } read(); compute(); });
  if ($('analyze')) $('analyze').addEventListener('click', function () { read(); analyzeText($('tools-json').value); state.mode = 'paste'; fill(); compute(); });
  if ($('sample')) $('sample').addEventListener('click', function () { $('tools-json').value = JSON.stringify(SAMPLE, null, 2); read(); analyzeText($('tools-json').value); state.mode = 'paste'; fill(); compute(); });
  if ($('dl-csv')) $('dl-csv').addEventListener('click', function () { download('mcp-tool-tokens.csv', 'text/csv', analysis ? C.toCSV(analysis.rows) : C.toCSV([])); });
  if ($('dl-json')) $('dl-json').addEventListener('click', function () { download('mcp-context-cost.json', 'application/json', JSON.stringify({ inputs: state, result: lastCost, tools: analysis ? analysis.rows : [], pricesVerified: C.VERIFIED }, null, 2)); });
  if ($('copy-link')) $('copy-link').addEventListener('click', function () {
    var url = location.origin + location.pathname + C.toQuery(state);
    if (state.mode === 'paste' && $('tools-json') && $('tools-json').value.length < 150000) { try { JSON.parse($('tools-json').value); url += '#tools=' + b64urlEncode($('tools-json').value); } catch (e) {} }
    var done = $('copy-done'); (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { if (done) done.textContent = 'Link copied.'; }, function () { if (done) done.textContent = url; });
  });
  body.setAttribute('data-ready', '1');
})();
