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

module.exports = { OWNER, BOT, OUTSIDER, REPO, FAKE_TOKEN, NOW, buildRepo, createFakeFetch, testConfig };
