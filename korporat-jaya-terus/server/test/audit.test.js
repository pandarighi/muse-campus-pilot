'use strict';
// Uji audit anomali (KJT-LIVE-DESIGN §6.1 A-1..A-3 + D-14 A-5..A-7, Issue #30).
// Tiap aturan diuji positif (anomali terdeteksi) dan negatif (keadaan normal tidak memicu).
// Data lewat GitHub palsu (fetchRaw → buildSnapshot), tanpa jaringan dan tanpa token asli.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createGitHubClient } = require('../src/github');
const { fetchRaw } = require('../src/fetcher');
const { buildSnapshot } = require('../src/model');
const { createFakeFetch, buildAuditRepo, buildRepo, testConfig, FAKE_TOKEN, NOW, OWNER, BOT, REPO } = require('./fakeGithub');

async function audit(mutate) {
  const routes = buildAuditRepo();
  if (mutate) mutate(routes);
  const fake = createFakeFetch(routes);
  const gh = createGitHubClient({ token: FAKE_TOKEN, fetchImpl: fake.fakeFetch });
  const cfg = testConfig('/tidak/dipakai');
  const s = buildSnapshot(await fetchRaw(gh, cfg, NOW), cfg, NOW);
  return { s, calls: fake.calls };
}
const nums = (s, rule) => s.anomalies.filter((a) => a.rule === rule).map((a) => a.number).sort((a, b) => a - b);
const find = (s, rule, n) => s.anomalies.find((a) => a.rule === rule && a.number === n);
const evRoute = (n) => `/repos/${REPO}/issues/${n}/events`;
// Ubah event di rute per item dan di /issues/events sekaligus (keduanya sumber event model).
function editEvent(routes, id, fn) {
  for (const key of Object.keys(routes)) {
    if (!/\/events$/.test(key) || !Array.isArray(routes[key])) continue;
    routes[key] = routes[key].map((e) => (e.id === id ? fn({ ...e }) : e)).filter(Boolean);
  }
}

test('audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat', async () => {
  const { s } = await audit();
  assert.deepEqual(nums(s, 'A-1'), [52]);
  assert.deepEqual(nums(s, 'A-2'), [55]);
  assert.deepEqual(nums(s, 'A-3'), [58, 59]);
  assert.deepEqual(nums(s, 'A-5'), [42, 61]);
  assert.deepEqual(nums(s, 'A-6'), [48, 49]);
  assert.deepEqual(nums(s, 'A-7'), [45]);
});

test('audit: severity alarm untuk A-1/A-2/A-3/A-5/A-6, info untuk A-7; bentuk {rule, number, text}', async () => {
  const { s } = await audit();
  assert.ok(s.anomalies.length > 0);
  for (const a of s.anomalies) {
    assert.equal(typeof a.text, 'string');
    assert.equal(typeof a.number, 'number');
    assert.equal(a.severity, a.rule === 'A-7' ? 'info' : 'alarm', a.rule);
  }
  // fixture Tahap 1 juga: A-1/A-2/A-3 alarm, A-7 (PR #12 gate, Task #11 tanpa penanda Owner) info
  const { fakeFetch } = createFakeFetch(buildRepo());
  const gh = createGitHubClient({ token: FAKE_TOKEN, fetchImpl: fakeFetch });
  const cfg = testConfig('/x');
  const s1 = buildSnapshot(await fetchRaw(gh, cfg, NOW), cfg, NOW);
  assert.deepEqual(s1.anomalies.map((a) => `${a.rule}:${a.number}:${a.severity}`).sort(), ['A-1:21:alarm', 'A-2:23:alarm', 'A-3:24:alarm', 'A-7:12:info']);
});

test('audit: anomali dilekatkan ke Task (urut) dan tidak dobel per rule:number', async () => {
  const { s } = await audit((r) => {
    // dua kali unlabeled gate:1 oleh bot di #48 → tetap satu anomali A-6 #48
    r[evRoute(48)] = [...r[evRoute(48)], { id: 482, event: 'unlabeled', actor: { login: BOT }, label: { name: 'gate:1' }, created_at: new Date(NOW - 3600e3).toISOString(), issue: { number: 48 } }];
  });
  assert.equal(s.anomalies.filter((a) => a.rule === 'A-6' && a.number === 48).length, 1);
  const t44 = s.tasks.find((t) => t.number === 44);
  assert.deepEqual(t44.anomalies, ['A-7']); // A-7 di PR #45 dilekatkan ke Task #44
  for (const t of s.tasks) if (t.anomalies) assert.deepEqual(t.anomalies, [...t.anomalies].sort());
});

// ---- A-1
test('A-1 positif: mulai dipasang bot (#52)', async () => {
  const { s } = await audit();
  assert.match(find(s, 'A-1', 52).text, new RegExp(BOT));
});
test('A-1 negatif: mulai dipasang Owner (#51) tidak memicu; pelaku diganti Owner → hilang', async () => {
  const { s } = await audit();
  assert.equal(find(s, 'A-1', 51), undefined);
  const { s: s2 } = await audit((r) => editEvent(r, 520, (e) => ({ ...e, actor: { login: OWNER } })));
  assert.deepEqual(nums(s2, 'A-1'), []);
});

// ---- A-2
test('A-2 positif: status:done tanpa PR di-merge Owner (#55)', async () => {
  const { s } = await audit();
  assert.ok(find(s, 'A-2', 55));
});
test('A-2 negatif: PR #54 di-merge Owner (#53) dan not_planned oleh Owner (#56) tidak memicu', async () => {
  const { s } = await audit();
  assert.equal(find(s, 'A-2', 53), undefined);
  assert.equal(find(s, 'A-2', 56), undefined);
  // pengecualian not_planned hanya bila ditutup Owner
  const { s: s2 } = await audit((r) => editEvent(r, 561, (e) => ({ ...e, actor: { login: BOT } })));
  assert.ok(find(s2, 'A-2', 56));
});

// ---- A-3
test('A-3 positif: sumber:kjt dipasang 120 detik setelah dibuat (#58) dan baris pertama bukan [KJT] (#59)', async () => {
  const { s } = await audit();
  assert.match(find(s, 'A-3', 58).text, /60 detik/);
  assert.match(find(s, 'A-3', 59).text, /\[KJT\]/);
});
test('A-3 negatif: [KJT] + label 30 detik setelah dibuat (#57); batas tepat 60 detik tidak memicu', async () => {
  const { s } = await audit();
  assert.equal(find(s, 'A-3', 57), undefined);
  const created = Date.parse(buildAuditRepo()[`/repos/${REPO}/issues`].find((i) => i.number === 57).created_at);
  const { s: s2 } = await audit((r) => editEvent(r, 570, (e) => ({ ...e, created_at: new Date(created + 60 * 1000).toISOString() })));
  assert.equal(find(s2, 'A-3', 57), undefined);
  const { s: s3 } = await audit((r) => editEvent(r, 570, (e) => ({ ...e, created_at: new Date(created + 61 * 1000).toISOString() })));
  assert.ok(find(s3, 'A-3', 57));
});

// ---- A-5
test('A-5 positif: gate:3 dari Owner di Task #42, PR #43 tanpa gate → penurunan', async () => {
  const { s } = await audit();
  const a = find(s, 'A-5', 42);
  assert.match(a.text, /PR #43 tanpa gate, gate:3/);
  assert.equal(a.severity, 'alarm');
});
test('A-5 positif: PR menyalin gate dengan <n> berbeda (gate:1 untuk Task gate:2) tetap penurunan', async () => {
  const { s } = await audit((r) => {
    const p = r[`/repos/${REPO}/pulls`].find((x) => x.number === 41);
    p.labels = [{ name: 'gate' }, { name: 'gate:1' }];
    r[`/repos/${REPO}/issues`].find((x) => x.number === 41).labels = p.labels;
  });
  assert.match(find(s, 'A-5', 40).text, /PR #41 tanpa gate:2/);
});
test('A-5 negatif: PR #41 menyalin gate + gate:2 (Task #40); gate:4 dari bot (#46) bukan penanda Owner; PR ditutup tanpa merge tidak dihitung', async () => {
  const { s } = await audit();
  assert.equal(find(s, 'A-5', 40), undefined);
  assert.equal(find(s, 'A-5', 46), undefined);
  const { s: s2 } = await audit((r) => {
    const p = r[`/repos/${REPO}/pulls`].find((x) => x.number === 43);
    p.state = 'closed';
    p.closed_at = new Date(NOW - 3600e3).toISOString();
    r[`/repos/${REPO}/issues`].find((x) => x.number === 43).state = 'closed';
  });
  assert.equal(find(s2, 'A-5', 42), undefined);
});

// ---- A-6
test('A-6 positif: gate:1 dicabut bot dari Issue #48 dan gate dicabut bot dari PR #49', async () => {
  const { s } = await audit();
  assert.match(find(s, 'A-6', 48).text, /Issue #48/);
  assert.match(find(s, 'A-6', 49).text, /PR #49/);
  // H-1 (ronde 2): jenis item untuk banner "Anomali di PR #N" vs "Anomali di Issue #N"
  assert.equal(find(s, 'A-6', 48).kind, 'issue');
  assert.equal(find(s, 'A-6', 49).kind, 'pr');
});
test('A-6 negatif: gate:2 dicabut Owner (#50) tidak memicu; pelaku #48/#49 diganti Owner → hilang', async () => {
  const { s } = await audit();
  assert.equal(find(s, 'A-6', 50), undefined);
  const { s: s2 } = await audit((r) => {
    editEvent(r, 481, (e) => ({ ...e, actor: { login: OWNER } }));
    editEvent(r, 491, (e) => ({ ...e, actor: { login: OWNER } }));
  });
  assert.deepEqual(nums(s2, 'A-6'), []);
});

// ---- A-7
test('A-7 positif (info): PR #45 berlabel gate, Task #44 tidak ditandai Owner', async () => {
  const { s } = await audit();
  const a = find(s, 'A-7', 45);
  assert.equal(a.severity, 'info');
  assert.equal(a.task, 44);
  assert.match(a.text, /Task #44 tidak ditandai gate oleh Owner/);
});
test('A-7 negatif: PR #41 berlabel gate dan Task #40 ditandai Owner tidak memicu; PR tanpa gate (#43) tidak memicu', async () => {
  const { s } = await audit();
  assert.equal(find(s, 'A-7', 41), undefined);
  assert.equal(find(s, 'A-7', 43), undefined);
});

// ---- keadaan repo saat ini (2 Des 2026): tanpa label proyek sama sekali → nol anomali
test('audit: repo tanpa label proyek (keadaan 2 Des 2026) → nol anomali', async () => {
  const { s } = await audit((r) => {
    const strip = (x) => ({ ...x, labels: [] });
    r[`/repos/${REPO}/issues`] = r[`/repos/${REPO}/issues`].map(strip);
    r[`/repos/${REPO}/pulls`] = r[`/repos/${REPO}/pulls`].map(strip);
    for (const k of Object.keys(r)) if (/\/events$/.test(k)) r[k] = r[k].filter((e) => e.event !== 'labeled' && e.event !== 'unlabeled');
  });
  assert.deepEqual(s.anomalies, []);
});

// ---- cakupan event (fetcher)
test('cakupan: event per item diambil untuk Issue/PR gate semua umur dan PR terbuka; Issue lama gate:5 (#61) tetap terdeteksi A-5', async () => {
  const { s, calls } = await audit();
  const fetched = new Set(calls.map((c) => new URL(c.url).pathname).filter((p) => /\/issues\/\d+\/events$/.test(p)).map((p) => Number(p.split('/')[5])));
  for (const n of [41, 43, 45, 47, 49, 61]) assert.ok(fetched.has(n), `event #${n} tidak diambil`);
  assert.match(find(s, 'A-5', 61).text, /PR #62/);
  assert.ok(!s.warnings.some((w) => /Audit gate/.test(w)));
});
test('cakupan: riwayat label gate tidak terbaca → peringatan, bukan anomali palsu', async () => {
  const { s } = await audit((r) => { delete r[evRoute(61)]; });
  assert.equal(find(s, 'A-5', 61), undefined);
  assert.ok(s.warnings.some((w) => /Audit gate: .*#61/.test(w)));
});

test('A-5/A-6: gate:3 dicabut lalu dipasang ulang bot → bukan penanda Owner; A-6 menyala', async () => {
  const { s } = await audit((r) => {
    const k = evRoute(42);
    const t = (h) => new Date(NOW - h * 3600e3).toISOString();
    r[k] = [
      ...r[k],
      { id: 421, event: 'unlabeled', actor: { login: BOT }, label: { name: 'gate:3' }, created_at: t(6), issue: { number: 42 } },
      { id: 422, event: 'labeled', actor: { login: BOT }, label: { name: 'gate:3' }, created_at: t(5), issue: { number: 42 } },
    ];
  });
  // Koreksi ronde 2: assert dipindah keluar callback (di dalam callback `s` belum terinisialisasi → ReferenceError).
  assert.equal(find(s, 'A-5', 42), undefined);
  assert.ok(find(s, 'A-6', 42));
});
