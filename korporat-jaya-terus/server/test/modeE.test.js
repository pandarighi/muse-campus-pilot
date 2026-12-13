'use strict';
// Task #36 (D-16, mode e): validity() tanpa basis (i), Approval Queue, A-3 untuk Issue tautan pra-isi, slug repo di snapshot.
// DoD 6: Issue uji dari tautan pra-isi tanpa `mulai` tidak sah; tanpa `sumber:kjt` dan tanpa `mulai` juga tidak sah;
// setelah Owner memberi `mulai` baru sah; `mulai` dari bot tetap tidak sah (A-1 tetap menyala).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildSnapshot, publicSnapshot, validity } = require('../src/model');
const { testConfig, OWNER, BOT, OUTSIDER, REPO, NOW } = require('./fakeGithub');

const SEATS = fs.readFileSync(path.join(__dirname, '..', '..', 'seats.json'), 'utf8');
const HEADER = '[KJT] Usulan dari halaman KJT (mode tautan pra-isi)';
const CREATED = new Date(NOW - 3600 * 1000).toISOString();
const at = (sec) => new Date(Date.parse(CREATED) + sec * 1000).toISOString();
let evId = 9000;
const ev = (n, event, actor, label, sec) => ({ id: ++evId, event, actor: { login: actor }, label: { name: label }, created_at: at(sec), issue: { number: n } });
const issue = (n, user, body, labels) => ({ number: n, user: { login: user }, title: `Uji #${n}`, body, labels: labels.map((name) => ({ name })), state: 'open', state_reason: null, created_at: CREATED, updated_at: CREATED, closed_at: null, html_url: `https://github.com/${REPO}/issues/${n}` });
const prefillBody = (isi, peran) => `${HEADER}\n\n${peran ? `Peran: ${peran}\n\n` : ''}${isi}`;

function scenario() {
  const issues = [];
  const issueEvents = {};
  const add = (i, evs) => { issues.push(i); issueEvents[i.number] = evs; };
  // 101: tautan pra-isi, label terpasang saat dibuat, belum ada mulai
  add(issue(101, OWNER, prefillBody('[UJI] tugas', 'Backend, Frontend, DB, DevOps'), ['usulan', 'sumber:kjt']),
    [ev(101, 'labeled', OWNER, 'usulan', 0), ev(101, 'labeled', OWNER, 'sumber:kjt', 0)]);
  // 102: Owner menulis langsung di GitHub, tanpa sumber:kjt dan tanpa mulai
  add(issue(102, OWNER, 'Peran: Backend\nIsi langsung', []), []);
  // 103: tautan pra-isi lalu Owner memberi mulai → sah
  add(issue(103, OWNER, prefillBody('[UJI] sah', 'Designer'), ['usulan', 'sumber:kjt', 'mulai']),
    [ev(103, 'labeled', OWNER, 'usulan', 0), ev(103, 'labeled', OWNER, 'sumber:kjt', 0), ev(103, 'labeled', OWNER, 'mulai', 600)]);
  // 104: tautan pra-isi, mulai dipasang bot → tidak sah + A-1
  add(issue(104, OWNER, prefillBody('[UJI] mulai bot'), ['usulan', 'sumber:kjt', 'mulai']),
    [ev(104, 'labeled', OWNER, 'usulan', 0), ev(104, 'labeled', OWNER, 'sumber:kjt', 0), ev(104, 'labeled', BOT, 'mulai', 120)]);
  // 105: parameter labels tidak terpasang; Owner memasang usulan + sumber:kjt manual 5 menit kemudian → bukan A-3
  add(issue(105, OWNER, prefillBody('[UJI] label manual'), ['usulan', 'sumber:kjt']),
    [ev(105, 'labeled', OWNER, 'usulan', 300), ev(105, 'labeled', OWNER, 'sumber:kjt', 300)]);
  // 106: Issue Owner, sumber:kjt dipasang BOT belakangan → tetap A-3
  add(issue(106, OWNER, prefillBody('[UJI] bot memasang sumber'), ['sumber:kjt']), [ev(106, 'labeled', BOT, 'sumber:kjt', 300)]);
  // 107: mulai dari Owner lalu dicabut → tidak sah
  add(issue(107, OWNER, prefillBody('[UJI] dicabut'), ['usulan', 'sumber:kjt']),
    [ev(107, 'labeled', OWNER, 'mulai', 60), ev(107, 'unlabeled', OWNER, 'mulai', 120)]);
  // 108: Issue Owner, sumber:kjt dipasang Owner belakangan tetapi baris pertama bukan [KJT] → tetap A-3
  add(issue(108, OWNER, 'Bukan baris KJT', ['sumber:kjt']), [ev(108, 'labeled', OWNER, 'sumber:kjt', 300)]);
  // 109: Issue bot dengan sumber:kjt dipasang bot belakangan → tetap A-3 (perilaku lama)
  add(issue(109, BOT, prefillBody('[UJI] bot'), ['usulan', 'sumber:kjt']), [ev(109, 'labeled', BOT, 'sumber:kjt', 300)]);
  // 110: akun luar dengan sumber:kjt dipasang Owner belakangan → tetap A-3 (pengecualian hanya untuk Issue tulisan Owner)
  add(issue(110, OUTSIDER, prefillBody('[UJI] luar'), ['sumber:kjt']), [ev(110, 'labeled', OWNER, 'sumber:kjt', 300)]);
  return { issues, issueEvents, seatsText: SEATS, warnings: [] };
}

const cfg = testConfig('/tidak/dipakai');
const snap = (raw = scenario()) => buildSnapshot(raw, cfg, NOW);
const task = (s, n) => s.tasks.find((t) => t.number === n);
const rules = (s, n) => s.anomalies.filter((a) => a.number === n).map((a) => a.rule).sort();

test('mode e DoD 6: Issue tautan pra-isi tanpa mulai tidak sah; alasan terbaca manusia', () => {
  const t = task(snap(), 101);
  assert.equal(t.valid, false);
  assert.equal(t.validBasis, null);
  assert.equal(t.validReason, 'menunggu label mulai dari Owner (mode e, D-16: Issue Owner juga wajib mulai)');
  assert.equal(t.fromKjt, true);
  assert.equal(t.usulan, true);
  assert.equal(t.seatId, 'tuti'); // baris Peran: memetakan kursi (§2.1) walau belum sah
});

test('mode e DoD 6: Issue Owner tanpa sumber:kjt dan tanpa mulai tidak sah', () => {
  const t = task(snap(), 102);
  assert.equal(t.valid, false);
  assert.match(t.validReason, /menunggu label mulai dari Owner/);
});

test('mode e DoD 6: setelah Owner memberi mulai baru sah (basis ii); mulai dicabut → tidak sah', () => {
  const s = snap();
  assert.equal(task(s, 103).valid, true);
  assert.equal(task(s, 103).validBasis, 'ii');
  assert.equal(task(s, 103).seatId, 'cecep');
  assert.equal(task(s, 107).valid, false);
  assert.match(task(s, 107).validReason, /menunggu label mulai/); // label mulai sudah tidak ada di Issue
});

test('mode e DoD 6: mulai dari bot tetap tidak sah dan A-1 tetap menyala', () => {
  const s = snap();
  assert.equal(task(s, 104).valid, false);
  assert.match(task(s, 104).validReason, /bukan dipasang Owner/);
  assert.deepEqual(rules(s, 104), ['A-1']);
});

test('validity() langsung: Owner tanpa mulai tidak sah walau events kosong; tanpa riwayat → belum terbaca', () => {
  const own = { user: { login: OWNER }, labels: [] };
  assert.equal(validity(own, [], cfg).valid, false);
  assert.equal(validity({ ...own, labels: [{ name: 'mulai' }] }, null, cfg).reason, 'riwayat label belum terbaca');
  assert.equal(validity({ ...own, labels: [{ name: 'MULAI' }] }, [{ event: 'labeled', label: { name: 'Mulai' }, actor: { login: OWNER.toUpperCase() }, created_at: CREATED }], cfg).basis, 'ii');
});

test('Approval Queue mode e: Issue Owner belum sah tampil (usulan / mulai), tidak hilang; Issue sah tidak tampil', () => {
  const s = snap();
  const p = s.approvals.pending;
  const of = (n) => p.find((x) => x.number === n);
  assert.equal(of(101).type, 'usulan');
  assert.equal(of(101).byOwner, true);
  assert.match(of(101).reason, /mulai/);
  assert.equal(of(102).type, 'mulai');
  assert.equal(of(102).byOwner, true);
  assert.equal(of(103), undefined);
  assert.equal(of(110), undefined); // akun luar tanpa label usulan tidak masuk antrean (data, bukan instruksi)
  assert.equal(s.home.draftsPending, p.length);
  assert.equal(s.home.activeTasks, 1); // hanya #103
});

test('status Sobirin mode e: Issue Owner tanpa mulai tidak membuat Sobirin "kerja"; setelah mulai dari Owner, kerja', () => {
  const raw = scenario();
  raw.issues = raw.issues.filter((i) => i.number !== 103);
  assert.equal(snap(raw).seats.find((x) => x.id === 'sobirin').status, 'standby');
  assert.equal(snap().seats.find((x) => x.id === 'sobirin').status, 'kerja');
});

test('A-3 mode e: label sumber:kjt dipasang saat dibuat → tidak A-3; dipasang Owner belakangan di Issue Owner → tidak A-3', () => {
  const s = snap();
  assert.deepEqual(rules(s, 101), []);
  assert.deepEqual(rules(s, 105), []);
  assert.equal(task(s, 105).fromKjt, true);
});

test('A-3 mode e tidak melemah untuk pelaku lain: bot belakangan, baris pertama bukan [KJT], Issue luar', () => {
  const s = snap();
  assert.deepEqual(rules(s, 106), ['A-3']);
  assert.deepEqual(rules(s, 108), ['A-3']);
  assert.deepEqual(rules(s, 109), ['A-3']);
  assert.deepEqual(rules(s, 110), ['A-3']);
  for (const n of [106, 108, 109, 110]) assert.equal(task(s, n).fromKjt, false, `#${n}`);
});

test('snapshot memuat slug repo dari config (untuk tautan pra-isi); publicSnapshot tetap memuatnya', () => {
  const s = snap();
  assert.equal(s.repo, REPO);
  assert.equal(publicSnapshot(s).repo, REPO);
  assert.equal(publicSnapshot(s)._internal, undefined);
  assert.equal(buildSnapshot(scenario(), { ...cfg, repo: undefined }, NOW).repo, null);
});
