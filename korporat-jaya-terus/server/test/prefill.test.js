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
