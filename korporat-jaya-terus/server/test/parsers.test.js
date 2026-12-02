'use strict';
// Kasus uji wajib Tahap 1 (KJT-LIVE-DESIGN §3.4), memakai salinan AGENTS.md dan DECISIONS.md saat desain di-merge.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseAgents, parseDecisions, parseStatus, parseSeats, splitRow } = require('../src/parsers');

const fx = (f) => fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8');

test('WAJIB 1: tabel risiko §4 = 4 baris (LOW, MEDIUM, HIGH, CRITICAL) walau terpotong baris kosong', () => {
  const a = parseAgents(fx('AGENTS.md'));
  assert.deepEqual(a.risiko.map((r) => r.level), ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
  assert.equal(a.risiko[3].syarat, 'Hanya Owner yang melakukan');
  assert.deepEqual(a.parseWarnings, []);
});

test('WAJIB 2: larangan §8 = 6 butir, termasuk "Memakai akun Owner" setelah baris kosong', () => {
  const a = parseAgents(fx('AGENTS.md'));
  assert.equal(a.larangan.length, 6);
  assert.ok(a.larangan.includes('Memakai akun Owner'));
});

test('WAJIB 3: DECISIONS.md = 10 baris (D-01 s.d. D-10)', () => {
  const d = parseDecisions(fx('DECISIONS.md'));
  assert.equal(d.decisions.length, 10);
  assert.deepEqual(d.decisions.map((x) => x.id), Array.from({ length: 10 }, (_, i) => `D-${String(i + 1).padStart(2, '0')}`));
  assert.deepEqual(d.parseWarnings, []);
});

test('AGENTS.md dipotong per judul "## <n>." menjadi 9 bagian dengan teks', () => {
  const a = parseAgents(fx('AGENTS.md'));
  assert.deepEqual(a.agentsSections.map((s) => s.no), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.match(a.agentsSections[4].text, /UNCERTAIN bukan PASS/);
});

test('DECISIONS.md versi PR ini (D-14, D-15, D-16) terbaca 15 baris tanpa peringatan; D-13 dicadangkan', () => {
  const d = parseDecisions(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'project', 'DECISIONS.md'), 'utf8'));
  const ids = d.decisions.map((x) => x.id);
  assert.equal(d.decisions.length, 15);
  assert.deepEqual(ids, [...Array.from({ length: 12 }, (_, i) => `D-${String(i + 1).padStart(2, '0')}`), 'D-14', 'D-15', 'D-16']);
  assert.equal(d.decisions[10].id, 'D-11');
  assert.equal(d.decisions[11].id, 'D-12');
  assert.ok(!ids.includes('D-13')); // D-13 sengaja kosong: dicadangkan untuk G2-1–G2-6, bukan hilang
  assert.match(d.decisions.find((x) => x.id === 'D-15').keputusan, /Digantikan oleh D-16/);
  assert.deepEqual(d.parseWarnings, []);
});

test('parseWarnings terisi bila format rusak', () => {
  const broken = '# X\n## 4. Risiko\n| Risiko | Contoh | Syarat |\n|---|---|---|\n| LOW | a | b |\n\n## 8. Larangan\nteks lepas\n';
  const a = parseAgents(broken);
  assert.ok(a.parseWarnings.some((w) => w.includes('§4')));
  assert.ok(a.parseWarnings.some((w) => w.includes('§8')));
  const d = parseDecisions('| ID | Tanggal | Keputusan | Diputuskan oleh |\n|---|---|---|---|\n| X-1 | t | k |\n');
  assert.ok(d.parseWarnings.length >= 2);
});

test('splitRow tidak memotong pipa di dalam `kode` atau \\|', () => {
  assert.deepEqual(splitRow('| a | `x|y` | c\\|d |'), ['a', '`x|y`', 'c|d']);
});

test('STATUS.md: baris Diperbarui dan penanda usang > 48 jam', () => {
  const s = parseStatus('# STATUS\n\nDiperbarui: 2026-11-28 · oleh: Claude\n', Date.parse('2026-12-01T07:00:00Z'));
  assert.equal(s.updatedLine, 'Diperbarui: 2026-11-28 · oleh: Claude');
  assert.equal(s.stale, true);
  const f = parseStatus('Diperbarui: 2026-11-30\n', Date.parse('2026-12-01T07:00:00Z'));
  assert.equal(f.stale, false);
});

test('seats.json repo: 8 kursi, models K-06, Tuti dan Romlah Opus 5.5, Sobirin tanpa model', () => {
  const s = parseSeats(fs.readFileSync(path.join(__dirname, '..', '..', 'seats.json'), 'utf8'));
  assert.deepEqual(s.warnings, []);
  assert.equal(s.seats.length, 8);
  assert.equal(s.maxNew, 4);
  assert.deepEqual(s.models, ['Sonnet 4.5', 'Haiku 4.5', 'Opus 5.5']);
  const by = Object.fromEntries(s.seats.map((x) => [x.id, x]));
  assert.equal(by.tuti.model, 'Opus 5.5');
  assert.equal(by.romlah.model, 'Opus 5.5');
  assert.equal(by.ujang.model, 'Sonnet 4.5');
  for (const id of ['cecep', 'aceng', 'asep', 'marni']) assert.equal(by[id].model, 'Haiku 4.5');
  assert.equal(by.sobirin.model, null);
  assert.equal(by.sobirin.kind, 'muse');
  assert.equal(by.ujang.kind, 'reviewer');
});

test('N-g: judul "## 3.1" tetap di dalam bagian 3; butir bersarang digabung ke induknya', () => {
  const t = '## 3. Alur\nteks\n## 3.1 Rinci\nisi rinci\n## 4. Risiko\n| Risiko | Contoh | Syarat |\n|---|---|---|\n| LOW | a | b |\n| MEDIUM | a | b |\n| HIGH | a | b |\n| CRITICAL | a | b |\n## 8. Larangan\n- Satu\n  - anak satu\n- Dua\n';
  const a = parseAgents(t);
  assert.deepEqual(a.agentsSections.map((x) => x.no), [3, 4, 8]);
  assert.match(a.agentsSections[0].text, /## 3\.1 Rinci\nisi rinci/);
  assert.deepEqual(a.larangan, ['Satu · anak satu', 'Dua']);
  assert.ok(!a.parseWarnings.some((w) => /§4|§8/.test(w))); // hanya peringatan urutan 4 → 8 (memang sengaja)
});
