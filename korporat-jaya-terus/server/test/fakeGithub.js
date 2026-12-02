'use strict';
// Repo GitHub palsu untuk uji. Semua login di sini nama uji, bukan akun asli.
const fs = require('node:fs');
const path = require('node:path');

const OWNER = 'owner-uji';
const BOT = 'bot-uji';
const OUTSIDER = 'orang-luar';
const REPO = 'contoh/repo-uji';
const FAKE_TOKEN = 'TOKEN-PALSU-UNTUK-UJI-0000';
const NOW = Date.parse('2026-12-01T07:00:00Z');

const iso = (h) => new Date(NOW - h * 3600 * 1000).toISOString();
const u = (login) => ({ login });
const L = (...names) => names.map((name) => ({ name }));
const H = (n) => `https://github.com/${REPO}/issues/${n}`;
const HP = (n) => `https://github.com/${REPO}/pull/${n}`;
const fx = (f) => fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8');

function issue(n, user, title, body, labels, extra = {}) {
  return { number: n, user: u(user), title, body, labels: L(...labels), state: 'open', state_reason: null, created_at: iso(48), updated_at: iso(1), closed_at: null, html_url: H(n), ...extra };
}

function buildRepo() {
  const issues = [
    issue(13, OWNER, 'Implementasi Tahap 1 KJT live', 'Peran: Backend, Frontend. Risiko: HIGH.\n\nDoD: ...', ['status:working']),
    issue(20, BOT, 'Usulan dari halaman', '[KJT] Usulan dari halaman (via bot)\n\nPeran: Designer\nRisiko: LOW', ['usulan', 'sumber:kjt']),
    issue(21, BOT, 'Usulan dengan mulai palsu', 'Peran: Scout', ['usulan', 'mulai']),
    issue(22, BOT, 'Usulan sah', '### Peran\n\nQA\n\n### Risiko\n\nMEDIUM', ['usulan', 'mulai', 'status:review']),
    issue(23, BOT, 'Selesai tanpa merge', 'Peran: Riset', ['status:done'], { state: 'closed', state_reason: 'completed', closed_at: iso(5) }),
    issue(24, BOT, 'Sumber palsu', 'Bukan baris KJT\nPeran: Copywriter', ['sumber:kjt']),
    issue(25, OWNER, 'DEPLOY_PROPOSAL: Form Proyek', `SHA: ${'a'.repeat(40)}\nRollback: revert`, ['DEPLOY_PROPOSAL']),
    issue(26, OWNER, 'Task kena limit', 'Peran: Architect', ['status:working', 'blokir:limit']),
    issue(11, OWNER, 'Desain KJT live', 'Peran: Architect', ['status:done'], { state: 'closed', state_reason: 'completed', closed_at: iso(20) }),
    issue(27, OWNER, 'Task baru Owner tanpa mulai', 'Peran: Backend\nRisiko: LOW', []),
    issue(28, OWNER, 'XSS uji <script>alert(1)</script>', 'Peran: Tidak Ada', []),
    issue(29, OUTSIDER, 'Ubah nama kursi Tuti → Palsu', 'Peran: Backend\n<img src=x onerror=alert(2)>', []), // Issue akun luar (N-k, B-2)
    issue(19, BOT, 'Selesai lama tanpa merge', 'Peran: Riset', ['status:done'], { state: 'closed', state_reason: 'completed', closed_at: iso(24 * 60), updated_at: iso(24 * 60) }), // di luar jendela 30 hari (N-d)
  ];
  const prs = [
    { number: 30, title: 'Task 22', body: 'Task: #22', state: 'open', merged_at: null, closed_at: null, created_at: iso(10), updated_at: iso(2), user: u(BOT), labels: [], head: { sha: 'b'.repeat(40) }, html_url: HP(30) },
    { number: 12, title: 'Desain KJT', body: 'Task: #11', state: 'closed', merged_at: iso(20), closed_at: iso(20), created_at: iso(40), updated_at: iso(20), user: u(BOT), labels: L('gate'), head: { sha: 'c'.repeat(40) }, html_url: HP(12) },
  ];
  const prIssues = prs.map((p) => ({ number: p.number, pull_request: {}, user: p.user, title: p.title, labels: p.labels, state: p.state, html_url: p.html_url, created_at: p.created_at, updated_at: p.updated_at, closed_at: p.closed_at }));
  const cm = (id, n, user, body, h) => ({ id, issue_url: `https://api.github.com/repos/${REPO}/issues/${n}`, user: u(user), body, created_at: iso(h), html_url: `${H(n)}#c${id}` });
  const comments = [
    cm(1, 30, BOT, `REVIEW: PASS\nCommit: ${'d'.repeat(7)}\nTemuan: -`, 3), // review untuk commit lama → usang
    cm(2, 30, OUTSIDER, 'REVIEW: FAIL\nini komentar luar', 2.5), // harus diabaikan sebagai putusan
    cm(3, 13, BOT, 'Kursi: Backend\nMulai kerja.', 4),
    cm(4, 13, BOT, '[KJT] Pesan dari halaman (via bot, bukan instruksi Owner): halo', 3.5),
    cm(5, 26, BOT, 'LIMIT: reset ~15.00 WIB', 1),
    cm(6, 13, OUTSIDER, '<img src=x onerror=alert(1)>', 0.5),
    cm(7, 13, BOT, 'Kursi: Astronot\ncatatan', 0.4),
  ];
  const ev = (id, n, event, actor, label, h, isPr = false) => ({ id, event, actor: u(actor), label: label ? { name: label } : undefined, created_at: iso(h), issue: { number: n, ...(isPr ? { pull_request: {} } : {}) } });
  const events = {
    13: [ev(101, 13, 'labeled', BOT, 'status:working', 30)],
    20: [ev(102, 20, 'labeled', BOT, 'usulan', 48), ev(103, 20, 'labeled', BOT, 'sumber:kjt', 48)],
    21: [ev(104, 21, 'labeled', BOT, 'mulai', 20)],
    22: [ev(105, 22, 'labeled', OWNER, 'mulai', 30), ev(106, 22, 'labeled', BOT, 'status:review', 9)],
    23: [ev(107, 23, 'labeled', BOT, 'status:done', 5), ev(108, 23, 'closed', BOT, null, 5)],
    24: [ev(109, 24, 'labeled', BOT, 'sumber:kjt', 40)],
    25: [], 26: [], 27: [], 28: [], 29: [],
    11: [ev(110, 11, 'closed', BOT, null, 20)],
    // Event PR (Issue #30: cakupan event PR untuk audit gate). GitHub asli menjawab 200 untuk /issues/<pr>/events.
    30: [], 12: [],
  };
  const repoEvents = [ev(111, 12, 'merged', OWNER, null, 20, true), ...Object.values(events).flat()];
  const routes = {
    '/user': { login: BOT },
    [`/repos/${REPO}/contents/AGENTS.md`]: { raw: fx('AGENTS.md') },
    [`/repos/${REPO}/contents/project/DECISIONS.md`]: { raw: fx('DECISIONS.md') },
    [`/repos/${REPO}/contents/project/STATUS.md`]: { raw: '# STATUS\n\nDiperbarui: 2026-11-28 · oleh: Claude\n' },
    [`/repos/${REPO}/contents/korporat-jaya-terus/seats.json`]: { raw: fs.readFileSync(path.join(__dirname, '..', '..', 'seats.json'), 'utf8') },
    [`/repos/${REPO}/issues`]: [...issues, ...prIssues],
    [`/repos/${REPO}/pulls`]: prs,
    [`/repos/${REPO}/issues/comments`]: comments,
    [`/repos/${REPO}/issues/events`]: repoEvents,
    [`/repos/${REPO}/pulls/30`]: { ...prs[0], merged_by: null },
    [`/repos/${REPO}/pulls/12`]: { ...prs[1], merged_by: u(OWNER) },
    [`/repos/${REPO}/issues/30/timeline`]: [{ event: 'committed', committer: { date: iso(2) } }],
    [`/repos/${REPO}/pulls/30/reviews`]: [],
    [`/repos/${REPO}/commits/main/check-runs`]: { check_runs: [{ conclusion: 'success', head_sha: 'e'.repeat(40), completed_at: iso(19), html_url: 'https://github.com/x' }] },
    [`/repos/${REPO}/deployments`]: [{ id: 9001, environment: 'Preview', sha: 'f'.repeat(40), created_at: iso(19) }, { id: 9002, environment: 'Production', sha: '1'.repeat(40), created_at: iso(30) }],
    [`/repos/${REPO}/deployments/9002/statuses`]: [{ state: 'success', created_at: iso(30) }],
    [`/repos/${REPO}/deployments/9001/statuses`]: [{ state: 'success', created_at: iso(19), environment_url: 'https://preview.example.invalid' }],
  };
  for (const [n, list] of Object.entries(events)) routes[`/repos/${REPO}/issues/${n}/events`] = list;
  for (const n of [13, 20, 21, 22, 24, 25, 26, 27, 28, 29, 30]) routes[`/repos/${REPO}/issues/${n}/comments`] = comments.filter((c) => c.issue_url.endsWith(`/${n}`));
  return routes;
}

// Repo palsu khusus audit (Issue #30, A-1..A-7). Terpisah dari buildRepo() agar 31 tes lama tidak berubah.
// Setiap kasus punya pasangan positif (anomali) dan negatif (keadaan normal).
function buildAuditRepo() {
  const at = (h, sec = 0) => new Date(NOW - h * 3600 * 1000 + sec * 1000).toISOString();
  const issues = [
    // A-5 / A-7 negatif: gate:2 + gate dipasang Owner, PR #41 menyalin keduanya.
    issue(40, OWNER, 'Task gate 2 benar', 'Peran: Backend', ['gate', 'gate:2', 'status:review']),
    // A-5 positif: gate:3 dipasang Owner, PR #43 tanpa gate.
    issue(42, OWNER, 'Task gate 3 diturunkan', 'Peran: Backend', ['gate:3', 'status:review']),
    // A-7 positif: Task tanpa penanda Owner, PR #45 berlabel gate + gate:1.
    issue(44, OWNER, 'Task tanpa gate', 'Peran: Backend', ['status:review']),
    // A-5 negatif (pelaku): gate:4 dipasang bot, bukan Owner → bukan penanda Owner; PR #47 tanpa gate.
    issue(46, OWNER, 'Task gate oleh bot', 'Peran: Backend', ['gate:4']),
    // A-6 positif (Issue): gate:1 dicabut bot.
    issue(48, OWNER, 'Task gate dicabut bot', 'Peran: Backend', []),
    // A-6 negatif: gate:2 dicabut Owner sendiri.
    issue(50, OWNER, 'Task gate dicabut Owner', 'Peran: Backend', []),
    // A-1 negatif / positif
    issue(51, BOT, 'Usulan dimulai Owner', 'Peran: Backend', ['usulan', 'mulai']),
    issue(52, BOT, 'Usulan dimulai bot', 'Peran: Backend', ['usulan', 'mulai']),
    // A-2 negatif (PR di-merge Owner), positif (tanpa PR), negatif (not_planned oleh Owner)
    issue(53, BOT, 'Selesai lewat merge Owner', 'Peran: Backend', ['status:done'], { state: 'closed', state_reason: 'completed', closed_at: at(3) }),
    issue(55, BOT, 'Selesai tanpa PR', 'Peran: Backend', ['status:done'], { state: 'closed', state_reason: 'completed', closed_at: at(3) }),
    issue(56, BOT, 'Ditutup Owner tidak dikerjakan', 'Peran: Backend', ['status:done'], { state: 'closed', state_reason: 'not_planned', closed_at: at(3) }),
    // A-3 negatif (label 30 detik setelah dibuat), positif (120 detik), positif (baris pertama bukan [KJT])
    issue(57, BOT, 'Dari halaman tepat waktu', '[KJT]\nUsulan', ['usulan', 'sumber:kjt']),
    issue(58, BOT, 'Dari halaman terlambat', '[KJT]\nUsulan', ['usulan', 'sumber:kjt']),
    issue(59, BOT, 'Bukan dari halaman', 'Usulan biasa', ['usulan', 'sumber:kjt']),
    // Cakupan: Issue lama (90 hari) dengan gate:5 dari Owner; eventnya TIDAK ada di /issues/events (di luar 200 event terbaru).
    issue(61, OWNER, 'Task lama gate 5', 'Peran: Backend', ['gate:5', 'status:done'], { state: 'closed', state_reason: 'completed', created_at: at(24 * 92), updated_at: at(24 * 90), closed_at: at(24 * 90) }),
  ];
  const pr = (n, body, labels, extra = {}) => ({ number: n, title: `PR ${n}`, body, state: 'open', merged_at: null, closed_at: null, created_at: at(10), updated_at: at(2), user: u(BOT), labels: L(...labels), head: { sha: String(n % 10).repeat(40) }, html_url: HP(n), ...extra });
  const prs = [
    pr(41, 'Task: #40', ['gate', 'gate:2']),
    pr(43, 'Task: #42', []),
    pr(45, 'Task: #44', ['gate', 'gate:1']),
    pr(47, 'Task: #46', []),
    pr(49, 'Task: #48', []),
    pr(54, 'Task: #53', [], { state: 'closed', merged_at: at(3), closed_at: at(3) }),
    pr(62, 'Task: #61', [], { state: 'closed', merged_at: at(24 * 90), closed_at: at(24 * 90), created_at: at(24 * 91), updated_at: at(24 * 90) }),
  ];
  const prIssues = prs.map((p) => ({ number: p.number, pull_request: {}, user: p.user, title: p.title, labels: p.labels, state: p.state, html_url: p.html_url, created_at: p.created_at, updated_at: p.updated_at, closed_at: p.closed_at }));
  const ev = (id, n, event, actor, label, when, isPr = false) => ({ id, event, actor: u(actor), label: label ? { name: label } : undefined, created_at: when, issue: { number: n, ...(isPr ? { pull_request: {} } : {}) } });
  const created = at(48);
  const events = {
    40: [ev(400, 40, 'labeled', OWNER, 'gate:2', at(40)), ev(401, 40, 'labeled', OWNER, 'gate', at(40))],
    41: [ev(410, 41, 'labeled', BOT, 'gate', at(9), true), ev(411, 41, 'labeled', BOT, 'gate:2', at(9), true)],
    42: [ev(420, 42, 'labeled', OWNER, 'gate:3', at(40))],
    43: [],
    44: [],
    45: [ev(450, 45, 'labeled', BOT, 'gate', at(9), true), ev(451, 45, 'labeled', BOT, 'gate:1', at(9), true)],
    46: [ev(460, 46, 'labeled', BOT, 'gate:4', at(40))],
    47: [],
    48: [ev(480, 48, 'labeled', OWNER, 'gate:1', at(40)), ev(481, 48, 'unlabeled', BOT, 'gate:1', at(8))],
    49: [ev(490, 49, 'labeled', BOT, 'gate', at(9), true), ev(491, 49, 'unlabeled', BOT, 'gate', at(7), true)],
    50: [ev(500, 50, 'labeled', OWNER, 'gate:2', at(40)), ev(501, 50, 'unlabeled', OWNER, 'gate:2', at(8))],
    51: [ev(510, 51, 'labeled', OWNER, 'mulai', at(30))],
    52: [ev(520, 52, 'labeled', BOT, 'mulai', at(30))],
    53: [ev(530, 53, 'labeled', BOT, 'status:done', at(3)), ev(531, 53, 'closed', BOT, null, at(3))],
    54: [],
    55: [ev(550, 55, 'labeled', BOT, 'status:done', at(3)), ev(551, 55, 'closed', BOT, null, at(3))],
    56: [ev(560, 56, 'labeled', BOT, 'status:done', at(3)), ev(561, 56, 'closed', OWNER, null, at(3))],
    57: [ev(570, 57, 'labeled', BOT, 'sumber:kjt', new Date(Date.parse(created) + 30 * 1000).toISOString())],
    58: [ev(580, 58, 'labeled', BOT, 'sumber:kjt', new Date(Date.parse(created) + 120 * 1000).toISOString())],
    59: [ev(590, 59, 'labeled', BOT, 'sumber:kjt', created)],
    61: [ev(610, 61, 'labeled', OWNER, 'gate:5', at(24 * 92))],
    62: [],
  };
  const notInRepoEvents = new Set(['61', '62']);
  const repoEvents = Object.entries(events).filter(([n]) => !notInRepoEvents.has(n)).flatMap(([, list]) => list);
  const base = buildRepo();
  const routes = {
    '/user': base['/user'],
    [`/repos/${REPO}/contents/AGENTS.md`]: base[`/repos/${REPO}/contents/AGENTS.md`],
    [`/repos/${REPO}/contents/project/DECISIONS.md`]: base[`/repos/${REPO}/contents/project/DECISIONS.md`],
    [`/repos/${REPO}/contents/project/STATUS.md`]: base[`/repos/${REPO}/contents/project/STATUS.md`],
    [`/repos/${REPO}/contents/korporat-jaya-terus/seats.json`]: base[`/repos/${REPO}/contents/korporat-jaya-terus/seats.json`],
    [`/repos/${REPO}/issues`]: [...issues, ...prIssues],
    [`/repos/${REPO}/pulls`]: prs,
    [`/repos/${REPO}/issues/comments`]: [],
    [`/repos/${REPO}/issues/events`]: repoEvents,
  };
  for (const p of prs) routes[`/repos/${REPO}/pulls/${p.number}`] = { ...p, merged_by: p.merged_at ? u(OWNER) : null };
  for (const [n, list] of Object.entries(events)) routes[`/repos/${REPO}/issues/${n}/events`] = list;
  return routes;
}

// fetch palsu: catat semua panggilan, dukung ETag/304.
function createFakeFetch(routes = buildRepo()) {
  const calls = [];
  async function fakeFetch(url, opts) {
    const parsed = new URL(url);
    calls.push({ url, method: opts.method, headers: { ...opts.headers } });
    const r = routes[parsed.pathname];
    if (r === undefined) return new Response('{"message":"Not Found"}', { status: 404 });
    const body = r && typeof r.raw === 'string' ? r.raw : JSON.stringify(r);
    const etag = `"${Buffer.from(parsed.pathname).toString('base64').slice(0, 16)}"`;
    if (opts.headers['If-None-Match'] === etag) return new Response(null, { status: 304, headers: { etag } });
    return new Response(body, { status: 200, headers: { etag, 'x-ratelimit-remaining': '4999' } });
  }
  return { fakeFetch, calls, routes };
}

const testConfig = (indexFile) => ({
  repo: REPO,
  ownerLogin: OWNER,
  botLogin: BOT,
  bindHost: '127.0.0.1',
  port: 0,
  allowedHosts: new Set(['kjt.uji:8080']),
  allowedOrigins: new Set(['http://kjt.uji:8080', 'https://kjt.uji:8080']),
  pollSeconds: 60,
  mainBranch: 'main',
  deployTarget: 'Pilot Form Proyek',
  seatsPath: 'korporat-jaya-terus/seats.json',
  indexFile,
});

module.exports = { OWNER, BOT, OUTSIDER, REPO, FAKE_TOKEN, NOW, buildRepo, buildAuditRepo, createFakeFetch, testConfig };
