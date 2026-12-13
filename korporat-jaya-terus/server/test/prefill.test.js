'use strict';
// Task #36 (mode e, D-16): pembangun URL pra-isi Issue di index.html + composer live aktif.
// Blok <kjt-prefill> diambil dari index.html yang disajikan lalu dijalankan di sandbox vm: yang diuji kode asli halaman.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const INDEX = path.join(__dirname, '..', '..', 'index.html');
const html = fs.readFileSync(INDEX, 'utf8');
const SEATS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'seats.json'), 'utf8')).seats;
const REPO = 'pandarighi/muse-campus-pilot';

function loadPrefill(source = html) {
  const m = /\/\/ <kjt-prefill>[^\n]*\n([\s\S]*?)\n\s*\/\/ <\/kjt-prefill>/.exec(source);
  assert.ok(m, 'blok <kjt-prefill> tidak ditemukan di index.html');
  const ctx = vm.createContext({ encodeURIComponent });
  vm.runInContext(`${m[1]}\nthis.KJT_PREFILL = KJT_PREFILL;`, ctx);
  return ctx.KJT_PREFILL;
}
const P = loadPrefill();
const build = (text, opts = {}) => P.build(text, { repo: REPO, seats: SEATS, ...opts });
const params = (url) => new URL(url).searchParams;

test('prefill: URL ke issues/new repo dengan judul, badan berawalan [KJT], label usulan,sumber:kjt', () => {
  const r = build('Perbaiki tombol login di form proyek');
  assert.equal(r.ok, true);
  assert.ok(r.url.startsWith(`https://github.com/${REPO}/issues/new?title=`));
  const q = params(r.url);
  assert.equal(q.get('title'), 'Perbaiki tombol login di form proyek');
  assert.equal(q.get('labels'), 'usulan,sumber:kjt');
  assert.equal(q.get('body').split('\n')[0], '[KJT] Usulan dari halaman KJT (mode tautan pra-isi)');
  assert.equal(q.get('body'), '[KJT] Usulan dari halaman KJT (mode tautan pra-isi)\n\nPerbaiki tombol login di form proyek');
  assert.equal(r.peran, null);
  assert.deepEqual([...q.keys()], ['title', 'body', 'labels']);
  assert.ok(P.isPrefillUrl(r.url));
});

test('prefill: mention kursi dikenali → baris Peran: memakai peran[] kursi (bukan nama kursi); bisa dipetakan model', () => {
  const { extractField, seatForPeran } = require('../src/model');
  const { parseSeats } = require('../src/parsers');
  const seats = parseSeats(fs.readFileSync(path.join(__dirname, '..', '..', 'seats.json'), 'utf8')).seats;
  for (const s of SEATS) {
    const r = build(`@${s.name.toLowerCase()} kerjakan sesuatu`);
    assert.equal(r.peran, s.peran.join(', '), s.name);
    assert.equal(r.seatName, s.name);
    const body = params(r.url).get('body');
    assert.match(body, new RegExp(`\\n\\nPeran: ${s.peran.join(', ')}\\n\\n`));
    assert.equal(seatForPeran(seats, extractField(body, 'Peran')).seat.id, s.id, `pemetaan §2.1 kursi ${s.name}`);
  }
  const tuti = build('@Tuti bikin endpoint');
  assert.equal(params(tuti.url).get('body').split('\n')[2], 'Peran: Backend, Frontend, DB, DevOps');
});

test('prefill: mention tak dikenal atau tanpa mention → tanpa baris Peran', () => {
  const r = build('@Astronot tolong cek');
  assert.equal(r.ok, true);
  assert.equal(r.mention, 'Astronot');
  assert.equal(r.peran, null);
  assert.ok(!/Peran:/.test(params(r.url).get('body')));
  assert.equal(build('tanpa mention').mention, null);
  assert.equal(build('@Tuti x', { seats: undefined }).peran, null); // snapshot belum ada kursi
});

test('prefill: @mention dinetralkan jadi kode agar GitHub tidak me-mention akun asli', () => {
  const r = build('@Tuti minta @Ujang review, kirim ke a@b.com');
  const q = params(r.url);
  assert.equal(q.get('body').split('\n').pop(), '`@Tuti` minta `@Ujang` review, kirim ke a@b.com');
  assert.equal(q.get('title'), '`@Tuti` minta `@Ujang` review, kirim ke a@b.com');
  assert.ok(!/(^|[^`\w])@[A-Za-z]/.test(q.get('body').replace(/`@[A-Za-z0-9-]+`/g, '')));
});

test('prefill: encoding judul/badan/label aman untuk karakter khusus dan non-ASCII (round-trip utuh)', () => {
  const nasty = 'Cek & ganti #12 ?a=b&labels=gate 100% "kutip" \'apos\' <script>alert(1)</script> é ü 日本 😀 + spasi';
  const r = build(nasty);
  assert.equal(r.ok, true);
  const q = params(r.url);
  assert.deepEqual([...q.keys()], ['title', 'body', 'labels']); // tidak ada parameter sisipan (mis. labels=gate)
  assert.equal(q.get('labels'), 'usulan,sumber:kjt');
  assert.ok(q.get('body').endsWith(nasty));
  assert.ok(!/[\s"<>]/.test(r.url), 'URL tidak boleh memuat spasi/kutip/kurung sudut mentah');
});

test('prefill: judul dari baris pertama, dipotong wajar ≤ 80 karakter; badan tetap utuh', () => {
  const long = 'Kata '.repeat(40).trim();
  const r = build(long);
  assert.ok(r.title.length <= P.TITLE_MAX, r.title.length);
  assert.ok(r.title.endsWith('…'));
  assert.ok(!/\s…$/.test(r.title));
  assert.ok(params(r.url).get('body').endsWith(long));
  assert.equal(build('Baris satu\nbaris dua').title, 'Baris satu');
  assert.equal(build('  \n\n  judul   dengan   spasi  ').title, 'judul dengan spasi');
});

test('prefill: teks kosong atau repo tidak sah → tidak ada URL', () => {
  for (const t of ['', '   ', '\n\t', null, undefined]) {
    const r = build(t);
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'kosong');
    assert.equal(r.url, null);
  }
  for (const repo of [undefined, null, '', 'evil.com/x/y', 'a/b?x=1', 'https://github.com/a/b', 'a b/c', '../a']) {
    const r = build('isi', { repo });
    assert.equal(r.ok, false, String(repo));
    assert.equal(r.reason, 'repo');
    assert.equal(r.url, null);
  }
  assert.equal(P.isPrefillUrl('https://evil.example/issues/new?title=x'), false);
  assert.equal(P.isPrefillUrl('https://github.com.evil.example/a/b/issues/new?title=x'), false);
  assert.equal(P.isPrefillUrl(`https://github.com/${REPO}/issues/new?title=` + 'a'.repeat(P.MAX_URL)), false);
});

// DoD 3: batas panjang. Batas 6.000 karakter URL dipilih dari uji nyata terhadap github.com (bukti-tes-task36.txt).
test('prefill DoD 3: isi terpanjang yang muat terkirim utuh; satu karakter lebih → ditolak jelas, tanpa URL terpotong', () => {
  assert.equal(P.MAX_URL, 6000);
  let lo = 1, hi = 10000;
  while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (build('a'.repeat(m)).ok) lo = m; else hi = m - 1; }
  const max = build('a'.repeat(lo));
  assert.equal(max.ok, true);
  assert.ok(max.urlLength <= 6000 && max.urlLength > 5990, String(max.urlLength));
  assert.equal(params(max.url).get('body').split('\n\n').pop(), 'a'.repeat(lo), 'isi terpanjang harus utuh di badan');
  const over = build('a'.repeat(lo + 1));
  assert.equal(over.ok, false);
  assert.equal(over.over, true);
  assert.equal(over.reason, 'panjang');
  assert.equal(over.url, null);
  assert.ok(over.urlLength > 6000);
  assert.equal(over.excess, over.urlLength - 6000);
  assert.ok(over.body.endsWith('a'.repeat(lo + 1)), 'badan untuk disalin tetap utuh');
});

test('prefill DoD 3: non-ASCII dihitung sesudah encoding (é = 6 karakter URL)', () => {
  const r = build('é'.repeat(1500));
  assert.equal(r.over, true);
  assert.ok(r.urlLength >= 1500 * 6, String(r.urlLength)); // 1.500 huruf → ≥ 9.000 karakter URL di badan saja
  const ok = build('é'.repeat(400));
  assert.equal(ok.ok, true);
  assert.ok(params(ok.url).get('body').endsWith('é'.repeat(400)));
});

test('composer live aktif: tidak lagi dinonaktifkan; Kirim membangun pratinjau, membuka tab lewat window.open noopener', () => {
  assert.ok(!/\$\('composer-input'\)\.disabled\s*=\s*on/.test(html), 'composer tidak boleh dinonaktifkan di mode live');
  assert.ok(!/\$\('composer-send'\)\.disabled\s*=\s*on/.test(html));
  assert.ok(html.includes("$('composer-input').disabled = false;"));
  assert.ok(/if \(isLive\(\)\) \{ prefillFromComposer\(\); return; \}/.test(html), 'submit live memanggil prefillFromComposer');
  assert.ok(html.includes("window.open(p.res.url, '_blank', 'noopener,noreferrer')"));
  assert.equal((html.match(/window\.open\(/g) || []).length, 1, 'hanya satu titik pembuka tab');
  assert.ok(/if \(!reopen && p\.opened\) return;/.test(html), 'Kirim kedua tidak membuka tab kedua');
  assert.ok(/Date\.now\(\) - p\.openedAt < REOPEN_GUARD_MS/.test(html), 'klik ganda tidak jatuh ke Buka ulang');
  assert.ok(!/body:has\(#composer-input:disabled\)/.test(html), 'indikator Live tidak lagi bergantung pada composer nonaktif');
  // demo tidak berubah: sendMessage + mention + kosongkan input tetap
  assert.ok(/sendMessage\(inp\.value\);\n\s*inp\.value = '';/.test(html));
  // tidak ada form yang dikirim ke luar
  assert.ok(!/<form[^>]*\baction=/i.test(html));
  assert.ok(!/\.submit\(\)/.test(html));
});

test('halaman menyatakan peringatan sebelum tautan dibuka (DoD 2) dan pesan batas (DoD 3)', () => {
  for (const s of ['akan PUBLIK di GitHub', 'tekan Submit dari akun Owner', 'wajib label <b>mulai</b> dari Owner sebelum dikerjakan (D-16)',
    'Isi terlalu panjang untuk tautan pra-isi', 'Teks tetap di kolom tulis', 'halaman ini tidak tahu apakah Issue sudah dibuat',
    'Ini membuat Issue BARU, bukan komentar']) assert.ok(html.includes(s), s);
});

// Uji mutasi ringan: blok pembangun yang dirusak harus tertangkap oleh pemeriksaan di atas.
test('mutasi: perusakan blok pra-isi terdeteksi', () => {
  const mutate = (from, to) => { assert.ok(html.includes(from), from); return loadPrefill(html.replace(from, to)); };
  const noLimit = mutate('if (r.urlLength > MAX_URL)', 'if (false)');
  assert.equal(noLimit.build('a'.repeat(9000), { repo: REPO }).ok, true); // tanpa batas, isi panjang lolos → tes DoD 3 akan gagal
  const noEnc = mutate("'&body=' + encodeURIComponent(r.body)", "'&body=' + r.body");
  assert.notDeepEqual([...params(noEnc.build('x&labels=gate', { repo: REPO }).url).keys()], ['title', 'body', 'labels']);
  const noHeader = mutate("r.body = HEADER + '\\n\\n'", "r.body = ''");
  assert.ok(!params(noHeader.build('x', { repo: REPO }).url).get('body').startsWith('[KJT]'));
  const noRepoCheck = mutate("if (typeof opts.repo !== 'string' || !REPO_RE.test(opts.repo))", 'if (false)');
  assert.equal(noRepoCheck.build('x', { repo: 'evil.com/a/b' }).ok, true);
});

// ===== Rework 1 Task #36 (review PR #37 head 2c42da1) =====
// N-1: judul dipotong per code point; build() yang melempar ditangkap di UI dengan pesan, teks tetap di composer.
const noLoneSurrogate = (s) => !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);
test('rework N-1: emoji di batas potong judul tidak terbelah (pemicu reviewer 1 dan 2)', () => {
  for (const t of ['a'.repeat(78) + '😀 sisa', '🔥'.repeat(60), '🔥'.repeat(100), 'kata '.repeat(15) + '👨‍👩‍👧 keluarga ' + '😀'.repeat(20)]) {
    let r;
    assert.doesNotThrow(() => { r = build(t); }, t.slice(0, 10));
    assert.equal(r.ok, true, t.slice(0, 10));
    assert.ok(noLoneSurrogate(r.title), 'judul tanpa surrogate tunggal');
    assert.ok(Array.from(r.title).length <= P.TITLE_MAX, `${Array.from(r.title).length} code point`);
    assert.ok(params(r.url).get('body').endsWith(t), 'badan utuh');
  }
  const r1 = build('a'.repeat(78) + '😀 sisa');
  assert.equal(r1.title, 'a'.repeat(78) + '😀…'); // dipotong per code point: 79 code point + …
  assert.equal(build('🔥'.repeat(60)).title, '🔥'.repeat(60)); // 60 code point ≤ 80: tidak dipotong
  assert.equal(build('🔥'.repeat(100)).title, '🔥'.repeat(79) + '…');
});

test('rework N-1: surrogate tunggal (pemicu reviewer 3) → build() melempar, UI menangkap dan memberi pesan', () => {
  assert.throws(() => build('x \uD83D y'), URIError);
  const m = /function prefillFromComposer\(\) \{[\s\S]*?\n {2}\}\n/.exec(html);
  assert.ok(m, 'prefillFromComposer ada');
  const fn = m[0];
  assert.ok(/try \{\s*res = KJT_PREFILL\.build\(/.test(fn), 'build() dibungkus try');
  assert.ok(/catch \(err\) \{[\s\S]*toast\('Tautan GitHub tidak bisa dibuat dari teks ini[^']*Teks tetap di kolom tulis[^']*', 'bad'\);\s*return;/.test(fn), 'catch memberi toast lalu berhenti');
  assert.ok(!/catch \(err\) \{[^}]*composer-input'\)\.value\s*=/.test(fn), 'catch tidak mengosongkan composer');
});

// N-2: mention di dalam code span dibiarkan (sudah tidak hidup); backtick tanpa pasangan di-escape.
const lastLine = (t) => params(build(t).url).get('body').split('\n').pop();
test('rework N-2: mention di dalam code span tidak dibungkus ulang (pemicu reviewer)', () => {
  assert.equal(lastLine('tolong `cek @Tuti` dulu'), 'tolong `cek @Tuti` dulu');
  assert.equal(lastLine('buka `@Tuti` sekarang'), 'buka `@Tuti` sekarang');
  assert.equal(lastLine('``kode @Tuti``'), '``kode @Tuti``'); // backtick ganda
  assert.equal(lastLine('``a ` @Tuti`` lalu @Ujang'), '``a ` @Tuti`` lalu `@Ujang`'); // backtick tunggal di dalam span ganda
  assert.equal(lastLine('`a` @Tuti `b`'), '`a` `@Tuti` `b`');
});

test('rework N-2: code span belum tertutup / backtick tanpa pasangan di-escape, mention di luar tetap dinetralkan', () => {
  assert.equal(lastLine('`belum tutup @Tuti'), '\\`belum tutup `@Tuti`');
  assert.equal(lastLine('``x` @Tuti'), '\\`\\`x\\` `@Tuti`'); // deretan beda panjang tidak berpasangan
  assert.equal(lastLine('\\`@Tuti\\`'), '\\` `@Tuti`\\`'); // backtick yang sudah di-escape tetap literal
  assert.equal(lastLine('\\@Tuti'), '\\ `@Tuti`'); // \@ tetap tampil @: dibungkus, dan backslash tidak boleh meng-escape pembuka
});

test('rework N-2: pembungkus tidak menempel ke backtick lain; bentuk yang sudah benar tidak berubah', () => {
  assert.equal(lastLine('`a`@Tuti'), '`a` `@Tuti`');
  assert.equal(lastLine('@Tuti`b`'), '`@Tuti` `b`');
  assert.equal(lastLine('(@Tuti) *@Ujang* @org/team a@b.com'), '(`@Tuti`) *`@Ujang`* `@org`/team a@b.com');
  assert.equal(lastLine('@Tuti di awal'), '`@Tuti` di awal');
  assert.equal(build('tolong `cek @Tuti` dulu').title, 'tolong `cek @Tuti` dulu');
});

// Pemeriksa sendiri (aturan code span CommonMark, versi ringkas) untuk memastikan tidak ada @nama hidup di luar code span.
// Rework 2: pemeriksa dibuat lebih ketat (konservatif): pasangan backtick hanya dalam satu baris (code span tidak melintasi
// blok, B-1) dan '_' dihitung sebagai batas sebelum @ (emphasis _@x_, N-9). Lebih ketat = boleh salah curiga, tidak boleh lolos.
function liveMentions(md) {
  return String(md).split('\n').flatMap(liveMentionsLine);
}
function liveMentionsLine(md) {
  const found = [];
  let i = 0, text = '';
  const scan = () => { const re = /(^|[^A-Za-z0-9])@([A-Za-z0-9][A-Za-z0-9-]*)/g; let m; while ((m = re.exec(text))) found.push(m[2]); text = ''; };
  while (i < md.length) {
    // Escape CommonMark hanya untuk tanda baca ASCII; karakter yang di-escape tetap teks biasa (\@x tetap tampil @x).
    if (md[i] === '\\' && /[!-/:-@[-`{-~]/.test(md[i + 1] || '')) { text += md[i + 1] === '`' ? '!' : md[i + 1]; i += 2; continue; }
    if (md[i] !== '`') { text += md[i]; i++; continue; }
    let n = 1; while (md[i + n] === '`') n++;
    let j = i + n, close = -1;
    while (j < md.length) { if (md[j] !== '`') { j++; continue; } let k = 1; while (md[j + k] === '`') k++; if (k === n) { close = j; break; } j += k; }
    if (close < 0) { text += ' '.repeat(n); i += n; continue; }
    text += ' '; scan(); i = close + n;
  }
  scan();
  return found;
}
test('rework N-2: acak 3.000 masukan berbacktick → tidak ada mention hidup di badan maupun judul', () => {
  let seed = 36;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  const parts = ['`', '``', '```', '@Tuti', '@Ujang', ' ', 'a', '\\', '\\\\', '(', '*', 'x@y', '@org/team', '😀', '@'];
  assert.deepEqual(liveMentions('tolong `cek `@Tuti`` dulu'), ['Tuti']); // pemeriksa menangkap pola bocor lama
  assert.deepEqual(liveMentions('\\`@Tuti`'), ['Tuti']); // dan pola backslash + pembungkus
  for (let n = 0; n < 3000; n++) {
    let t = ''; const len = 1 + rnd(12);
    for (let k = 0; k < len; k++) t += parts[rnd(parts.length)];
    if (!t.trim()) continue;
    const r = build(t);
    const body = params(r.url).get('body').split('\n\n').pop();
    assert.deepEqual(liveMentions(body), [], JSON.stringify(t));
    assert.deepEqual(liveMentions(r.title.replace(/…$/, '')), [], 'judul ' + JSON.stringify(t));
  }
});

// ===== Rework 2 Task #36 (review ulang PR #37 head 8c25e53: B-1 blocking, N-9, pengunci toast N-1) =====
const afterHeader = (t) => { const b = params(build(t).url).get('body'); return b.slice(b.indexOf('\n\n') + 2).replace(/^Peran: [^\n]*\n\n/, ''); };
test('rework 2 B-1: backtick tidak dipasangkan lintas baris/blok (tiga kasus reviewer)', () => {
  // 1. paragraf dipisah baris kosong
  assert.equal(afterHeader('a `x\n\n@Tuti\n\ny` b'), 'a \\`x\n\n`@Tuti`\n\ny\\` b');
  // 2. tiga butir daftar
  assert.equal(afterHeader('- satu `x\n- @Tuti\n- dua` z'), '- satu \\`x\n- `@Tuti`\n- dua\\` z');
  // 3. heading di tengah
  assert.equal(afterHeader('`a\n# @Tuti\nb`'), '\\`a\n# `@Tuti`\nb\\`');
  for (const t of ['a `x\n\n@Tuti\n\ny` b', '- satu `x\n- @Tuti\n- dua` z', '`a\n# @Tuti\nb`']) assert.deepEqual(liveMentions(afterHeader(t)), [], JSON.stringify(t));
  // pemeriksa menangkap keluaran bocor 8c25e53 (pasangan lintas blok dibiarkan apa adanya)
  assert.deepEqual(liveMentions('a `x\n\n@Tuti\n\ny` b'), ['Tuti']);
  assert.deepEqual(liveMentions('- satu `x\n- @Tuti\n- dua` z'), ['Tuti']);
  assert.deepEqual(liveMentions('`a\n# @Tuti\nb`'), ['Tuti']);
  // code span dalam satu baris tetap dilewati (N-2 tidak mundur)
  assert.equal(afterHeader('baris 1\ntolong `cek @Tuti` dulu'), 'baris 1\ntolong `cek @Tuti` dulu');
});

test('rework 2 N-9: _@nama_ dan __@nama__ (emphasis) dibungkus; email a@b dan a_b tetap', () => {
  assert.equal(lastLine('_@Tuti_'), '_`@Tuti`_');
  assert.equal(lastLine('__@Tuti__'), '__`@Tuti`__');
  assert.equal(lastLine('lihat _@Ujang_ dan __@Tuti__ ya'), 'lihat _`@Ujang`_ dan __`@Tuti`__ ya');
  assert.equal(lastLine('a@b.com x1@y'), 'a@b.com x1@y');
  assert.equal(build('_@Tuti_ judul').title, '_`@Tuti`_ judul');
  assert.deepEqual(liveMentions('_@Tuti_'), ['Tuti']); // pemeriksa menangkap bentuk bocor lama
});

test('rework 2: acak 3.000 masukan multi-baris (daftar, heading, kutipan, kode, _ dan __) → tidak ada mention hidup', () => {
  let seed = 362;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  const parts = ['`', '``', '```', '@Tuti', '@Ujang', ' ', 'a', '\\', '(', '*', '_', '__', 'x@y', '😀', '@', '\n', '\n\n', '\n- ', '\n# ', '\n> ', '\n    ', '\n1. '];
  for (let n = 0; n < 3000; n++) {
    let t = ''; const len = 1 + rnd(14);
    for (let k = 0; k < len; k++) t += parts[rnd(parts.length)];
    if (!t.trim()) continue;
    assert.deepEqual(liveMentions(afterHeader(t)), [], JSON.stringify(t));
    assert.deepEqual(liveMentions(build(t).title.replace(/…$/, '')), [], 'judul ' + JSON.stringify(t));
  }
});

// Pengunci perilaku N-1: prefillFromComposer ASLI dijalankan di vm dengan stub DOM; bila try/catch atau toast hilang, tes gagal.
function runPrefillFromComposer(value) {
  const m = /\n {2}function prefillFromComposer\(\) \{[\s\S]*?\n {2}\}\n/.exec(html);
  assert.ok(m, 'prefillFromComposer ditemukan');
  const input = { value };
  const ctx = vm.createContext({
    KJT_PREFILL: P, toasts: [], renders: 0,
    live: { snap: { repo: REPO, seats: SEATS }, ch: 'umum', prefill: { stale: true } },
    $: (id) => { assert.equal(id, 'composer-input'); return input; },
  });
  vm.runInContext('function toast(msg, kind) { toasts.push([kind, msg]); }\nfunction renderPrefill() { renders++; }\nfunction hhmm() { return "00.00"; }\n' + m[0], ctx);
  let threw = null;
  try { vm.runInContext('prefillFromComposer()', ctx); } catch (e) { threw = e; }
  return { threw, toasts: ctx.toasts, prefill: ctx.live.prefill, renders: ctx.renders, value: input.value };
}
test('rework 2 N-1 pengunci: teks rusak → tidak melempar, toast "bad", pratinjau dibuang, composer utuh', () => {
  for (const bad of ['x \uD83D y', '\uDC00', 'judul\uD800']) {
    const r = runPrefillFromComposer(bad);
    assert.equal(r.threw, null, 'prefillFromComposer tidak boleh melempar');
    assert.equal(r.toasts.length, 1);
    assert.equal(r.toasts[0][0], 'bad');
    assert.match(r.toasts[0][1], /Tautan GitHub tidak bisa dibuat dari teks ini.*Teks tetap di kolom tulis/);
    assert.equal(r.prefill, null);
    assert.ok(r.renders >= 1);
    assert.equal(r.value, bad);
  }
  const ok = runPrefillFromComposer('a'.repeat(78) + '😀 sisa');
  assert.equal(ok.threw, null);
  assert.deepEqual(ok.toasts, []);
  assert.equal(ok.prefill.res.ok, true);
});
