'use strict';
// Task #40 (gate:2): panel audit anomali di Home, kontrak docs/design/banner-anomali/DESIGN.md v1.0 (Cecep) + mockup B.
// Blok <kjt-audit> dan util asli halaman (esc, num, ghUrl, anomalySeverity) diambil dari index.html lalu dijalankan
// di sandbox vm: yang diuji kode yang disajikan. Sisanya tes struktur HTML/CSS, token, kontras, CSP/vendor.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const INDEX = path.join(__dirname, '..', '..', 'index.html');
const html = fs.readFileSync(INDEX, 'utf8');
const REPO = 'pandarighi/muse-campus-pilot';
const GH = `https://github.com/${REPO}`;

function grab(re, what) {
  const m = re.exec(html);
  assert.ok(m, `${what} tidak ditemukan di index.html`);
  return m;
}
function load() {
  const audit = grab(/\/\/ <kjt-audit>[^\n]*\n([\s\S]*?)\n\s*\/\/ <\/kjt-audit>/, 'blok <kjt-audit>')[1];
  const esc = grab(/\n  function esc\(s\) \{[\s\S]*?\n  \}/, 'function esc')[0];
  const num = grab(/\n  function num\(x\) \{[^\n]*\}/, 'function num')[0];
  const ghUrl = grab(/\n  function ghUrl\(u\) \{[^\n]*\}/, 'function ghUrl')[0];
  const sev = grab(/\n  function anomalySeverity\(a\) \{[\s\S]*?\n  \}/, 'function anomalySeverity')[0];
  const ctx = vm.createContext({ live: { snap: null } });
  vm.runInContext(`${esc}\n${num}\n${ghUrl}\n${sev}\n${audit}\nthis.A = KJT_AUDIT; this.deps = { esc: esc, num: num, ghUrl: ghUrl }; this.anomalySeverity = anomalySeverity;`, ctx);
  return ctx;
}
const ctx = load();
const A = ctx.A;
const fmtTime = (iso) => `t(${iso})`;
const plain = (x) => JSON.parse(JSON.stringify(x));
const model = (s) => plain(A.model(s, { fmtTime }));
const view = (s) => A.view(A.model(s, { fmtTime }), ctx.deps);
const count = (s, needle) => s.split(needle).length - 1;

const T0 = '2026-12-17T08:00:00.000Z';
const snap = (o = {}) => ({ generatedAt: T0, repo: REPO, anomalies: [], warnings: [], tasks: [], timeline: [], ...o });
const XSS = '<img src=x onerror=alert(1)>';

// Keadaan uji DESIGN.md §8 (K-0..K-L)
const K = {
  'K-0': snap({ warnings: ['seats.json: kursi "x" tanpa model'] }),
  'K-1a': snap({
    anomalies: [{ rule: 'A-1', number: 52, text: 'label mulai di Issue #52 dipasang oleh pandarighi-bot', severity: 'alarm' }],
    tasks: [{ number: 52, url: `${GH}/issues/52`, linkedPRs: [] }],
  }),
  'K-1b': snap({ anomalies: [{ rule: 'A-7', number: 45, text: 'PR #45 berlabel gate, gate:2; Task #44 tidak ditandai gate oleh Owner', severity: 'info', kind: 'pr', task: 44 }] }),
  'K-N': snap({
    anomalies: [
      { rule: 'A-7', number: 45, text: 'PR #45 berlabel gate', severity: 'info', kind: 'pr', task: 44 },
      { rule: 'A-1', number: 52, text: 'mulai dipasang bot', severity: 'alarm' },
      { rule: 'A-3', number: 58, text: XSS, severity: 'alarm' },
      { rule: 'A-2', number: 55, text: 'status:done tanpa PR merge Owner', severity: 'alarm' },
      { rule: 'A-5', number: 61, text: 'gate:3 → gate:1 di PR', severity: 'alarm', kind: 'pr' },
      { rule: 'A-6', number: 48, text: 'gate:1 dicabut bot dari Issue #48', severity: 'alarm', kind: 'issue' },
      { rule: 'A-6', number: 49, text: 'gate dicabut bot dari PR #49', severity: 'alarm', kind: 'pr' },
    ],
  }),
  'K-W': snap({ warnings: ['Audit gate: riwayat label gate:2 di Issue #40 tidak terbaca; penanda Owner tidak bisa dipastikan', 'events #48: HTTP 502', 'comments #12: HTTP 502'] }),
  'K-M': snap({
    anomalies: [
      { rule: 'A-7', number: 45, text: 'info', severity: 'info', kind: 'pr' },
      { rule: 'A-6', number: 49, text: 'alarm', severity: 'alarm', kind: 'pr' },
    ],
    warnings: ['events #48: HTTP 502', 'Audit gate: riwayat label gate di Issue #44 tidak terbaca'],
  }),
  'K-X': snap({
    anomalies: [
      { rule: 'A-2', number: 23, text: 'kosong', severity: '' },
      { rule: 'A-9', number: 24, text: 'kritis', severity: 'kritis' },
    ],
  }),
  'K-L': null,
};

// ---------- model: kepala, chip, kalimat status ----------
test('K-L snap null → BELUM DIMUAT, tanpa chip, tanpa butir', () => {
  const m = model(K['K-L']);
  assert.equal(m.level, 'idle');
  assert.equal(m.badge, 'BELUM DIMUAT');
  assert.equal(m.status, 'Menunggu snapshot pertama dari server.');
  assert.deepEqual(m.chips, []);
  assert.deepEqual(m.items, []);
  assert.deepEqual(m.warnings, []);
  assert.equal(count(view(K['K-L']).body, '<li'), 0);
});

test('K-0 bersih: BERSIH 0 anomali · diperiksa {fmtTime(generatedAt)}; peringatan seats.json tidak tampil', () => {
  const m = model(K['K-0']);
  assert.equal(m.level, 'ok');
  assert.equal(m.badge, 'BERSIH');
  assert.equal(m.status, `0 anomali · diperiksa t(${T0})`);
  assert.deepEqual(m.chips, []);
  assert.deepEqual(m.warnings, []);
  const v = view(K['K-0']);
  assert.ok(!v.body.includes('seats.json'));
  assert.equal(count(v.body, '<li'), 0);
});

test('K-1a A-1 alarm: ALARM, chip 1 alarm, butir alarm berarti singkat + tautan Issue Task', () => {
  const m = model(K['K-1a']);
  assert.equal(m.level, 'alarm');
  assert.equal(m.badge, 'ALARM');
  assert.equal(m.status, '1 anomali perlu dinilai Owner');
  assert.deepEqual(m.chips, [{ kind: 'alarm', text: '1 alarm' }]);
  assert.equal(m.items.length, 1);
  assert.deepEqual(m.items[0], { sev: 'alarm', rule: 'A-1', meaning: 'Label mulai dipasang bukan oleh Owner', text: 'label mulai di Issue #52 dipasang oleh pandarighi-bot', note: null, ref: { label: 'Issue #52', url: `${GH}/issues/52` } });
});

test('K-1b A-7 info di PR: INFO, chip 1 info, tautan PR #45 /pull/45', () => {
  const m = model(K['K-1b']);
  assert.equal(m.level, 'info');
  assert.equal(m.badge, 'INFO');
  assert.equal(m.status, '1 catatan info, bukan alarm');
  assert.deepEqual(m.chips, [{ kind: 'info', text: '1 info' }]);
  assert.equal(m.items[0].sev, 'info');
  assert.equal(m.items[0].meaning, 'PR berlabel gate, Task tidak ditandai Owner');
  assert.deepEqual(m.items[0].ref, { label: 'PR #45', url: `${GH}/pull/45` });
});

test('K-N 7 butir: alarm dulu (urutan server, filter bukan sort), 3 tampil A-1/A-3/A-2, details 4; teks XSS tampil sebagai teks', () => {
  const m = model(K['K-N']);
  assert.equal(m.level, 'alarm');
  assert.equal(m.status, '6 anomali perlu dinilai Owner');
  assert.deepEqual(m.chips, [{ kind: 'alarm', text: '6 alarm' }, { kind: 'info', text: '1 info' }]);
  assert.deepEqual(m.items.map((x) => `${x.rule}:${x.sev}`), ['A-1:alarm', 'A-3:alarm', 'A-2:alarm', 'A-5:alarm', 'A-6:alarm', 'A-6:alarm', 'A-7:info']);
  const v = view(K['K-N']);
  const [shown, more] = v.body.split('<details');
  assert.equal(count(shown, '<li'), 3);
  assert.deepEqual([...shown.matchAll(/class="rid">([^<]+)</g)].map((x) => x[1]), ['A-1', 'A-3', 'A-2']);
  assert.equal(count(more, '<li'), 4);
  assert.match(more, /^ class="a-more" data-key="audit-more">/);
  assert.match(more, /Tampilkan 4 butir lainnya/);
  assert.ok(v.body.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!/<img/i.test(v.body + v.badge + v.chips));
});

test('K-W peringatan saja: TIDAK LENGKAP tanpa kata BERSIH; comments tidak tampil; satu butir per baris', () => {
  const m = model(K['K-W']);
  assert.equal(m.level, 'warn');
  assert.equal(m.badge, 'TIDAK LENGKAP');
  assert.equal(m.status, 'Audit belum lengkap: 2 peringatan, belum bisa dinyatakan bersih');
  assert.deepEqual(m.chips, [{ kind: 'warn', text: '2 peringatan' }]);
  assert.equal(m.warnings.length, 2);
  const v = view(K['K-W']);
  const all = v.badge + v.chips + v.body + m.status;
  assert.ok(!/BERSIH/.test(all));
  assert.ok(!all.includes('comments #12'));
  assert.match(v.body, /<h3>Peringatan audit — bukan pelanggaran<\/h3>/);
  assert.ok(v.body.includes('Sebagian riwayat tidak terbaca, jadi audit belum lengkap. Ini bukan bukti anomali.'));
  assert.equal(count(v.body, '<li'), 2);
});

test('K-M campuran: ALARM, chip urutan alarm/peringatan/info, peringatan sesudah butir', () => {
  const m = model(K['K-M']);
  assert.equal(m.level, 'alarm');
  assert.deepEqual(m.chips.map((c) => c.text), ['1 alarm', '2 peringatan', '1 info']);
  const v = view(K['K-M']);
  assert.ok(v.body.indexOf('class="a-warns"') > v.body.lastIndexOf('class="it"'));
});

test('K-X severity kosong + "kritis": dua alarm dengan catatan miring (P-1a)', () => {
  const m = model(K['K-X']);
  assert.equal(m.level, 'alarm');
  assert.equal(m.status, '2 anomali perlu dinilai Owner');
  assert.equal(m.items[0].note, 'Tingkat dari server kosong; ditampilkan sebagai alarm.');
  assert.equal(m.items[1].note, 'Tingkat dari server "kritis" tidak dikenal; ditampilkan sebagai alarm.');
  assert.equal(m.items[1].meaning, 'Aturan tidak dikenal halaman ini');
  assert.ok(m.items.every((x) => x.sev === 'alarm'));
  assert.equal(count(view(K['K-X']).body, 'class="it-note"'), 2);
});

test('P-1a: A-7 tanpa severity = ALARM di panel, tetapi tag kartu Task tetap anomalySeverity() lama (info)', () => {
  const s = snap({ anomalies: [{ rule: 'A-7', number: 45, text: 'x', kind: 'pr' }] });
  const m = model(s);
  assert.equal(m.level, 'alarm');
  assert.equal(m.items[0].sev, 'alarm');
  assert.equal(m.items[0].note, 'Tingkat dari server kosong; ditampilkan sebagai alarm.');
  assert.equal(ctx.anomalySeverity({ rule: 'A-7' }), 'info');
  assert.equal(ctx.anomalySeverity({ rule: 'A-1' }), 'alarm');
});

test('arti singkat A-1..A-7 persis', () => {
  const exp = {
    'A-1': 'Label mulai dipasang bukan oleh Owner',
    'A-2': 'status:done tanpa PR yang di-merge Owner',
    'A-3': 'Label sumber:kjt tidak sah',
    'A-4': 'DoD diedit selain Owner setelah status:working',
    'A-5': 'Klasifikasi gate diturunkan di PR',
    'A-6': 'Label gate dicabut bukan oleh Owner',
    'A-7': 'PR berlabel gate, Task tidak ditandai Owner',
    'A-99': 'Aturan tidak dikenal halaman ini',
  };
  for (const [rule, meaning] of Object.entries(exp)) assert.equal(model(snap({ anomalies: [{ rule, number: 1, text: 'x', severity: 'alarm' }] })).items[0].meaning, meaning, rule);
});

// ---------- tautan butir (urutan aturan DESIGN §5) ----------
test('tautan: repo kosong/tidak sah → tanpa tautan; nomor tak valid → tanpa ref', () => {
  for (const repo of [null, '', 'bukan repo', 'a/b/c']) {
    const r = model(snap({ repo, anomalies: [{ rule: 'A-6', number: 9, text: 'x', severity: 'alarm', kind: 'pr' }] })).items[0].ref;
    assert.deepEqual(r, { label: 'PR #9', url: null }, String(repo));
  }
  for (const n of [0, -1, 1.5, '5', null, undefined, NaN, Infinity]) {
    assert.equal(model(snap({ anomalies: [{ rule: 'A-6', number: n, text: 'x', severity: 'alarm' }] })).items[0].ref, null, String(n));
  }
});

test('tautan: Task → Issue #n task.url; linkedPRs → PR #n url PR; kind pr / timeline isPr → /pull; kind issue → Issue /issues; lainnya #n /issues', () => {
  const s = snap({
    tasks: [{ number: 10, url: `${GH}/issues/10`, linkedPRs: [{ number: 11, url: `${GH}/pull/11` }] }],
    timeline: [{ refNumber: 12, isPr: true }, { refNumber: 15, isPr: false }],
    anomalies: [
      { rule: 'A-1', number: 10, text: 'a', severity: 'alarm', kind: 'pr' },
      { rule: 'A-1', number: 11, text: 'b', severity: 'alarm' },
      { rule: 'A-1', number: 12, text: 'c', severity: 'alarm' },
      { rule: 'A-1', number: 13, text: 'd', severity: 'alarm', kind: 'pr' },
      { rule: 'A-1', number: 14, text: 'e', severity: 'alarm', kind: 'issue' },
      { rule: 'A-1', number: 15, text: 'f', severity: 'alarm' },
    ],
  });
  assert.deepEqual(model(s).items.map((x) => x.ref), [
    { label: 'Issue #10', url: `${GH}/issues/10` },
    { label: 'PR #11', url: `${GH}/pull/11` },
    { label: 'PR #12', url: `${GH}/pull/12` },
    { label: 'PR #13', url: `${GH}/pull/13` },
    { label: 'Issue #14', url: `${GH}/issues/14` },
    { label: '#15', url: `${GH}/issues/15` },
  ]);
});

test('tautan: url Task/PR bukan github.com → label teks tanpa <a>; tautan sah membuka tab baru noopener', () => {
  const s = snap({ tasks: [{ number: 10, url: 'javascript:alert(1)', linkedPRs: [] }], anomalies: [{ rule: 'A-1', number: 10, text: 'x', severity: 'alarm' }, { rule: 'A-1', number: 14, text: 'y', severity: 'alarm', kind: 'issue' }] });
  const v = view(s);
  assert.ok(!v.body.includes('javascript:'));
  assert.match(v.body, /<span class="ref">Issue #10<\/span>/);
  assert.match(v.body, new RegExp(`<a class="ref" href="${GH}/issues/14" target="_blank" rel="noopener noreferrer">Issue #14</a>`));
});

// ---------- overflow peringatan, tanda tangan, anti-XSS ----------
test('peringatan > 3: 3 tampil, sisanya details "Tampilkan {r} peringatan lainnya"', () => {
  const w = ['events #1: a', 'events #2: b', 'Audit gate: c', 'events #4: d', 'events #5: e', 'parser: bukan audit'];
  const m = model(snap({ warnings: w }));
  assert.equal(m.warnings.length, 5);
  const v = view(snap({ warnings: w }));
  const [shown, more] = v.body.split('<details');
  assert.equal(count(shown, '<li'), 3);
  assert.equal(count(more, '<li'), 2);
  assert.match(more, /class="a-more" data-key="audit-warn-more"/);
  assert.match(more, /Tampilkan 2 peringatan lainnya/);
});

test('tanda tangan isi: generatedAt saja yang berubah → sig sama (BERSIH: hanya kalimat status berubah)', () => {
  const a = A.model(K['K-0'], { fmtTime }), b = A.model({ ...K['K-0'], generatedAt: '2026-12-17T09:00:00.000Z' }, { fmtTime });
  assert.equal(a.sig, b.sig);
  assert.notEqual(a.status, b.status);
  const c = A.model(K['K-N'], { fmtTime }), d = A.model({ ...K['K-N'], generatedAt: '2026-12-17T09:00:00.000Z' }, { fmtTime });
  assert.equal(c.sig, d.sig);
  assert.equal(c.status, d.status);
  const e = A.model({ ...K['K-N'], anomalies: K['K-N'].anomalies.slice(1) }, { fmtTime });
  assert.notEqual(c.sig, e.sig);
});

test('anti-XSS: rule, nomor, teks, severity, repo, peringatan berbahaya di-escape; tanpa style= dan tanpa on*=', () => {
  const s = snap({
    repo: `x"><script>alert(1)</script>/y`,
    anomalies: [{ rule: '<b>A-1</b>', number: '<i>', text: XSS, severity: '"><svg onload=alert(1)>', kind: '<x>' }, null, 'teks', 42],
    warnings: [`events #1: ${XSS}`],
  });
  const v = view(s);
  const all = v.badge + v.chips + v.body;
  assert.ok(!/<(script|img|svg onload|b>|i>)/i.test(all.replace(/<svg class="ic"[^>]*>/g, '')));
  assert.ok(!/<[^>]*\son[a-z]+\s*=/i.test(all), 'atribut on*= di dalam tag');
  assert.ok(!/style=/.test(all));
  assert.ok(all.includes('&lt;b&gt;A-1&lt;/b&gt;'));
  assert.ok(all.includes('Tingkat dari server &quot;&quot;&gt;&lt;svg onload=alert(1)&gt;&quot; tidak dikenal'));
  assert.equal(model(s).items.length, 1, 'butir bukan objek diabaikan');
});

test('ikon SVG mockup persis, aria-hidden, class ic', () => {
  const src = grab(/\/\/ <kjt-audit>[^\n]*\n([\s\S]*?)\n\s*\/\/ <\/kjt-audit>/, 'blok')[1];
  for (const d of ['M12 3.5 21.5 20h-19z', 'M12 9.5v4.8', 'M12 11v6', 'M9.6 9.4a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1.1.8-1.1 1.5v.4', 'M7.6 12.4l3 3 5.8-6.2', 'M12 7.5V12l3 2', 'M8 10l4 4 4-4']) assert.ok(src.includes(`d="${d}"`), d);
  const v = view(K['K-M']);
  const svgs = [...(v.badge + v.chips + v.body).matchAll(/<svg [^>]*>/g)].map((x) => x[0]);
  assert.ok(svgs.length > 0);
  for (const t of svgs) assert.equal(t, '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">');
});

// ---------- struktur HTML, CSS, token ----------
function cssBlock() {
  const m = grab(/\/\* Task #40 \*\/([\s\S]*?)\/\* \/Task #40 \*\//, 'penanda CSS /* Task #40 */');
  return m[1];
}
function tokens(sel) {
  const m = grab(new RegExp(`\\n${sel.replace(/[[\]"]/g, '\\$&')}\\{([^}]*)\\}`), sel);
  const out = {};
  for (const d of m[1].split(';')) { const i = d.indexOf(':'); if (i > 0) out[d.slice(0, i).trim()] = d.slice(i + 1).trim(); }
  return out;
}
const LIGHT = tokens(':root');
const DARK = { ...LIGHT, ...tokens('[data-theme="dark"]') };

test('token baru persis di :root dan [data-theme="dark"]', () => {
  assert.deepEqual(['--a-on-sev', '--a-bad-bg', '--a-warn-bg', '--a-info-bg', '--a-ok-bg'].map((k) => tokens(':root')[k]), ['#ffffff', '#fff0f5', '#fff6e6', '#f3f2ff', '#edf8f2']);
  assert.deepEqual(['--a-on-sev', '--a-bad-bg', '--a-warn-bg', '--a-info-bg', '--a-ok-bg'].map((k) => tokens('[data-theme="dark"]')[k]), ['#1a1430', '#3a1b3c', '#33263a', '#2a2452', '#16302e']);
});

test('CSS blok Task #40: tanpa literal warna/url/@import/animasi; container query 600px; panel container-type', () => {
  const c = cssBlock();
  assert.ok(c.length > 500);
  assert.ok(!/#[0-9a-f]{3,8}\b/i.test(c), 'literal hex');
  assert.ok(!/\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i.test(c), 'fungsi warna');
  const decl = c.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/[:\s](white|black|red|blue|green|gray|grey|pink|purple|orange|yellow|currentcolor)\s*[;}]/i.test(decl), 'nama warna (transparent boleh: garis kiri butir mockup)');
  assert.ok(!/url\(|@import/i.test(c));
  assert.ok(!/animation|transition|@keyframes/i.test(c));
  assert.match(c, /\.audit\{[^}]*container-type:inline-size/);
  assert.match(c, /@container \(min-width:600px\)\{/);
  assert.match(c, /grid-template-columns:76px minmax\(0,270px\) minmax\(0,1fr\)/);
  assert.match(c, /\.audit :focus-visible\{outline:2\.5px solid var\(--accent-t\);outline-offset:2px;border-radius:6px\}/);
  // summary selebar panel: offset luar 2px terpotong overflow:hidden panel (terlihat di screenshot fokus) → offset dalam
  assert.match(c, /\.audit \.a-more>summary:focus-visible\{outline-offset:-4px\}/);
  // teks panel hanya --ink / --accent-t (warna teks bad/warn/ok/muted/pink dilarang)
  for (const m of c.matchAll(/(?:^|[;{])color:var\((--[a-z-]+)\)/g)) assert.ok(['--ink', '--accent-t', '--a-on-sev'].includes(m[1]), `warna teks ${m[1]}`);
});

test('markup: section#audit-panel di #v-home sebelum #home-body, aria, status live region, hidden awal, tanpa style=', () => {
  const v = grab(/<section class="view" id="v-home">([\s\S]*?)<\/section>\s*\n\s*<section class="view" id="v-chat">/, '#v-home')[1];
  assert.ok(v.indexOf('id="audit-panel"') >= 0 && v.indexOf('id="audit-panel"') < v.indexOf('id="home-body"'));
  const sec = grab(/<section class="audit hidden" id="audit-panel"[^>]*>[\s\S]*?<\/section>/, 'section#audit-panel')[0];
  assert.match(sec, /aria-labelledby="audit-title"/);
  assert.match(sec, /<h2 class="a-title" id="audit-title">Audit anomali<\/h2>/);
  assert.match(sec, /<p class="a-sub" id="audit-status" role="status" aria-live="polite"><\/p>/);
  assert.ok(!/style=/.test(sec));
});

test('banner lama dihapus: tanpa "Anomali di", "Info di PR", banner "Peringatan audit:"; #live-banners tanpa anomali', () => {
  assert.equal(count(html, 'Anomali di '), 0);
  assert.equal(count(html, 'Info di PR'), 0);
  assert.equal(count(html, "'Peringatan audit: '"), 0);
  assert.equal(count(html, '(info, bukan alarm)'), 0);
  const home = grab(/function renderHomeLive\(\) \{[\s\S]*?\n  \}\n/, 'renderHomeLive')[0];
  assert.ok(!/anomalies|warnings/.test(home), 'renderHomeLive tidak lagi merender anomali/peringatan audit');
  const chrome = grab(/function renderModeChrome\(\) \{[\s\S]*?\n  \}\n/, 'renderModeChrome')[0];
  assert.ok(!/anomal|Audit gate|events #/.test(chrome));
  // yang tetap: banner STATUS usang dan peringatan parser di home-body
  assert.ok(home.includes('STATUS usang') && home.includes('Peringatan parser'));
});

test('teks UI persis ada di blok <kjt-audit>', () => {
  const src = grab(/\/\/ <kjt-audit>[^\n]*\n([\s\S]*?)\n\s*\/\/ <\/kjt-audit>/, 'blok')[1];
  for (const t of ["' anomali perlu dinilai Owner'", "'Audit belum lengkap: '", "' peringatan, belum bisa dinyatakan bersih'", "' catatan info, bukan alarm'", "'0 anomali · diperiksa '", "'Menunggu snapshot pertama dari server.'", "'Peringatan audit — bukan pelanggaran'", "'Sebagian riwayat tidak terbaca, jadi audit belum lengkap. Ini bukan bukti anomali.'", "' butir lainnya'", "' peringatan lainnya'", "<summary>Tampilkan '"]) assert.ok(src.includes(t), t);
});

test('details: toggle direkam lewat addEventListener (tanpa ontoggle), render hanya bila tanda tangan berubah', () => {
  const app = grab(/function renderAuditPanel\(\) \{[\s\S]*?\n  \}\n/, 'renderAuditPanel')[0];
  assert.match(app, /audit\.sig/);
  assert.match(app, /textContent !== m\.status/);
  assert.match(html, /\$\('audit-panel'\)\.addEventListener\('toggle', /);
  assert.ok(!/ontoggle/i.test(html));
});

// ---------- kontras (WCAG 2.x) dari token yang terparse ----------
function lum(hex) {
  const v = hex.replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a, b) { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }
const BGS = ['--surface', '--a-bad-bg', '--a-warn-bg', '--a-info-bg', '--a-ok-bg', '--chip'];
test('kontras terhitung: teks ≥ 4,5:1, komponen non-teks ≥ 3:1, terang dan gelap', () => {
  const rows = [];
  for (const [name, T] of [['terang', LIGHT], ['gelap', DARK]]) {
    const r = (fg, bg) => ratio(T[fg], T[bg]);
    for (const bg of BGS) rows.push([name, 'teks', '--ink', bg, r('--ink', bg), 4.5]);
    for (const bg of ['--surface', '--a-info-bg']) rows.push([name, 'teks', '--accent-t', bg, r('--accent-t', bg), 4.5]);
    for (const bg of ['--bad', '--warn', '--ok']) rows.push([name, 'teks', '--a-on-sev', bg, r('--a-on-sev', bg), 4.5]);
    for (const [fg, bg] of [['--bad', '--surface'], ['--warn', '--surface'], ['--ok', '--surface'], ['--accent-t', '--surface'], ['--muted', '--surface'], ['--bad', '--a-bad-bg'], ['--warn', '--a-warn-bg'], ['--accent-t', '--a-info-bg'], ['--ok', '--a-ok-bg'], ['--muted', '--chip'], ['--accent-t', '--a-bad-bg'], ['--accent-t', '--a-warn-bg'], ['--accent-t', '--a-ok-bg'], ['--accent-t', '--chip']]) rows.push([name, 'komponen', fg, bg, r(fg, bg), 3]);
  }
  const bad = rows.filter((x) => x[4] < x[5]);
  if (process.env.KJT_PRINT_CONTRAST) for (const x of rows) console.log(`${x[0]}\t${x[1]}\t${x[2]} pada ${x[3]}\t${x[4].toFixed(2)}:1\t(min ${x[5]})`);
  assert.deepEqual(bad.map((x) => `${x[0]} ${x[2]}/${x[3]} ${x[4].toFixed(2)}`), []);
});

// ---------- CSP + vendor ----------
test('CSP: tetap 3 skrip inline; vendor Sakuga byte-identik (SHA blok utuh a8d758ab…, a606306d…); panel tidak memakai Sakuga', () => {
  const blocks = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  assert.equal(blocks.length, 3);
  const hex = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
  assert.equal(hex(blocks[0]), 'a8d758abb2c7e1dfb5b1fcee9b7a3e12fa05d3b478acc69403d156f70558e987');
  assert.equal(hex(blocks[1]), 'a606306dfe7d692fe96f4698a95e47e491ed206ad4fb52a4c7756d2557867e8b');
  const audit = grab(/\/\/ <kjt-audit>[^\n]*\n([\s\S]*?)\n\s*\/\/ <\/kjt-audit>/, 'blok')[1];
  assert.ok(!/sakuga|SakugaFX|sk-/i.test(audit));
  assert.ok(!/sakuga|class="btn/i.test(cssBlock().replace(/\/\*[\s\S]*?\*\//g, '')));
});
