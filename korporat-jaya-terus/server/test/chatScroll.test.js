'use strict';
// Task #41: kartu chat dengan scroll internal, composer selalu terlihat, posisi awal di pesan terbaru,
// polling tidak melompat saat Owner membaca ke atas. Blok <kjt-chatscroll> diambil dari index.html lalu
// dijalankan di sandbox vm (yang diuji kode asli halaman); sisanya tes struktur HTML/CSS.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const INDEX = path.join(__dirname, '..', '..', 'index.html');
const html = fs.readFileSync(INDEX, 'utf8');

function loadChatScroll(source = html) {
  const m = /\/\/ <kjt-chatscroll>[^\n]*\n([\s\S]*?)\n\s*\/\/ <\/kjt-chatscroll>/.exec(source);
  assert.ok(m, 'blok <kjt-chatscroll> tidak ditemukan di index.html');
  const ctx = vm.createContext({});
  vm.runInContext(`${m[1]}\nthis.KJT_CHATSCROLL = KJT_CHATSCROLL;`, ctx);
  return ctx.KJT_CHATSCROLL;
}
const C = loadChatScroll();
const base = { key: 'live:umum', prevKey: 'live:umum', wasAtBottom: false, n: 10, prevN: 10, pending: false, topOnOpen: false };
const decide = (o) => ({ ...C.decide({ ...base, ...o }) });

test('chatscroll: channel baru dibuka (mode top) → langsung ke pesan terbaru (bawah), bukan pesan paling awal', () => {
  assert.deepEqual(decide({ mode: 'top', prevKey: null }), { to: 'bottom', newMsg: false });
  assert.deepEqual(decide({ mode: 'top', key: 'demo:umum', prevKey: 'demo:umum' }), { to: 'bottom', newMsg: false });
  assert.deepEqual(decide({ mode: 'top', key: 'live:task-41', prevKey: 'live:umum' }), { to: 'bottom', newMsg: false });
  // Arsip (daftar kartu, bukan percakapan) tetap dibuka dari atas
  assert.deepEqual(decide({ mode: 'top', key: 'live:arsip', topOnOpen: true }), { to: 'top', newMsg: false });
});

test('chatscroll: Owner baru mengirim (mode bottom) → ke bawah, penanda disembunyikan', () => {
  assert.deepEqual(decide({ mode: 'bottom', pending: true, n: 12 }), { to: 'bottom', newMsg: false });
});

test('chatscroll: polling (mode keep) saat Owner di bawah → ikut turun', () => {
  assert.deepEqual(decide({ mode: 'keep', wasAtBottom: true, n: 11 }), { to: 'bottom', newMsg: false });
});

test('chatscroll: polling saat Owner membaca ke atas → posisi tetap; pesan baru → penanda, tanpa pesan baru → tanpa penanda', () => {
  assert.deepEqual(decide({ mode: 'keep', n: 12 }), { to: 'keep', newMsg: true });
  assert.deepEqual(decide({ mode: 'keep', n: 10 }), { to: 'keep', newMsg: false });
  assert.deepEqual(decide({ mode: 'keep', n: 9 }), { to: 'keep', newMsg: false });
  // penanda yang sudah tampil bertahan pada polling berikutnya sampai Owner turun ke bawah
  assert.deepEqual(decide({ mode: 'keep', n: 12, prevN: 12, pending: true }), { to: 'keep', newMsg: true });
});

test('chatscroll: render keep tetapi channel berganti (mis. Task ditutup → kembali ke #umum) → diperlakukan sebagai buka baru', () => {
  assert.deepEqual(decide({ mode: 'keep', key: 'live:umum', prevKey: 'live:task-41', n: 30 }), { to: 'bottom', newMsg: false });
  assert.deepEqual(decide({ mode: 'keep', key: 'live:arsip', prevKey: 'live:umum', topOnOpen: true }), { to: 'top', newMsg: false });
});

test('chatscroll: atBottom memakai ambang NEAR piksel; elemen tanpa isi berlebih dianggap di bawah', () => {
  assert.equal(typeof C.NEAR, 'number');
  assert.ok(C.NEAR > 0 && C.NEAR <= 80);
  assert.equal(C.atBottom({ scrollHeight: 1000, scrollTop: 600, clientHeight: 400 }), true);
  assert.equal(C.atBottom({ scrollHeight: 1000, scrollTop: 600 - C.NEAR, clientHeight: 400 }), true);
  assert.equal(C.atBottom({ scrollHeight: 1000, scrollTop: 600 - C.NEAR - 1, clientHeight: 400 }), false);
  assert.equal(C.atBottom({ scrollHeight: 300, scrollTop: 0, clientHeight: 400 }), true);
  assert.equal(C.atBottom(null), true);
});

test('struktur: #msgs adalah kartu chat di dalam #chat-wrap bersama penanda pesan baru; composer sesudahnya di #v-chat', () => {
  const sec = /<section class="view" id="v-chat">([\s\S]*?)<\/section>/.exec(html);
  assert.ok(sec, 'section #v-chat tidak ditemukan');
  const s = sec[1];
  assert.match(s, /<div class="chat-wrap" id="chat-wrap">\s*<div class="scroll chat-card" id="msgs"[^>]*><\/div>\s*<button class="btn chat-new hidden" type="button" id="chat-new"[^>]*>[^<]+<\/button>\s*<\/div>/);
  const order = ['id="tabs"', 'id="chat-wrap"', 'id="kjt-prefill"', 'id="composer"'].map((x) => s.indexOf(x));
  assert.ok(order.every((i) => i >= 0), 'elemen chat hilang');
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'urutan tabs → kartu chat → pratinjau → composer berubah');
  // bukan live region: polling mengganti innerHTML, live region akan membacakan ulang seluruh riwayat
  assert.ok(!/id="msgs"[^>]*(role="log"|aria-live)/.test(s), 'kartu chat tidak boleh live region');
});

function styleBlock() {
  const m = /<style>([\s\S]*?)<\/style>/.exec(html);
  assert.ok(m);
  return m[1];
}
function task41Css() {
  const m = /\/\* Task #41[^*]*\*\/([\s\S]*?)\/\* \/Task #41 \*\//g;
  const parts = [...styleBlock().matchAll(m)].map((x) => x[1]);
  assert.ok(parts.length >= 2, 'blok CSS Task #41 (umum + media HP/tablet) tidak ditemukan');
  return parts;
}

test('CSS: kartu chat scroll internal di semua lebar; di ≤1100px tidak ikut overflow:visible dan composer sticky di bawah', () => {
  const [common, ...media] = task41Css();
  assert.match(common, /\.chat-card\{[^}]*overflow-y:auto/);
  assert.match(common, /\.chat-card\{[^}]*overscroll-behavior:contain/);
  assert.match(common, /\.chat-card\{[^}]*border:[^;]*var\(--line\)/);
  const narrow = media.join('\n');
  assert.match(narrow, /\.scroll\.chat-card\{[^}]*overflow-y:auto/, 'di ≤1100px .scroll dibuat overflow:visible; kartu chat wajib tetap scroll internal');
  assert.match(narrow, /\.chat-card\{[^}]*height:6\ddvh/, 'tinggi cadangan kartu chat di HP harus ±60–70dvh');
  assert.match(narrow, /\.composer\{[^}]*position:sticky[^}]*bottom:0/);
  // aturan Task #41 harus berada di dalam @media (max-width:1100px), sesudah aturan .scroll{overflow:visible}
  const css = styleBlock();
  const mq = css.indexOf('@media (max-width:1100px)');
  const vis = css.indexOf('.scroll{overflow:visible}', mq);
  const fix = css.indexOf('.scroll.chat-card{', mq);
  assert.ok(mq >= 0 && vis > mq && fix > vis, 'override kartu chat harus sesudah .scroll{overflow:visible} di media ≤1100px');
});

test('CSS: blok Task #41 hanya memakai token var(--…) — tanpa literal warna di luar :root', () => {
  for (const part of task41Css()) {
    assert.ok(!/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(part), 'ada literal warna di blok CSS Task #41');
    assert.ok(!/url\(|@import|https?:/i.test(part), 'ada sumber eksternal di blok CSS Task #41');
  }
});

test('JS: render chat demo dan live memakai placeChat (bukan scrollTop=0 saat dibuka) dan balasan demo tidak memaksa lompat', () => {
  assert.equal((html.match(/ placeChat\(box, before, scroll, (false|live\.ch === .arsip.)\);/g) || []).length, 2, 'renderChat dan renderChatLive harus memakai placeChat');
  assert.equal((html.match(/box\.scrollTop = 0/g) || []).length, 1, 'scrollTop=0 hanya boleh satu kali (Arsip, di placeChat)');
  const place = /\n  function placeChat\([\s\S]*?\n  \}\n/.exec(html);
  assert.ok(place && place[0].includes('box.scrollTop = 0'), 'scrollTop=0 harus berada di placeChat');
  assert.ok(!/state\.ch === ch\) renderAll\('bottom'\)/.test(html), 'balasan tertunda demo tidak boleh memaksa scroll ke bawah saat Owner membaca ke atas');
  assert.match(html, /addEventListener\('resize'/);
});
