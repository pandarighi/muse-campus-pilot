'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createGitHubClient } = require('../src/github');
const { fetchRaw } = require('../src/fetcher');
const { buildSnapshot, taskDetail, extractField, seatForPeran } = require('../src/model');
const { createFakeFetch, testConfig, FAKE_TOKEN, NOW, OWNER, BOT } = require('./fakeGithub');

async function snap() {
  const { fakeFetch } = createFakeFetch();
  const gh = createGitHubClient({ token: FAKE_TOKEN, fetchImpl: fakeFetch });
  const cfg = testConfig('/tidak/dipakai');
  const raw = await fetchRaw(gh, cfg, NOW);
  return buildSnapshot(raw, cfg, NOW);
}
const task = (s, n) => s.tasks.find((t) => t.number === n);
const seat = (s, id) => s.seats.find((x) => x.id === id);

test('extractField: sebaris, setelah ". ", dan gaya issue form', () => {
  assert.equal(extractField('Peran: Backend, Frontend. Risiko: HIGH.', 'Peran'), 'Backend, Frontend');
  assert.equal(extractField('Peran: Backend, Frontend. Risiko: HIGH.', 'Risiko'), 'HIGH');
  assert.equal(extractField('### Peran\n\nQA\n\n### Risiko\n\nMEDIUM', 'Peran'), 'QA');
  assert.equal(extractField('**Peran:** Architect', 'Peran'), 'Architect');
  assert.equal(extractField('tanpa field', 'Peran'), null);
});

test('pencocokan peran ke peran[] kursi, tidak peka huruf besar/kecil; tak dikenal → Sobirin + catatan', () => {
  const seats = [{ id: 'sobirin', kind: 'muse', peran: ['Koordinator'] }, { id: 'tuti', kind: 'author', peran: ['Backend', 'Frontend'] }];
  assert.equal(seatForPeran(seats, 'backend, frontend').seat.id, 'tuti');
  assert.equal(seatForPeran(seats, 'koordinator').seat.id, 'sobirin');
  const x = seatForPeran(seats, 'Tuti'); // nama kursi tidak dicocokkan
  assert.equal(x.seat.id, 'sobirin');
  assert.equal(x.note, 'peran tidak dikenal: Tuti');
});

// Task #36 (D-16, mode e): basis (i) DITANGGUHKAN. Tes lama mengunci #13/#27 (Owner tanpa mulai) sah basis 'i';
// sekarang keduanya wajib belum sah dengan alasan terbaca manusia. Basis (ii) tidak berubah.
test('§2.7 Issue sah mode e (D-16): Owner tanpa mulai TIDAK sah; hanya mulai dari Owner (ii); mulai dari bot tidak sah', async () => {
  const s = await snap();
  for (const n of [13, 27]) {
    assert.equal(task(s, n).valid, false, `#${n}`);
    assert.equal(task(s, n).validBasis, null, `#${n}`);
    assert.match(task(s, n).validReason, /menunggu label mulai dari Owner.*D-16/, `#${n}`);
  }
  assert.ok(!s.tasks.some((t) => t.validBasis === 'i'), 'basis (i) tidak boleh muncul selama mode e');
  assert.equal(task(s, 22).valid, true);
  assert.equal(task(s, 22).validBasis, 'ii');
  assert.equal(task(s, 21).valid, false);
  assert.match(task(s, 21).validReason, /tidak sah/);
  assert.equal(task(s, 20).valid, false);
  assert.equal(task(s, 20).validReason, 'menunggu label mulai dari Owner');
});

test('anomali A-1, A-2, A-3 muncul hanya di Issue yang tepat', async () => {
  const s = await snap();
  const by = (r) => s.anomalies.filter((a) => a.rule === r).map((a) => a.number).sort((a, b) => a - b);
  assert.deepEqual(by('A-1'), [21]);
  assert.deepEqual(by('A-2'), [23]); // #11 status:done dengan PR #12 di-merge Owner → bukan anomali
  assert.deepEqual(by('A-3'), [24]);
  assert.equal(task(s, 20).fromKjt, true);
  assert.equal(task(s, 24).fromKjt, false);
});

test('status kursi §2.4', async () => {
  const s = await snap();
  assert.equal(seat(s, 'tuti').status, 'kerja'); // #13 status:working, peran Backend
  assert.equal(seat(s, 'romlah').status, 'kerja'); // #26
  assert.equal(seat(s, 'ujang').status, 'review'); // PR #30 review usang
  // Task #36 mode e: #27 (Owner tanpa mulai) belum sah → Sobirin tidak mengambilnya → standby (sebelumnya 'kerja').
  assert.equal(seat(s, 'sobirin').status, 'standby');
  assert.equal(seat(s, 'sobirin').model, 'Muse (koordinator)');
  assert.equal(seat(s, 'aceng').status, 'standby'); // #21 tidak sah, tidak dihitung aktif
  assert.equal(seat(s, 'aceng').activeTasks, 0);
  assert.equal(seat(s, 'tuti').model, 'Opus 5.5');
});

test('Approval Queue: PR review usang, deploy, usulan belum sah; komentar luar bukan putusan', async () => {
  const s = await snap();
  const p = s.approvals.pending;
  const pr = p.find((x) => x.number === 30);
  assert.equal(pr.type, 'pr');
  assert.equal(pr.verdict, 'PASS'); // komentar luar "REVIEW: FAIL" diabaikan
  assert.equal(pr.stale, true);
  assert.equal(pr.staleEstimated, false);
  assert.ok(p.some((x) => x.type === 'deploy' && x.number === 25));
  assert.deepEqual(p.filter((x) => x.type === 'usulan').map((x) => x.number).sort(), [20, 21]);
  assert.equal(s.approvals.history[0].number, 12);
  assert.equal(s.approvals.history[0].mergedBy, OWNER);
  assert.equal(s.home.draftsPending, p.length);
});

test('atribusi §2.5 di timeline', async () => {
  const s = await snap();
  const byText = (re) => s.timeline.find((x) => re.test(x.text));
  assert.equal(byText(/^\[KJT\] Pesan/).attribution.as, 'owner-via-page');
  assert.equal(byText(/^REVIEW: PASS/).attribution.seatId, 'ujang');
  assert.equal(byText(/^REVIEW: FAIL/).attribution.as, 'external');
  assert.equal(byText(/^Kursi: Backend/).attribution.seatId, 'tuti');
  const unknown = byText(/^Kursi: Astronot/).attribution;
  assert.equal(unknown.seatId, 'sobirin');
  assert.match(unknown.note, /peran tidak dikenal/);
  const opened20 = s.timeline.find((x) => x.kind === 'issue_opened' && x.refNumber === 20);
  assert.equal(opened20.attribution.as, 'owner-via-page');
  const opened24 = s.timeline.find((x) => x.kind === 'issue_opened' && x.refNumber === 24);
  assert.notEqual(opened24.attribution.as, 'owner-via-page');
  assert.ok(s.timeline.length <= 100);
});

test('banner limit, STATUS usang, Gerbang LIVE, aturan dan keputusan', async () => {
  const s = await snap();
  assert.deepEqual(s.limitBanner, { issues: [26], resetText: '15.00 WIB' });
  assert.equal(s.status.stale, true);
  assert.equal(s.gate.target, 'Pilot Form Proyek');
  assert.equal(s.gate.proposals[0].sha, 'a'.repeat(40));
  assert.equal(s.gate.gateCheck.conclusion, 'success');
  assert.equal(s.rules.risiko.length, 4);
  assert.equal(s.rules.larangan.length, 6);
  assert.equal(s.decisions.length, 10);
  assert.deepEqual(s.rules.parseWarnings, []);
});

test('detail Task berisi badan, komentar, PR, review', async () => {
  const s = await snap();
  const d = taskDetail(s, 22);
  assert.equal(d.task.number, 22);
  assert.equal(d.task.pullRequests[0].number, 30);
  assert.ok(d.events.some((e) => e.kind === 'review'));
  assert.equal(taskDetail(s, 9999), null);
});

test('peran Issue #13 "Backend, Frontend" → kursi Tuti; peran tak dikenal → Sobirin', async () => {
  const s = await snap();
  assert.equal(task(s, 13).seatId, 'tuti');
  assert.equal(task(s, 13).risiko, 'HIGH');
  assert.equal(task(s, 28).seatId, 'sobirin');
  assert.match(task(s, 28).seatNote, /Tidak Ada/);
  assert.equal(task(s, 22).peran, 'QA');
  assert.equal(task(s, 22).seatId, 'ujang');
  assert.ok(BOT);
});

test('N-k: Issue akun luar ditandai, tidak dipetakan ke kursi, tidak memunculkan usulan nama palsu', async () => {
  const s = await snap();
  const t = task(s, 29);
  assert.equal(t.external, true);
  assert.equal(t.seatId, null);
  assert.equal(seat(s, 'tuti').proposedName, null);
  // Task #36 mode e: #13 dan #27 (Owner tanpa mulai) belum sah → tidak dihitung aktif (sebelumnya 2). #29 akun luar juga tidak.
  assert.equal(seat(s, 'tuti').activeTasks, 0);
  assert.equal(task(s, 13).seatId, 'tuti'); // tetap dipetakan ke kursi (Issue Owner), hanya belum sah
  assert.equal(task(s, 13).external, false);
  const opened = s.timeline.find((x) => x.kind === 'issue_opened' && x.refNumber === 29);
  assert.equal(opened.attribution.as, 'external');
});

test('B-2: detail Task memberi tanda external pada konten akun luar (untuk disaring halaman)', async () => {
  const s = await snap();
  const ext13 = taskDetail(s, 13).events.filter((e) => e.attribution.as === 'external');
  assert.equal(ext13.length, 1);
  assert.match(ext13[0].text, /onerror/);
  const body29 = taskDetail(s, 29).events.find((e) => e.kind === 'issue_body');
  assert.equal(body29.attribution.as, 'external');
});

test('N-d, N-e, N-f: A-2 hanya jendela 30 hari; timeline hanya label status:*; Gerbang LIVE hanya preview', async () => {
  const s = await snap();
  assert.ok(!s.anomalies.some((a) => a.number === 19));
  for (const x of s.timeline.filter((y) => y.kind === 'labeled' || y.kind === 'unlabeled')) assert.match(x.text, /status:/);
  assert.ok(s.timeline.some((x) => x.kind === 'labeled'));
  assert.deepEqual(s.gate.previews.map((p) => p.environment), ['Preview']);
});
