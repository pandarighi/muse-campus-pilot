'use strict';
// Uji integrasi: server sungguhan di 127.0.0.1 port acak, GitHub diganti fetch palsu.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createGitHubClient } = require('../src/github');
const { createPoller } = require('../src/fetcher');
const { createHandler } = require('../src/http');
const { checkTokenIdentity } = require('../src/main');
const { loadConfig, isAllowedBindHost, FINE_GRAINED_PREFIX } = require('../src/config');
const { createFakeFetch, testConfig, FAKE_TOKEN, OWNER, BOT } = require('./fakeGithub');

const HOST = 'kjt.uji:8080';
const ORIGIN = 'http://kjt.uji:8080';

async function startServer() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kjt-'));
  const indexFile = path.join(dir, 'index.html');
  fs.writeFileSync(indexFile, '<!DOCTYPE html><html><body><script>window.x=1</script></body></html>');
  const cfg = testConfig(indexFile);
  const fake = createFakeFetch();
  const gh = createGitHubClient({ token: FAKE_TOKEN, fetchImpl: fake.fakeFetch });
  const logs = [];
  const log = (m) => logs.push(m);
  const poller = createPoller({ gh, cfg, log });
  await poller.cycle();
  const server = http.createServer(createHandler({ config: cfg, poller, log }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  return { server, port, logs, fake, poller, gh, cfg };
}

function req(port, { method = 'GET', path: p = '/', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: p, headers: { Host: HOST, ...headers } }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    r.on('error', reject);
    r.end();
  });
}

const ENDPOINTS = ['/api/health', '/api/snapshot', '/api/seats', '/api/tasks', '/api/tasks?state=closed', '/api/tasks/13', '/api/timeline', '/api/timeline?since=2026-11-30T00:00:00Z', '/api/approvals', '/api/rules', '/api/status', '/api/deploy'];

test('server: 10 endpoint baca menjawab 200 + JSON, tanpa CORS, tanpa token', async (t) => {
  const s = await startServer();
  t.after(() => s.server.close());
  const all = [];
  for (const p of ENDPOINTS) {
    const r = await req(s.port, { path: p, headers: { Origin: ORIGIN, 'Sec-Fetch-Site': 'same-origin' } });
    assert.equal(r.status, 200, p);
    assert.match(r.headers['content-type'], /application\/json/);
    for (const h of Object.keys(r.headers)) assert.ok(!h.startsWith('access-control-'), `${p} mengirim ${h}`);
    assert.ok(!r.body.includes(FAKE_TOKEN), `${p} memuat token`);
    JSON.parse(r.body);
    all.push(r.body);
  }
  const snap = JSON.parse(all[1]);
  for (const k of ['generatedAt', 'seats', 'teamSummary', 'tasks', 'approvals', 'timeline', 'rules', 'decisions', 'status', 'gate', 'gateCheck', 'anomalies']) assert.ok(k in snap, k);
  assert.ok(!('_internal' in snap));
  // Task #36: slug repo dikirim agar halaman bisa membangun tautan pra-isi Issue (mode e); nilainya dari config, bukan token.
  assert.equal(snap.repo, s.cfg.repo);
  assert.equal(JSON.parse(all[2]).length, 8);
  assert.ok(JSON.parse(all[4]).every((x) => x.state === 'closed'));
  // teks GitHub dikirim mentah (di-escape oleh halaman, bukan server)
  assert.ok(all[1].includes('<script>alert(1)</script>'));
  for (const l of s.logs) assert.ok(!l.includes(FAKE_TOKEN), 'log memuat token');
});

test('server: Host/Origin di luar allowlist → 403; lintas situs → 403; POST → 405; path lain → 404', async (t) => {
  const s = await startServer();
  t.after(() => s.server.close());
  assert.equal((await req(s.port, { path: '/api/health', headers: { Host: 'evil.example:8080' } })).status, 403);
  assert.equal((await req(s.port, { path: '/api/health', headers: { Host: '127.0.0.1' } })).status, 403);
  assert.equal((await req(s.port, { path: '/api/snapshot', headers: { Origin: 'http://evil.example' } })).status, 403);
  assert.equal((await req(s.port, { path: '/api/snapshot', headers: { Origin: 'null' } })).status, 403);
  assert.equal((await req(s.port, { path: '/api/snapshot', headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
  assert.equal((await req(s.port, { path: '/api/snapshot', headers: { 'Sec-Fetch-Site': 'same-site' } })).status, 403);
  for (const m of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    for (const p of ['/api/tasks', '/api/tasks/13/comments', '/api/proposals/seat', '/api/merge']) {
      assert.equal((await req(s.port, { method: m, path: p, headers: { Origin: ORIGIN, 'X-KJT-Request': '1' } })).status, 405, `${m} ${p}`);
    }
  }
  for (const p of ['/api/merge', '/api/tasks/13/comments', '/api/tasks/abc', '/seats.json', '/server/src/config.js', '/../AGENTS.md', '/api/']) {
    assert.equal((await req(s.port, { path: p })).status, 404, p);
  }
  assert.equal((await req(s.port, { path: '/api/tasks?state=semua' })).status, 400);
  assert.equal((await req(s.port, { path: '/api/timeline?since=kemarin' })).status, 400);
  assert.equal((await req(s.port, { path: '/api/tasks/9999' })).status, 404);
});

test('server: index.html disajikan dengan CSP berbasis hash dan tanpa CORS', async (t) => {
  const s = await startServer();
  t.after(() => s.server.close());
  const r = await req(s.port, { path: '/' });
  assert.equal(r.status, 200);
  assert.match(r.headers['content-security-policy'], /script-src 'sha256-/);
  assert.match(r.headers['content-security-policy'], /connect-src 'self'/);
  assert.equal(r.headers['x-frame-options'], 'DENY');
  assert.ok(!Object.keys(r.headers).some((h) => h.startsWith('access-control-')));
});

test('klien GitHub: hanya GET, token hanya ke api.github.com, ETag dipakai (304) di siklus kedua', async (t) => {
  const s = await startServer();
  t.after(() => s.server.close());
  const n1 = s.fake.calls.length;
  await s.poller.cycle();
  const second = s.fake.calls.slice(n1);
  assert.ok(second.length > 0);
  assert.ok(second.every((c) => c.headers['If-None-Match']), 'siklus kedua harus kondisional');
  assert.equal(s.gh.stats.notModified, second.length);
  for (const c of s.fake.calls) {
    assert.equal(c.method, 'GET');
    assert.ok(c.url.startsWith('https://api.github.com/'));
  }
  await assert.rejects(() => s.gh.get('https://evil.example/x'), /ditolak/);
});

test('GitHub gagal → snapshot lama dipertahankan, githubOk=false', async (t) => {
  const s = await startServer();
  t.after(() => s.server.close());
  // siklus gagal: fetch yang selalu menjawab 500
  const gh2 = createGitHubClient({ token: FAKE_TOKEN, fetchImpl: async () => new Response('x', { status: 500 }) });
  const poller2 = createPoller({ gh: gh2, cfg: s.cfg, log: () => {} });
  poller2.state.snapshot = s.poller.state.snapshot;
  await poller2.cycle();
  assert.equal(poller2.state.githubOk, false);
  assert.equal(poller2.state.lastError, 'GitHub 500');
  assert.ok(poller2.state.snapshot);
});

test('cek identitas token: bot diterima, akun Owner ditolak', async () => {
  const cfg = testConfig('/x');
  const okGh = createGitHubClient({ token: FAKE_TOKEN, fetchImpl: async () => new Response(JSON.stringify({ login: BOT }), { status: 200 }) });
  assert.equal(await checkTokenIdentity(okGh, cfg), BOT);
  const ownerGh = createGitHubClient({ token: FAKE_TOKEN, fetchImpl: async () => new Response(JSON.stringify({ login: OWNER }), { status: 200 }) });
  await assert.rejects(() => checkTokenIdentity(ownerGh, cfg), /akun Owner/);
  const otherGh = createGitHubClient({ token: FAKE_TOKEN, fetchImpl: async () => new Response(JSON.stringify({ login: 'lain' }), { status: 200 }) });
  await assert.rejects(() => checkTokenIdentity(otherGh, cfg), /bukan milik/);
});

test('config: bind hanya Tailscale/loopback; token classic ditolak; pesan galat tanpa token', () => {
  for (const h of ['0.0.0.0', '::', '192.168.1.10', '10.0.0.1', 'localhost', '100.128.0.1']) assert.equal(isAllowedBindHost(h), false, h);
  for (const h of ['127.0.0.1', '::1', '100.64.0.1', '100.127.255.254', 'fd7a:115c:a1e0::1']) assert.equal(isAllowedBindHost(h), true, h);
  const base = { KJT_REPO: 'contoh/repo-uji', KJT_OWNER_LOGIN: OWNER, KJT_BOT_LOGIN: BOT, KJT_BIND_HOST: '100.64.0.1', KJT_PORT: '8080' };
  const fine = FINE_GRAINED_PREFIX + 'X'.repeat(30);
  const { config, token } = loadConfig({ ...base, KJT_GITHUB_TOKEN: fine, KJT_ALLOWED_HOSTS: 'kjt-server.contoh.ts.net' });
  assert.equal(token, fine);
  assert.ok(!JSON.stringify([...config.allowedHosts, ...config.allowedOrigins, config]).includes(fine));
  assert.ok(config.allowedHosts.has('100.64.0.1:8080'));
  assert.ok(config.allowedOrigins.has('https://kjt-server.contoh.ts.net'));
  const classic = ['gh', 'p_'].join('') + 'Y'.repeat(36);
  assert.throws(() => loadConfig({ ...base, KJT_GITHUB_TOKEN: classic }), (e) => /classic/.test(e.message) && !e.message.includes(classic));
  assert.throws(() => loadConfig({ ...base, KJT_GITHUB_TOKEN: fine, KJT_BIND_HOST: '0.0.0.0' }), /0\.0\.0\.0/);
  assert.throws(() => loadConfig({ ...base, KJT_GITHUB_TOKEN: fine, KJT_BOT_LOGIN: OWNER }), /tidak boleh sama/);
  assert.throws(() => loadConfig({ ...base }), /KJT_GITHUB_TOKEN/);
  assert.throws(() => loadConfig({ ...base, KJT_GITHUB_TOKEN: fine, KJT_ALLOWED_HOSTS: '0.0.0.0:8080' }), /ditolak/);
  // N-c: hanya *.ts.net atau alamat Tailscale/loopback
  for (const bad of ['evil.example', 'localhost:8080', '192.168.1.5:8080', 'kjt.ts.net.evil.example']) {
    assert.throws(() => loadConfig({ ...base, KJT_GITHUB_TOKEN: fine, KJT_ALLOWED_HOSTS: bad }), /ditolak/, bad);
  }
  assert.ok(loadConfig({ ...base, KJT_GITHUB_TOKEN: fine, KJT_ALLOWED_HOSTS: '127.0.0.1:8080,100.64.0.9:8080' }).config.allowedHosts.has('127.0.0.1:8080'));
});

test('index.html repo: tiga skrip inline, hash CSP cocok, tanpa handler inline (on...=) dan tanpa sumber eksternal', () => {
  const { buildIndex } = require('../src/http');
  const crypto = require('node:crypto');
  const file = path.join(__dirname, '..', '..', 'index.html');
  const idx = buildIndex(file);
  const html = fs.readFileSync(file, 'utf8');
  const inlineScript = /(<script(?![^>]*\bsrc=)[^>]*>)([\s\S]*?)(<\/script>)/gi;
  const scripts = [...html.matchAll(inlineScript)].map((m) => m[2]);
  // 2 blok vendor Sakuga VFX (tooltip.js + button.js, Task #19) + 1 skrip aplikasi
  assert.equal(scripts.length, 3);
  for (const [i, s] of scripts.entries()) {
    const h = crypto.createHash('sha256').update(s, 'utf8').digest('base64');
    assert.ok(idx.csp.includes(`'sha256-${h}'`), `hash CSP blok script #${i + 1} tidak ada`);
  }
  // blok vendor harus byte-identik dengan upstream (finktheartist/sakuga-vfx 58e1fae697fde98957d4bdad21e9ae8184bed7bf); tidak bergantung urutan.
  // Isi blok = "\n" pemformatan setelah <script> + byte file upstream, jadi tepat satu "\n" pembuka dibuang sebelum di-hash.
  const hexes = scripts.map((s) => crypto.createHash('sha256').update(s.replace(/^\n/, ''), 'utf8').digest('hex'));
  const VENDOR = {
    'tooltip.js': '77e1819e6d938e95d9d2b544cd7e4485afa34a29a186cef07c48f2cbf619dd99',
    'button.js': 'a44b5b453915ab99dc8f325f51cc11c1d1847fef1f207b6c11f14dbbab3d0fc8',
  };
  for (const [name, hex] of Object.entries(VENDOR)) assert.ok(hexes.includes(hex), `blok vendor ${name} tidak byte-identik dengan upstream`);
  // buang isi SEMUA blok script (tag dipertahankan) sebelum mencari handler inline
  const htmlNoScripts = html.replace(inlineScript, '$1$3');
  assert.ok(!/\son[a-z]+\s*=\s*["']/i.test(htmlNoScripts), 'ada handler inline di HTML');
  assert.ok(!/<(script|link|img)[^>]+(src|href)=["']https?:/i.test(html), 'ada sumber eksternal');
  assert.ok(!/api\.github\.com/.test(html), 'halaman tidak boleh memanggil GitHub langsung (S-02)');
});

// Task #33: checkout Windows (CRLF) tidak boleh mengubah hash CSP; browser menormalisasi akhir baris ke LF sebelum meng-hash skrip inline.
function scriptSrcHashes(csp) {
  const dir = csp.split('; ').find((d) => d.startsWith('script-src '));
  return dir.slice('script-src '.length).split(' ');
}

test('Task #33: buildIndex index.html versi CRLF menghasilkan hash CSP ketiga blok skrip SAMA dengan versi LF', () => {
  const { buildIndex } = require('../src/http');
  const crypto = require('node:crypto');
  const repoFile = path.join(__dirname, '..', '..', 'index.html');
  const lf = fs.readFileSync(repoFile, 'utf8').replace(/\r\n/g, '\n');
  const crlf = lf.replace(/\n/g, '\r\n');
  assert.notEqual(crlf, lf);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kjt-crlf-'));
  const lfFile = path.join(dir, 'index-lf.html');
  const crlfFile = path.join(dir, 'index-crlf.html');
  fs.writeFileSync(lfFile, lf);
  fs.writeFileSync(crlfFile, crlf);
  try {
    const a = buildIndex(lfFile);
    const b = buildIndex(crlfFile);
    const ha = scriptSrcHashes(a.csp);
    const hb = scriptSrcHashes(b.csp);
    assert.equal(ha.length, 3);
    assert.deepEqual(hb, ha, 'hash script-src versi CRLF berbeda dengan versi LF');
    assert.equal(b.csp, a.csp, 'CSP utuh versi CRLF harus identik dengan versi LF');
    // hash = hash yang dihitung browser: isi blok skrip dengan akhir baris LF
    const inlineScript = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
    const expected = [...lf.matchAll(inlineScript)].map((m) => `'sha256-${crypto.createHash('sha256').update(m[1], 'utf8').digest('base64')}'`);
    assert.deepEqual(hb, expected);
    // CSP tidak melemah
    assert.ok(hb.every((h) => /^'sha256-[A-Za-z0-9+/]+=*'$/.test(h)), 'script-src hanya boleh berisi hash');
    assert.ok(!/script-src[^;]*unsafe-inline/.test(b.csp), "script-src tidak boleh memuat 'unsafe-inline'");
    // isi yang disajikan tidak diubah: byte persis seperti di disk
    assert.ok(b.html.equals(fs.readFileSync(crlfFile)), 'buildIndex tidak boleh mengubah byte HTML yang disajikan');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Task #33: normalisasi hanya akhir baris — isi skrip lain tetap memengaruhi hash', () => {
  const { buildIndex } = require('../src/http');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kjt-eol-'));
  const hashOf = (body) => {
    const f = path.join(dir, 'i.html');
    fs.writeFileSync(f, `<!DOCTYPE html><script>${body}</script>`);
    return scriptSrcHashes(buildIndex(f).csp)[0];
  };
  try {
    const base = hashOf('a=1;\nb=2;\n');
    assert.equal(hashOf('a=1;\r\nb=2;\r\n'), base, 'CRLF harus sama dengan LF');
    assert.equal(hashOf('a=1;\rb=2;\r'), base, 'CR tunggal juga dinormalisasi browser (HTML input stream)');
    assert.notEqual(hashOf('a=1; \nb=2;\n'), base, 'spasi tambahan tidak boleh dinormalisasi');
    assert.notEqual(hashOf('a=1;\tb=2;\n'), base, 'tab tidak boleh dinormalisasi');
    assert.notEqual(hashOf('a=1;\n\nb=2;\n'), base, 'baris kosong tambahan tidak boleh dihapus');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// Task #36 (mode e, D-16): tidak ada endpoint tulis baru. Daftar route API dikunci; semua selain GET/HEAD → 405.
test('Task #36: daftar route API tetap baca-saja (tanpa endpoint tulis baru)', () => {
  const { API_ROUTES } = require('../src/http');
  assert.deepEqual([...API_ROUTES].sort(), ['/api/approvals', '/api/deploy', '/api/health', '/api/rules', '/api/seats', '/api/snapshot', '/api/status', '/api/tasks', '/api/timeline']);
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'http.js'), 'utf8');
  assert.ok(src.includes("if (req.method !== 'GET' && req.method !== 'HEAD')"));
  assert.ok(src.includes("form-action 'none'"));
  assert.ok(src.includes("connect-src 'self'"));
});
