# DESIGN — Panel audit anomali (Home mode live KJT)

| Butir | Isi |
|---|---|
| Versi | 1.0 · 17 Des 2026 |
| Task | #40 pilot peran desain · gate:2 · risiko MEDIUM |
| Penulis | Cecep (Visual, Opus 5.5) |
| Mockup sumber | **Mockup B** (Cecep), file HTML 29.564 byte. SHA-256 file mockup: `80363e2dfdf0d93fa7008c5f69e756d0a73a6104d66a0a5a0dcab1b0b3bfc01f` (dicocokkan Muse 17 Des 2026, §0 cocok) |
| Keputusan Owner | Owner memilih **Mockup B secara buta** pada 15 Des 2026 |
| Basis kode | `main` `f65c37b` — `korporat-jaya-terus/index.html` (202.635 byte, SHA-256 `3a7448ac9d4ddfa9d7f068463deee820335eda1b97ecf7c2bde076ec9f8b220e`), `server/src/model.js`, `server/src/fetcher.js` |
| Sifat dokumen | Kontrak implementasi. **Bukan desain ulang.** Bila tampilan file mockup B berbeda dari dokumen ini, lihat §0 |

## 0. Gerbang sebelum implementasi

Dokumen ini ditulis dari catatan desain mockup B, karena file mockup tidak tersedia di sesi ini. Sebelum Tuti mulai, Muse mencocokkan §5 (teks), §4 (bentuk) dan nilai bertanda **[mockup]** dengan file mockup B (29.564 byte).

- Bila cocok: catat "§0 cocok" + SHA-256 mockup di PR.
- Bila beda: file mockup B yang berlaku untuk tampilan. Cecep merevisi DESIGN.md (versi 1.1) **sebelum** Tuti mulai. Tuti tidak menebak dan tidak mengubah diam-diam.

Nilai **[mockup]** (disalin persis dari file mockup, tidak ditentukan di sini): path SVG kelima ikon, padding/jarak, ukuran huruf, lebar kolom meta desktop, ambang container query.

## 1. Lingkup

**Diganti** (di `renderHomeLive()`, `index.html` baris ±2016–2026 di `f65c37b`):
- loop `(s.anomalies || []).forEach(...)` yang membuat satu `.banner` per anomali (termasuk banner info A-7 dengan atribut `style=` inline);
- banner `Peringatan audit: …` (gabungan ` · `).

**Tetap, tidak berubah:**
- `#live-banners` (`aria-live="polite"`): galat server, "GitHub tidak terjangkau", batas pemakaian Claude.
- Banner "STATUS usang" dan "Peringatan parser" di Home: tetap seperti sekarang, posisinya **di bawah** panel audit (panel ada di puncak Home).
- Tag anomali di kartu Task (`taskCard`) — di luar lingkup, kecuali Owner memilih opsi P-1(b).
- Mode demo: panel tidak tampil.

**Hasil:** satu panel audit di puncak Home mode live yang menggabungkan anomali (`snapshot.anomalies[]`) dan peringatan audit (`snapshot.warnings[]` yang lolos filter §3.4). Kepala panel **selalu** tampil, termasuk saat bersih dan sebelum snapshot pertama.

## 2. Batas teknis (untuk Tuti)

| # | Batas |
|---|---|
| T-1 | UI hanya di satu file `korporat-jaya-terus/index.html`. Tes baru boleh di `korporat-jaya-terus/server/test/` (preseden Task #41). Server tidak diubah |
| T-2 | CSP: `script-src` hanya hash (dihitung `buildIndex`). Tetap **tiga** blok `<script>` inline. Tanpa handler inline `on…=`, tanpa `style=` di markup panel. Listener `toggle` untuk `<details>` via `addEventListener` di skrip aplikasi |
| T-3 | Font sistem (mewarisi `body`). Tanpa CDN, tanpa dependensi, tanpa `url()`/`@import` |
| T-4 | Warna hanya lewat `var(--…)`. Semua literal warna hanya di `:root{…}` dan `[data-theme="dark"]{…}`. CSS panel dibungkus penanda `/* Task #40 … */` … `/* /Task #40 */` |
| T-5 | Vendor Sakuga (blok skrip 0 dan 1) byte-identik. Sakuga **tidak dipakai** di panel (tanpa `data-tip`, tanpa komponen `sk-`) |
| T-6 | Teks dari server (`text`, `rule`, `severity`, isi `warnings`) selalu lewat `esc()`. Angka lewat `num()`. Tautan lewat `ghLink()`/`ghUrl()` (hanya `https://github.com/…`) |
| T-7 | Tanpa animasi/transisi di panel. Aturan global `prefers-reduced-motion` yang sudah ada tetap |
| T-8 | Tingkat tidak boleh dibedakan dengan warna saja: setiap tingkat punya ikon **dan** teks lencana **dan** gaya garis berbeda |
| T-9 | UI berbahasa Indonesia |
| T-10 | Polling 60 detik (`LIVE_POLL_MS`) tidak boleh menutup `<details>` yang dibuka, memindahkan fokus, atau mengumumkan ulang status yang sama (§7) |

## 3. Data dan aturan

### 3.1 Sumber
- `snapshot.anomalies[]`: `{ rule, number, text, severity, kind?, task? }`. Server (`model.js` `ANOMALY_SEVERITY`) mengisi `severity` = `alarm` (A-1, A-2, A-3, A-5, A-6) atau `info` (A-7). `kind` hanya ada di A-6 (`issue`/`pr`) dan A-7 (`pr`). Server sudah membuang duplikat `rule`+`number`.
- `snapshot.warnings[]`: string bebas dari fetcher/model/parser `seats.json`.
- `snapshot.generatedAt`: ISO waktu snapshot.
- `snapshot.repo`: slug `owner/repo` atau `null`.
- `live.snap === null` (belum ada snapshot) → keadaan BELUM DIMUAT.

### 3.2 Tingkat butir anomali
| `severity` | Tingkat butir | Catatan miring |
|---|---|---|
| `alarm` | ALARM | — |
| `info` | INFO | — |
| kosong / tidak ada / `null` | ALARM | ya (§5.4) |
| string lain (mis. `kritis`) | ALARM | ya (§5.4), nilai di-`esc()` |

Lihat P-1: cadangan lama `anomalySeverity()` memperlakukan A-7 tanpa `severity` sebagai info.

### 3.3 Tingkat kepala (prioritas)
1. `live.snap` kosong → **BELUM DIMUAT**
2. ada butir ALARM (termasuk severity kosong/tak dikenal) → **ALARM**
3. ada peringatan audit (§3.4) → **TIDAK LENGKAP**
4. ada butir INFO → **INFO**
5. selain itu → **BERSIH**

### 3.4 Peringatan audit
Hanya `warnings[]` yang cocok `/^Audit gate/` atau `/^events #\d+:/` (sama dengan filter saat ini). Peringatan lain (mis. `seats.json: …`, `comments #N: …`) **tidak** tampil di panel. Satu peringatan = satu butir daftar (bukan digabung ` · `). Teks dibiarkan membungkus baris, tidak dipotong.

### 3.5 Urutan, pengelompokan, overflow
- Daftar anomali: semua ALARM dulu, lalu INFO. Di dalam kelompok, **urutan array server** (partisi dengan `filter`, bukan `sort`).
- **3 butir pertama** tampil. Sisanya di `<details class="audit-more">` dengan `summary` "Tampilkan {r} butir lainnya".
- Blok peringatan audit sesudah daftar anomali, urutan server, aturan 3 + `<details>` yang sama ("Tampilkan {r} peringatan lainnya").
- Chip jumlah hanya untuk tingkat yang jumlahnya > 0, urutan: alarm, peringatan, info.

### 3.6 Tautan `#n` per butir (tanpa ubah server)
Label dan `href` ditentukan berurutan; berhenti di aturan pertama yang cocok:
1. `snapshot.repo` kosong, atau `number` bukan bilangan bulat positif → tanpa tautan; tampil teks `#n` (atau `—` bila tak ada nomor).
2. `number` = nomor Task di `snapshot.tasks` → label `Issue #n`, `href` = `task.url`.
3. `number` ada di `tasks[].linkedPRs[]` → label `PR #n`, `href` = `url` PR itu.
4. `kind === 'pr'` atau `snapshot.timeline` punya `refNumber === n` dengan `isPr` → label `PR #n`, `href` = `https://github.com/{repo}/pull/{n}`.
5. `kind === 'issue'` → label `Issue #n`, `href` = `https://github.com/{repo}/issues/{n}`.
6. Selain itu → label `#n`, `href` = `https://github.com/{repo}/issues/{n}` (GitHub mengalihkan ke `/pull/n` bila itu PR).

Semua `href` lewat `ghLink()` (target `_blank`, `rel="noopener noreferrer"`).

## 4. Tampilan

### 4.1 Token `:root` — persis

Lama yang dipakai panel (tidak diubah):

| Token | Terang | Gelap | Dipakai untuk |
|---|---|---|---|
| `--ink` | `#1d1a4a` | `#f3f0ff` | semua teks panel |
| `--surface` | `#ffffff` | `#1a1430` | latar BELUM DIMUAT |
| `--chip` | `#f4f3fc` | `#2e2554` | latar chip |
| `--bad` | `#d42a66` | `#ff8fb5` | garis/ikon ALARM, isi lencana ALARM |
| `--warn` | `#a86400` | `#f0c27a` | garis/ikon TIDAK LENGKAP |
| `--accent-t` | `#5a4fd8` | `#c9c5ff` | garis/ikon/teks lencana INFO, cincin fokus panel |
| `--ok` | `#13855a` | `#7fdcb0` | garis/ikon BERSIH |
| `--muted` | `#8580b0` | `#b3abdb` | garis/ikon BELUM DIMUAT (**bukan teks**) |
| `--stroke` | `3.2px` | (sama) | tebal garis ALARM |

Baru — tambahkan **persis** ke `:root{…}` dan `[data-theme="dark"]{…}` yang sudah ada:

```css
/* :root */
--a-on-sev:#ffffff;--a-bad-bg:#fff0f5;--a-warn-bg:#fff6e6;--a-info-bg:#f3f2ff;--a-ok-bg:#edf8f2;
/* [data-theme="dark"] */
--a-on-sev:#1a1430;--a-bad-bg:#3a1b3c;--a-warn-bg:#33263a;--a-info-bg:#2a2452;--a-ok-bg:#16302e;
```

### 4.2 Rasio kontras (WCAG 2.x, dihitung dari nilai token di atas)

Teks (wajib ≥ 4,5:1):

| Pasangan | Terang | Gelap |
|---|---|---|
| `--ink` di `--a-bad-bg` / `--a-warn-bg` / `--a-info-bg` / `--a-ok-bg` | 14,65 / 15,07 / 14,59 / 14,87 | 13,35 / 12,66 / 12,71 / 12,51 |
| `--ink` di `--surface` / `--chip` | 16,17 / 14,68 | 15,77 / 12,41 |
| `--a-on-sev` di `--bad` (lencana ALARM) | 4,86 | 8,30 |
| `--accent-t` (teks lencana INFO) di keempat latar tint | ≥ 5,35 | ≥ 8,63 |
| `--accent-t` di `--chip` | 5,38 | 8,56 |

Komponen non-teks (garis, ikon, cincin fokus; wajib ≥ 3:1) di latar tint/`--surface`/`--chip` terendah:

| Token | Terang (min) | Gelap (min) |
|---|---|---|
| `--bad` | 4,39 | 6,53 |
| `--warn` | 4,22 | 8,42 |
| `--accent-t` | 5,35 | 8,56 |
| `--ok` | 4,18 | 8,46 |
| `--muted` | 3,32 | 6,47 |

**Larangan kombinasi (gagal ≥ 4,5:1 di tema terang):**
- teks `--bad` / `--warn` / `--ok` di latar tint atau `--chip` (4,18–4,53); warna tingkat untuk teks hanya boleh `--accent-t`, selain itu teks selalu `--ink`;
- teks `--muted` di mana pun di panel (3,32–3,68);
- cincin fokus `--pink` di panel (2,82:1 di `#ffffff`) → panel memakai `--accent-t` (lihat P-2).

### 4.3 Bentuk per tingkat

| Tingkat | Ikon (SVG inline `aria-hidden="true"`, path **[mockup]**) | Lencana teks | Garis panel (kepala) | Latar panel |
|---|---|---|---|---|
| ALARM | segitiga, `--bad` | `ALARM`, **berisi**: latar `--bad`, teks `--a-on-sev` | `var(--stroke)` solid `--bad` | `--a-bad-bg` |
| TIDAK LENGKAP | tanda tanya, `--warn` | `TIDAK LENGKAP`, teks `--ink`, garis 1.5px putus-putus `--warn` | 1.5px **putus-putus** `--warn` | `--a-warn-bg` |
| INFO | huruf i, `--accent-t` | `INFO`, garis **tipis** 1.5px solid `--accent-t`, teks `--accent-t` | 1.5px solid `--accent-t` | `--a-info-bg` |
| BERSIH | centang, `--ok` | `BERSIH`, teks `--ink` + waktu periksa | 1.5px solid `--ok` | `--a-ok-bg` |
| BELUM DIMUAT | jam, `--muted` | `BELUM DIMUAT`, teks `--ink`, **tanpa** waktu | 1.5px **putus-putus** `--muted` | `--surface` |

Butir anomali memakai ikon + lencana tingkatnya sendiri (ALARM berisi, INFO garis tipis). Butir peringatan memakai ikon tanda tanya tanpa A-x.

### 4.4 Tata letak
- Panel: elemen statis `<section id="audit-panel">` di `#v-home`, **sebelum** `#home-body`; disembunyikan (`hidden`) di mode demo.
- Susunan: kepala (ikon + lencana + kalimat) → baris chip → daftar anomali → blok peringatan audit.
- Butir lebar sempit (HP 390px): satu kolom, baris meta di atas, teks server di bawah.
- Butir lebar lebar (desktop): dua kolom `meta | teks`. Lebar kolom meta **[mockup]**.
- Pemicu satu ↔ dua kolom: **container query** pada panel seperti mockup (ambang **[mockup]**). Layak di `index.html` (lihat K-21). **Tidak** diganti `@media 640px` tanpa keputusan Owner.
- Teks panjang: `overflow-wrap:anywhere` (sama dengan `.banner` lama).

## 5. Teks UI persis

### 5.1 Kepala
Judul panel: `Audit anomali`

| Tingkat | Lencana | Kalimat kepala |
|---|---|---|
| ALARM | `ALARM` | `{n} anomali perlu dinilai Owner` (n = jumlah butir ALARM) |
| TIDAK LENGKAP | `TIDAK LENGKAP` | `Audit belum lengkap: {m} peringatan, belum bisa dinyatakan bersih` |
| INFO | `INFO` | `{k} catatan info, bukan alarm` |
| BERSIH | `BERSIH` | `0 anomali · diperiksa {fmtTime(generatedAt)}` |
| BELUM DIMUAT | `BELUM DIMUAT` | `Menunggu snapshot pertama dari server` |

Kalimat status `aria-live` (§7): `{Lencana dengan huruf awal kapital saja}: {kalimat kepala}`. Untuk BERSIH tanpa bagian ` · diperiksa …` → `Bersih: 0 anomali`.

### 5.2 Chip
`{n} alarm` · `{m} peringatan` · `{k} info` (hanya yang > 0).

### 5.3 Butir anomali
Meta: `{LENCANA} {rule} · {arti singkat} · {tautan §3.6}`; lalu teks server utuh `esc(text)`.

| Aturan | Arti singkat | Tingkat dari server |
|---|---|---|
| A-1 | `Label mulai dipasang bukan oleh Owner` | alarm |
| A-2 | `status:done tanpa PR yang di-merge Owner` | alarm |
| A-3 | `Label sumber:kjt tidak sah` | alarm |
| A-4 | `DoD diedit selain Owner setelah status:working` | (belum dihitung server; disiapkan) |
| A-5 | `Klasifikasi gate diturunkan di PR` | alarm |
| A-6 | `Label gate dicabut bukan oleh Owner` | alarm |
| A-7 | `PR berlabel gate, Task tidak ditandai Owner` | info |
| lain | `Aturan tidak dikenal halaman ini` | sesuai `severity` |

`rule` ditampilkan apa adanya lewat `esc()`.

### 5.4 Catatan miring (`<em>`, di bawah meta butir)
- severity kosong: `Tingkat dari server kosong; ditampilkan sebagai alarm.`
- severity tak dikenal: `Tingkat dari server "{esc(v)}" tidak dikenal; ditampilkan sebagai alarm.`

### 5.5 Blok peringatan audit
- Subjudul: `Peringatan audit — bukan pelanggaran`
- Kalimat: `Sebagian riwayat tidak terbaca, jadi audit belum lengkap. Ini bukan bukti anomali.`
- Butir: teks peringatan utuh `esc(w)`.

### 5.6 Overflow
`Tampilkan {r} butir lainnya` · `Tampilkan {r} peringatan lainnya`

## 6. Tabel keadaan × tema × lebar

Data uji minimal (bagian `snapshot` lain = snapshot valid biasa, `repo: "pandarighi/muse-campus-pilot"`):

| Keadaan | `anomalies` | `warnings` |
|---|---|---|
| K-0 | `[]` | `["seats.json: id ganda x"]` (harus **tidak** tampil) |
| K-1a | `[{rule:"A-1",number:12,severity:"alarm",text:"label mulai dipasang oleh pandarighi-bot, bukan Owner"}]` | `[]` |
| K-1b | `[{rule:"A-7",number:27,severity:"info",kind:"pr",text:"PR #27 berlabel gate, gate:2; Task #26 tidak ditandai gate oleh Owner"}]` | `[]` |
| K-N | 7 butir urutan server: A-1 #12, A-3 #15, A-7 #27 (info, pr), A-2 #18, A-5 #21, A-6 #24 (pr), A-1 #30 — semua alarm kecuali A-7; satu `text` berisi `<img src=x onerror=alert(1)>` | `[]` |
| K-W | `[]` | `["Audit gate: riwayat label gate:2 di Issue #40 tidak terbaca; penanda Owner tidak bisa dipastikan","events #38: HTTP 502","comments #38: HTTP 502"]` (2 tampil, yang ke-3 tidak) |
| K-M | A-7 #27 (info), A-2 #18 (alarm) | `["events #38: HTTP 502"]` |
| K-X | `[{rule:"A-2",number:18,severity:"",text:"…"},{rule:"A-5",number:21,severity:"kritis",text:"…"}]` | `[]` |
| K-L | (`live.snap` null — server 503 / belum polling) | — |

Hasil yang wajib terlihat:

| Keadaan | Kepala | Chip | Butir tampil / `<details>` | Blok peringatan |
|---|---|---|---|---|
| K-0 | centang · `BERSIH` · `0 anomali · diperiksa {waktu}` · garis solid `--ok` | tidak ada | tidak ada | tidak ada |
| K-1a | segitiga · `ALARM` berisi · `1 anomali perlu dinilai Owner` · garis tebal `--bad` | `1 alarm` | 1 / tanpa details; tautan `Issue #12` | tidak ada |
| K-1b | huruf i · `INFO` · `1 catatan info, bukan alarm` · garis tipis `--accent-t` | `1 info` | 1; tautan `PR #27` | tidak ada |
| K-N | `ALARM` · `6 anomali perlu dinilai Owner` | `6 alarm` `1 info` | A-1#12, A-3#15, A-2#18 tampil; details `Tampilkan 4 butir lainnya` berisi A-5#21, A-6#24, A-1#30, A-7#27; teks `<img…>` tampil sebagai teks | tidak ada |
| K-W | tanda tanya · `TIDAK LENGKAP` · `Audit belum lengkap: 2 peringatan, belum bisa dinyatakan bersih` · garis putus-putus `--warn`. **Tanpa** centang, tanpa kata `BERSIH` | `2 peringatan` | tidak ada | 2 butir |
| K-M | `ALARM` · `1 anomali perlu dinilai Owner` | `1 alarm` `1 peringatan` `1 info` | A-2#18 lalu A-7#27 | 1 butir |
| K-X | `ALARM` · `2 anomali perlu dinilai Owner` | `2 alarm` | 2 butir ALARM masing-masing dengan catatan miring §5.4 | tidak ada |
| K-L | jam · `BELUM DIMUAT` · `Menunggu snapshot pertama dari server` · garis putus-putus `--muted`, latar `--surface`, tanpa waktu | tidak ada | tidak ada | tidak ada |

Tema: isi identik; hanya nilai token berbeda (§4.1). Lebar: HP 390px satu kolom; desktop (1280px) dua kolom `meta | teks`. `#live-banners` di semua keadaan hanya berisi banner koneksi/batas pemakaian.

## 7. Aksesibilitas

- Panel: `<section id="audit-panel" aria-labelledby="audit-title">`, judul `<h2 id="audit-title">` (tingkat heading menyesuaikan struktur Home).
- Status: `<p id="audit-status" role="status" aria-live="polite">` berisi kalimat §5.1. `textContent` hanya diganti bila teksnya berubah. Panel lain **bukan** live region.
- Render ulang: isi panel hanya di-render ulang bila tanda tangan isi (tingkat, aturan, nomor, teks, severity, peringatan) berubah. Waktu BERSIH diperbarui tanpa mengganti node lain. Status `open` setiap `<details>` disimpan (`toggle` → state) dan dipulihkan.
- Ikon `aria-hidden="true"`; makna dibawa teks lencana.
- Daftar butir `<ul>`/`<li>`.
- Fokus: tautan dan `summary` di panel `:focus-visible{outline:2px solid var(--accent-t);outline-offset:2px}`.
- Tanpa animasi; `prefers-reduced-motion` tidak mengubah tampilan panel (tidak ada yang dianimasikan).
- Urutan tab: tautan butir tampil → `summary` → tautan dalam details (bila terbuka).

## 8. DoD objektif (Tuti implementasi, Ujang review)

| # | Kriteria | Cara cek |
|---|---|---|
| D-1 | §0 dicatat di PR (cocok, atau DESIGN.md 1.1) | badan PR |
| D-2 | Kelima token baru ada **persis** di `:root{` dan `[data-theme="dark"]{` (§4.1) | tes: parse dua blok, bandingkan nilai |
| D-3 | Literal warna di luar `:root`/`[data-theme="dark"]` dari perubahan ini = 0 | tes: di setiap blok `/* Task #40 */…/* /Task #40 */`, regex `#[0-9a-f]{3,8}\b\|rgba?\(\|hsla?\(` = 0, `url\(\|@import\|https?:` = 0; markup/JS panel tanpa `style=` |
| D-4 | Kontras §4.2 terpenuhi | tes: hitung rasio dari nilai token yang di-parse untuk semua pasangan §4.2 (teks ≥ 4,5, komponen ≥ 3) |
| D-5 | CSP: tetap 3 skrip inline, hash cocok, tanpa `on…=`, tanpa sumber eksternal | `server.test.js` tes CSP yang ada lolos |
| D-6 | Vendor Sakuga byte-identik: SHA-256 isi blok skrip (LF) **#0** `a8d758abb2c7e1dfb5b1fcee9b7a3e12fa05d3b478acc69403d156f70558e987`, **#1** `a606306dfe7d692fe96f4698a95e47e491ed206ad4fb52a4c7756d2557867e8b` | tes/skrip hash |
| D-7 | Fungsi murni (mis. `auditModel(snap)`, penanda `// <kjt-audit>`) diuji untuk K-0…K-L: tingkat kepala, chip, urutan, butir tampil/tersembunyi, filter peringatan, tautan §3.6 | tes unit baru |
| D-8 | Anti-XSS: K-N menampilkan `<img src=x onerror=alert(1)>` sebagai teks; panel tanpa elemen `img` | tes DOM/string + screenshot |
| D-9 | Polling: render dua kali dengan snapshot sama → `<details>` tetap terbuka, fokus tetap, `#audit-status` tidak diganti | tes + catatan manual |
| D-10 | Kode banner lama hilang: `grep -c "Info di PR #"` = 0, `grep -c "Peringatan audit: '"` = 0 di `index.html` | grep |
| D-11 | Teks UI §5 persis | grep string |
| D-12 | `npm test` semua lolos (96 lama + baru) | keluaran di PR |
| D-13 | Screenshot per baris §6: 8 keadaan × terang/gelap × 390px/1280px = **32**, + fokus-visible pada tautan dan `summary` (terang + gelap, 4), + 1 dengan `prefers-reduced-motion: reduce`. Nama `K-1a_terang_390.png` dst. | lampiran PR + checklist |
| D-14 | `#live-banners` tidak berisi teks anomali/peringatan audit di keadaan mana pun | screenshot K-M |

## 9. Daftar kelayakan (mockup B vs `index.html` di `f65c37b`)

L = layak · LB = layak dengan syarat implementasi (bukan perubahan desain) · TL = tidak layak → Owner

| # | Butir mockup | Putusan | Keterangan |
|---|---|---|---|
| K-1 | Satu panel di puncak Home live | L | elemen statis baru di `#v-home` |
| K-2 | Banner anomali + Peringatan audit digabung | L | ganti kode §1 |
| K-3 | Kepala selalu tampil, termasuk bersih | L | juga di cabang `!s` (K-L) |
| K-4 | `#live-banners` tetap untuk koneksi/batas | L | tidak disentuh |
| K-5 | 5 tingkat dengan ikon + lencana + gaya garis | L | SVG inline sudah dipakai di nav; CSP hanya membatasi skrip |
| K-6 | Prioritas kepala | L | §3.3 |
| K-7 | Chip jumlah per tingkat | L | |
| K-8 | Alarm di atas, urutan server dalam kelompok | L | partisi `filter` |
| K-9 | 3 tampil, sisanya `<details>` | LB | render ulang `innerHTML` tiap 60 detik menutup details dan melepas fokus → syarat §7 (render hanya bila berubah, simpan `open`) |
| K-10 | Butir: tingkat · A-x + arti · tautan · teks utuh | L | |
| K-11 | Tautan `#n` (diduga bergantung redirect `/issues/n` → `/pull/n`) | LB | anomali tidak membawa `url`. §3.6 menurunkan URL dari `tasks`, `linkedPRs`, `kind`, `timeline`; redirect hanya cadangan terakhir (mis. A-1 di PR yang tidak ada di data lain). `repo` null → tanpa tautan |
| K-12 | Teks server sebagai teks | L | `esc()` |
| K-13 | Desktop dua kolom meta \| teks | L | |
| K-14 | Peringatan hanya `/^Audit gate/`, `/^events #\d+:/` | L | filter sudah ada |
| K-15 | Satu baris per butir peringatan | L | ganti gabungan ` · ` |
| K-16 | Dibingkai bukan pelanggaran | L | §5.5 |
| K-17 | Tingkat kosong/tak dikenal → alarm + catatan miring | L, **konflik** | bertentangan dengan cadangan lama A-7 → info → **P-1** |
| K-18 | 5 token baru terang/gelap | L | §4.1 |
| K-19 | Kontras teks ≥ 4,5:1 | L | hanya bila teks di latar tint = `--ink`/`--accent-t` (§4.2) |
| K-20 | Tanpa Sakuga, tanpa animasi | L | |
| K-21 | Container query (catatan: diganti `@media 640px` saat porting) | L | `@container` tidak dibatasi CSP dan tidak butuh dependensi; dukungan peramban modern. Jadi **tidak diganti**; bila Owner tetap ingin `@media`, itu keputusan Owner |
| K-22 | Interaksi hanya details + tautan focus-visible | L, **bersyarat** | → **P-2** bila mockup memakai `--pink` |

**Tidak layak: 0 butir.** Dikembalikan ke Owner sebagai pilihan:

**P-1 — Tingkat kosong untuk A-7.** Mockup: severity kosong → alarm untuk semua aturan. Kode Task #30 (`anomalySeverity`): A-7 tanpa severity → info. Server saat ini selalu mengirim severity, jadi ini hanya terjadi pada data lama/rusak.
- (a) Panel ikut mockup (kosong → alarm, termasuk A-7); tag kartu Task tetap fungsi lama. Panel dan kartu bisa berbeda pada data rusak.
- (b) Ubah `anomalySeverity()` sesuai mockup untuk panel dan kartu Task. Konsisten, tetapi menyentuh kartu Task di luar lingkup banner.
- (c) Panel ikut cadangan lama (A-7 kosong → info). Menyimpang dari mockup.

**P-2 — Warna cincin fokus (hanya bila file mockup memakai `--pink`).** `--pink` `#ff5fa8` di `#ffffff` = 2,82:1 < 3:1 (gagal DoD Issue #40 di tema terang). Spesifikasi ini memakai `--accent-t` (≥ 5,35:1). Bila mockup memakai `--accent-t`, P-2 gugur.
- (a) `--accent-t` di panel (spesifikasi ini).
- (b) Tetap `--pink` seperti mockup; terima gagal 3:1 di terang.

## Adendum keputusan Owner (17 Des 2026)

- §0 cocok: nilai [mockup] dicocokkan Muse dari file mockup B (ikon, CSS panel, container query min-width 600px, kolom meta 76px + minmax(0,270px)). Garis kepala alarm 2.5px dan outline fokus 2.5px mengikuti mockup.
- P-1 opsi (a) dipilih Owner: panel ikut mockup, severity kosong/tak dikenal = ALARM termasuk A-7; tag kartu Task tetap `anomalySeverity()` lama.
- P-2 gugur: mockup memakai `--accent-t` untuk focus-visible.
