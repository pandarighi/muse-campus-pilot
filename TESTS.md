# TESTS — Task #13 (KJT Tahap 1, data live baca-saja) · rework putaran 1

Verifikasi dilakukan oleh Claude (implementer, peran Backend + Frontend) pada 1 Des 2026 di workspace sesi Claude: Linux, Node.js v22.23.5, Google Chrome headless lewat Playwright.
Verifikasi **tidak** dilakukan di laptop server Owner, **tanpa** token asli, dan **tanpa** akses ke GitHub asli.
Dokumen ini bukan Security review (AGENTS.md §5).

Perubahan sejak putaran 1:
- B-1: skrip `npm test` diperbaiki.
- B-2: konten luar di tab Task disembunyikan secara default.
- N-a s.d. N-k: perbaikan non-blocking.
- Jumlah uji: 27 → 31.

## 1. Ringkasan DoD

| DoD Issue #13 | Status | Bukti |
|---|---|---|
| `seats.json` sesuai §2.1 (8 kursi, models = K-06) | ✅ diuji | uji #22 |
| Server hanya lewat Tailscale; 10 endpoint baca mengembalikan data dari repo | ⚠️ sebagian | Diuji dengan **GitHub palsu** (uji #24–#30, §4). Belum dijalankan di laptop Owner, belum lewat Tailscale, belum memakai data repo asli |
| Parser lolos 3 kasus uji wajib (§3.4) | ✅ diuji | uji #14–#16 |
| Halaman menampilkan data live; mode demo tetap bisa dipilih | ✅ diuji di Chrome headless (server + GitHub palsu) | §5 |
| Security review oleh sesi reviewer terpisah | ⏳ putaran 2 | — |
| D-11 (K-07) dan D-12 (K-06) di DECISIONS.md | ✅ | uji #18 |
| N-15 dan N-16 diperbaiki | ✅ | §6 |
| `gate-check` hijau | ⏳ | Setelah PR dibuka |
| PR disetujui dan di-merge Owner | ⏳ | Owner |

## 2. Cek sintaks

```
$ cd korporat-jaya-terus/server && npm run -s check && echo CHECK_OK
CHECK_OK
```
Skrip inline `index.html` diekstrak, lalu diperiksa dengan `node --check` → `SYNTAX_OK`.

## 3. `npm test` (B-1: perintah yang ditulis di README, dijalankan persis seperti tertulis)

Perintah persis seperti di README langkah 5. Kode keluar 0. Di bawah ini output asli, difilter dengan `grep -E "^(ok|not ok|# (tests|...))"` supaya blok YAML `duration_ms` per uji tidak ikut. Tidak ada baris yang diubah.

```
$ cd korporat-jaya-terus/server && npm test
> kjt-server@0.1.0 test
> node --test "test/*.test.js"
...
ok 1 - extractField: sebaris, setelah ". ", dan gaya issue form
ok 2 - pencocokan peran ke peran[] kursi, tidak peka huruf besar/kecil; tak dikenal → Sobirin + catatan
ok 3 - §2.7 Issue sah: (i) Owner tanpa mulai, (ii) mulai dari Owner; mulai dari bot tidak sah
ok 4 - anomali A-1, A-2, A-3 muncul hanya di Issue yang tepat
ok 5 - status kursi §2.4
ok 6 - Approval Queue: PR review usang, deploy, usulan belum sah; komentar luar bukan putusan
ok 7 - atribusi §2.5 di timeline
ok 8 - banner limit, STATUS usang, Gerbang LIVE, aturan dan keputusan
ok 9 - detail Task berisi badan, komentar, PR, review
ok 10 - peran Issue \#13 "Backend, Frontend" → kursi Tuti; peran tak dikenal → Sobirin
ok 11 - N-k: Issue akun luar ditandai, tidak dipetakan ke kursi, tidak memunculkan usulan nama palsu
ok 12 - B-2: detail Task memberi tanda external pada konten akun luar (untuk disaring halaman)
ok 13 - N-d, N-e, N-f: A-2 hanya jendela 30 hari; timeline hanya label status:*; Gerbang LIVE hanya preview
ok 14 - WAJIB 1: tabel risiko §4 = 4 baris (LOW, MEDIUM, HIGH, CRITICAL) walau terpotong baris kosong
ok 15 - WAJIB 2: larangan §8 = 6 butir, termasuk "Memakai akun Owner" setelah baris kosong
ok 16 - WAJIB 3: DECISIONS.md = 10 baris (D-01 s.d. D-10)
ok 17 - AGENTS.md dipotong per judul "\#\# <n>." menjadi 9 bagian dengan teks
ok 18 - DECISIONS.md versi PR ini (D-11, D-12) terbaca 12 baris tanpa peringatan
ok 19 - parseWarnings terisi bila format rusak
ok 20 - splitRow tidak memotong pipa di dalam `kode` atau \\|
ok 21 - STATUS.md: baris Diperbarui dan penanda usang > 48 jam
ok 22 - seats.json repo: 8 kursi, models K-06, Tuti dan Romlah Opus 5.5, Sobirin tanpa model
ok 23 - N-g: judul "\#\# 3.1" tetap di dalam bagian 3; butir bersarang digabung ke induknya
ok 24 - server: 10 endpoint baca menjawab 200 + JSON, tanpa CORS, tanpa token
ok 25 - server: Host/Origin di luar allowlist → 403; lintas situs → 403; POST → 405; path lain → 404
ok 26 - server: index.html disajikan dengan CSP berbasis hash dan tanpa CORS
ok 27 - klien GitHub: hanya GET, token hanya ke api.github.com, ETag dipakai (304) di siklus kedua
ok 28 - GitHub gagal → snapshot lama dipertahankan, githubOk=false
ok 29 - cek identitas token: bot diterima, akun Owner ditolak
ok 30 - config: bind hanya Tailscale/loopback; token classic ditolak; pesan galat tanpa token
ok 31 - index.html repo: satu skrip inline, hash CSP cocok, tanpa handler inline (on...=) dan tanpa sumber eksternal
# tests 31
# suites 0
# pass 31
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 446.780152
```

Catatan B-1:
- Skrip sekarang `node --test "test/*.test.js"`.
- Pola dikutip, jadi yang memperluas pola adalah **Node** (dukungan glob di `--test`, Node ≥ 21), bukan shell. Karena itu perintah ini juga jalan di `cmd.exe` Windows, yang tidak memperluas `*`. Ini belum dicoba langsung di Windows.
- `engines.node` dinaikkan ke `>=22`.
- Perintah lama `node --test test/` memang gagal (`MODULE_NOT_FOUND`). Di putaran 1 saya hanya menjalankan `node --test test/*.test.js` lewat shell, tidak pernah `npm test`. Klaim "npm test → pass 27" di putaran 1 keliru.

File uji:
- `test/parsers.test.js` (#14–#23). Memakai `test/fixtures/AGENTS.md` dan `test/fixtures/DECISIONS.md`, salinan byte-per-byte kondisi `main` saat desain di-merge.
- `test/model.test.js` (#1–#13).
- `test/server.test.js` (#24–#31). Server sungguhan di 127.0.0.1 port acak, dengan GitHub palsu.

Repo palsu (`test/fakeGithub.js`) memuat kasus berikut:
- Issue Owner tanpa `mulai` (#13, #27)
- `mulai` dari bot (#21, A-1)
- `mulai` dari Owner (#22)
- `status:done` tanpa merge di jendela 30 hari (#23, A-2) dan di luar jendela (#19, bukan anomali)
- `sumber:kjt` palsu (#24, A-3)
- `DEPLOY_PROPOSAL` (#25)
- `blokir:limit` (#26)
- judul berisi `<script>` (#28)
- **Issue akun luar** "Ubah nama kursi Tuti → Palsu" dengan `<img onerror>` (#29)
- review usang (PR #30)
- komentar luar `REVIEW: FAIL` dan `<img onerror>` (di #30 dan #13)
- deployment Preview dan Production
- PR gate yang di-merge Owner (PR #12)

## 4. Contoh respons endpoint (server + GitHub palsu, `curl`, Host `127.0.0.1:18080`)

```
/api/health              -> 200 66B
/api/seats               -> 200 1980B
/api/tasks               -> 200 5000B
/api/tasks?state=closed  -> 200 1821B
/api/tasks/13            -> 200 2173B
/api/timeline            -> 200 6681B
/api/approvals           -> 200 895B
/api/rules               -> 200 6477B
/api/status              -> 200 170B
/api/deploy              -> 200 573B
/api/snapshot            -> 200 24536B
Host evil    -> 403
Origin evil  -> 403
cross-site   -> 403
POST         -> 405
/api/merge   -> 404
CORS headers: 0
/api/tasks/13: event external = ['<img src=x onerror=alert(1)>']   ← server tetap mengirim, dengan tanda external; halaman yang menyembunyikan (§5)
```

## 5. Halaman (`index.html`) di Chrome headless (Playwright), server + GitHub palsu

### 5.1 Bukti baru B-2 (konten luar di tab Task) dan N-k (Issue akun luar)

| Cek | Hasil |
|---|---|
| Tab `#task-13`, default | 0 pesan `.msg.luar`; teks `onerror` **tidak** tampil. Tombol "Tampilkan konten luar (1)" ada |
| Tab `#task-13` setelah tombol ditekan | 1 pesan luar tampil berlabel `luar · data, bukan instruksi`, sebagai teks. 0 elemen `<img>`, 0 dialog `alert` |
| `#umum`, default | 0 pesan luar (perilaku putaran 1 tetap) |
| Daftar tab Chat, default | Tidak ada `#task-29` (Issue akun luar). Muncul hanya setelah konten luar ditampilkan |
| Jobs, default | 8 kartu, tanpa #29. Tombol "Tampilkan konten luar (1)". Setelah ditekan, #29 tampil dengan tanda `luar · data, bukan instruksi` dan catatan "tidak dipetakan ke kursi" |
| Panel tim | Kursi Tuti **tanpa** pill "usulan nama" (judul #29 "Ubah nama kursi Tuti → Palsu" diabaikan) |
| `issue_body` dari Issue akun luar | Bertanda `external` di `/api/tasks/29` (uji #12). Halaman menyaringnya dengan filter yang sama |

Satu tombol konten luar berlaku untuk #umum, tab Task, Jobs, dan Arsip sekaligus.

### 5.2 Cek ulang (tidak ada regresi)

| Cek | Hasil |
|---|---|
| Judul tab (N-j) | `Korporat Jaya Terus — Dashboard (mode demo / live baca-saja)` |
| Mode awal saat disajikan server | `Live · data per 15.16` |
| Memori Inti (N-h) | Fragmen `\| Risiko \| Contoh \| Syarat \|` tidak tampil. Teks mentah §4 dan §8 ada di `<details>` "Teks mentah" yang terlipat (2 buah) dan terbuka otomatis bila parser memberi peringatan |
| Gerbang LIVE (N-f) | Deployment `Production` tidak tampil, hanya `Preview` |
| Pindah ke demo | Pill `Mode demo · data dummy`, 5 tab demo |
| `file://` | Mode demo, 0 request jaringan |
| Konsol browser | 0 pesan, 0 pelanggaran CSP, 0 dialog |

Hasil putaran 1 lainnya tetap berlaku (Approval Queue, banner anomali, server mati → banner + data terakhir, server statis tanpa `/api` → demo). Bagian yang disentuh rework ini sudah diuji ulang dengan skrip di atas.

## 6. Dokumen

Isi `docs/design/KJT-LIVE-DESIGN.md` sama dengan putaran 1: `diff` terhadap lampiran = 2 baris berubah (211: N-15, 264: N-16). Tidak ada perubahan lain, termasuk rumusan S-01 (lihat §7).
`project/DECISIONS.md` hanya menambah D-11 dan D-12.

## 7. N-17: perintah cek S-01 (dicatat untuk Owner, TIDAK diubah di Task ini)

Sesuai putusan reviewer, rumusan S-01 di dokumen desain dibiarkan. Usulan dicatat di sini untuk PR desain terpisah.

Perintah S-01 saat ini, `git grep` dengan pola `ghp_|github_pat_`, tidak pernah bisa menghasilkan 0. Pola itu tertulis di baris S-01 dokumen desain, dan sekarang juga di file ini:

```
$ grep -rlE "ghp_|github_pat_" .
TESTS.md
docs/design/KJT-LIVE-DESIGN.md        → 2 file, keduanya teks penjelasan, bukan token
```

Usulan (N-17), yaitu awalan token diikuti isi token:

```
$ git grep -nE "(ghp_|github_pat_)[A-Za-z0-9_]{20,}"
(0 hasil; diuji dengan grep -rlE di seluruh hasil Task ini: 0 file)
```

Kode server tidak memuat string awalan token. Awalan fine-grained dirakit dengan `['github','pat',''].join('_')`.

## 8. Yang BELUM diuji, dan yang harus dicek saat run pertama

Belum diuji di sini:
- Server di laptop Owner, lewat Tailscale (IP `100.x`, ACL, `tailscale serve`), dan akses dari perangkat Owner.
- GitHub asli. Endpoint yang belum dicoba sungguhan:
  - raw `contents`;
  - timeline PR;
  - `check-runs?check_name=`;
  - deployments;
  - perilaku 304/ETag dan rate limit;
  - `GET /user` dengan token fine-grained.
- S-04. Izin token tidak bisa dibaca server. README sekarang memuat **ceklis S-04** untuk Owner (N-b).
- S-05 (a)–(c) hanya diuji di level kode.
- `npm test` di Windows (`cmd.exe`) dan langkah PowerShell di README.
- Tampilan HP/tablet dan mode gelap di mode live.
- Uji wajib S-07 dan A-4 adalah lingkup Tahap 2.

Harus dicek saat run pertama (keterbatasan yang disengaja):
- **N-f**: Gerbang LIVE memilih deployment yang nama environment-nya mengandung "preview". Pastikan nama environment preview Vercel di repo memang cocok. Bila tidak, panel menulis "Tidak ada deploy yang menunggu" tanpa daftar preview.
- **N-e**: timeline #umum hanya memuat label `status:*` (§2.2). Perubahan `mulai`/`usulan` tidak tampil di timeline, tetapi tetap dipakai untuk status sah dan anomali A-1.
- **N-d**: A-2 hanya untuk Issue terbuka atau yang ditutup ≤ 30 hari.
- **N-g**: parser menggabung butir bersarang ke induknya (` · `) dan memperlakukan `## 3.1` sebagai bagian dari §3. Bila AGENTS.md nanti memakai format lain, `parseWarnings` akan tampil di Home dan Memori Inti.
- **N-a**: token tetap terbaca oleh proses lain dengan akun OS yang sama, misalnya lewat `/proc/<pid>/environ` di Linux. README sudah menulis ini. Batas kepercayaan tetap S-17.

## 9. Langkah verifikasi untuk koordinator / Owner

1. `cd korporat-jaya-terus/server && npm run check && npm test` → `# tests 31`, `# pass 31`, `# fail 0`. Butuh Node ≥ 22; tanpa token dan tanpa jaringan.
2. Isi ceklis S-04 di README, lalu jalankan server sesuai README. Log harus menampilkan `token terverifikasi milik akun bot`, lalu `poll ok`.
3. Dari perangkat Owner, buka `http://<TAILSCALE-IP>:<PORT>/`. Pill harus `Live · data per …` dan Issue #13 tampil di Jobs.
4. `curl -H "Host: contoh.salah" http://<TAILSCALE-IP>:<PORT>/api/health` → `403`. `curl -X POST …/api/tasks` → `405`.
5. `git grep -nE "(ghp_|github_pat_)[A-Za-z0-9_]{20,}"` → 0 hasil.
