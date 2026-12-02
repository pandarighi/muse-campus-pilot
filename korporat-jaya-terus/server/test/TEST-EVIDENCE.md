# TEST-EVIDENCE — Task #30 (Tahap 2a, audit baca-saja) — revisi rework ronde 1

Lingkungan: clone baca-saja publik `pandarighi/muse-campus-pilot` di commit a5f6193 (git clone tanpa kredensial), Node v22.23.5, Linux (workspace author). Dijalankan dari `korporat-jaya-terus/server`.
SEBELUM dijalankan ulang di ronde 2 pada git worktree bersih a5f6193 (tanpa perubahan apa pun).

Ringkasan: SEBELUM 31 tes, 31 lolos. SESUDAH **51 tes, 51 lolos** = 31 lama (ekspektasi tidak diubah) + **20 baru** (`test/audit.test.js`: 19 ronde 1 + T-1 dari reviewer). Nomor `ok` berurutan tanpa celah (1..31 dan 1..51). `npm run check` lolos sebelum dan sesudah.

## Tes baru (20, berkas test/audit.test.js)

1. audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat
2. audit: severity alarm untuk A-1/A-2/A-3/A-5/A-6, info untuk A-7; bentuk {rule, number, text}
3. audit: anomali dilekatkan ke Task (urut) dan tidak dobel per rule:number
4. A-1 positif: mulai dipasang bot (#52)
5. A-1 negatif: mulai dipasang Owner (#51) tidak memicu; pelaku diganti Owner → hilang
6. A-2 positif: status:done tanpa PR di-merge Owner (#55)
7. A-2 negatif: PR #54 di-merge Owner (#53) dan not_planned oleh Owner (#56) tidak memicu
8. A-3 positif: sumber:kjt dipasang 120 detik setelah dibuat (#58) dan baris pertama bukan [KJT] (#59)
9. A-3 negatif: [KJT] + label 30 detik setelah dibuat (#57); batas tepat 60 detik tidak memicu
10. A-5 positif: gate:3 dari Owner di Task #42, PR #43 tanpa gate → penurunan
11. A-5 positif: PR menyalin gate dengan <n> berbeda (gate:1 untuk Task gate:2) tetap penurunan
12. A-5 negatif: PR #41 menyalin gate + gate:2 (Task #40); gate:4 dari bot (#46) bukan penanda Owner; PR ditutup tanpa merge tidak dihitung
13. A-6 positif: gate:1 dicabut bot dari Issue #48 dan gate dicabut bot dari PR #49
14. A-6 negatif: gate:2 dicabut Owner (#50) tidak memicu; pelaku #48/#49 diganti Owner → hilang
15. A-7 positif (info): PR #45 berlabel gate, Task #44 tidak ditandai Owner
16. A-7 negatif: PR #41 berlabel gate dan Task #40 ditandai Owner tidak memicu; PR tanpa gate (#43) tidak memicu
17. audit: repo tanpa label proyek (keadaan 2 Des 2026) → nol anomali
18. cakupan: event per item diambil untuk Issue/PR gate semua umur dan PR terbuka; Issue lama gate:5 (#61) tetap terdeteksi A-5
19. cakupan: riwayat label gate tidak terbaca → peringatan, bukan anomali palsu
20. A-5/A-6: gate:3 dicabut lalu dipasang ulang bot → bukan penanda Owner; A-6 menyala

Pasangan positif/negatif per aturan: A-1 (4, 5), A-2 (6, 7), A-3 (8, 9; batas tepat 60 detik → tidak memicu, 61 detik → memicu), A-5 (10, 11, 12, 20), A-6 (13, 14, 20), A-7 (15, 16). Ditambah: hasil lengkap (1), severity (2), dedupe dan lekat ke Task (3), repo tanpa label → nol anomali (17), dan cakupan (18, 19).
Ronde 2: tes 13 ("A-6 positif") ditambah dua assert untuk field `kind` (issue untuk #48, pr untuk #49; H-1). Jumlah tes tidak berubah.

### Catatan T-1 (tes dari reviewer)

Versi cuplikan yang diterima author (assert di dalam callback) tidak bisa lolos: kedua `assert` berada di dalam callback mutasi, yang dijalankan di dalam `audit()` sebelum `const { s }` terisi (temporal dead zone). Bentuk final memakai assert di luar callback, sama dengan cuplikan di arsip review. Skenario (event 421 unlabeled gate:3 oleh bot, 422 labeled gate:3 oleh bot di #42) dan isi assert tidak berubah.

```
T-1 versi yang diterima author (assert di dalam callback), kode author:
not ok 20 - A-5/A-6: gate:3 dicabut lalu dipasang ulang bot → bukan penanda Owner; A-6 menyala
  error: "Cannot access 's' before initialization"   (ReferenceError)
T-1 versi yang diterima author + mutasi M1:
not ok 20 - A-5/A-6: gate:3 dicabut lalu dipasang ulang bot → bukan penanda Owner; A-6 menyala
  error: "Cannot access 's' before initialization"   (gagal sama; tidak membedakan)
T-1 terkoreksi (assert dipindah keluar callback), kode author (audit.test.js saja): # pass 20 / # fail 0
T-1 terkoreksi + mutasi M1 (audit.test.js saja): not ok 20 - A-5/A-6: gate:3 dicabut lalu dipasang ulang bot → bukan penanda Owner; A-6 menyala  (# pass 19 / # fail 1)
```

## Uji mutasi (Step 4, ronde 2)

Setiap mutasi diterapkan ke satu berkas, lalu `npm test` (51 tes) dijalankan dan berkas dipulihkan. Setelah semua mutasi: `git status` hanya menunjukkan berkas Task ini, dan `npm test` kembali 51/51.
**18 mutasi diuji (17 lama + M1 baru), semua tertangkap** tes yang tepat.

| # | Aturan | Mutasi | Tes yang gagal (teramati) | Jumlah gagal | Status |
|---|---|---|---|---|---|
| 1 | A-1 | fixture: pelaku mulai #52 diganti Owner (`test/fakeGithub.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; A-1 positif: mulai dipasang bot (#52) | 2 | tertangkap |
| 2 | A-1 | kode: syarat "bukan Owner" dibalik (`src/model.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; audit: severity alarm untuk A-1/A-2/A-3/A-5/A-6, info untuk A-7; bentuk {rule, number, text} ; A-1 positif: mulai dipasang bot (#52) ; A-1 negatif: mulai dipasang Owner (#51) tidak memicu; pelaku diganti Owner → hilang ; anomali A-1, A-2, A-3 muncul hanya di Issue yang tepat | 5 | tertangkap |
| 3 | A-2 | fixture: hapus label status:done di #55 (`test/fakeGithub.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; A-2 positif: status:done tanpa PR di-merge Owner (#55) | 2 | tertangkap |
| 4 | A-2 | fixture: #56 not_planned ditutup bot, bukan Owner (`test/fakeGithub.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; A-2 negatif: PR #54 di-merge Owner (#53) dan not_planned oleh Owner (#56) tidak memicu | 2 | tertangkap |
| 5 | A-3 | fixture: label sumber:kjt #57 pindah +30s -> +90s (melewati batas 60s) (`test/fakeGithub.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; A-3 negatif: [KJT] + label 30 detik setelah dibuat (#57); batas tepat 60 detik tidak memicu | 2 | tertangkap |
| 6 | A-3 | fixture: label sumber:kjt #58 pindah +120s -> +45s (`test/fakeGithub.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; A-3 positif: sumber:kjt dipasang 120 detik setelah dibuat (#58) dan baris pertama bukan [KJT] (#59) | 2 | tertangkap |
| 7 | A-5 | fixture: PR #43 diberi gate + gate:3 (`test/fakeGithub.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; A-5 positif: gate:3 dari Owner di Task #42, PR #43 tanpa gate → penurunan | 2 | tertangkap |
| 8 | A-5 | fixture: gate:2 di PR #41 diganti gate:1 (`test/fakeGithub.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; A-5 negatif: PR #41 menyalin gate + gate:2 (Task #40); gate:4 dari bot (#46) bukan penanda Owner; PR ditutup tanpa merge tidak dihitung | 2 | tertangkap |
| 9 | A-5 | fixture: pemasang gate:3 di #42 diganti bot (`test/fakeGithub.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; A-5 positif: gate:3 dari Owner di Task #42, PR #43 tanpa gate → penurunan | 2 | tertangkap |
| 10 | A-5 | kode: hanya cek label gate, abaikan gate:<n> (`src/model.js`) — ronde 1 | A-5 positif: gate:3 dari Owner di Task #42, PR #43 tanpa gate → penurunan ; A-5 positif: PR menyalin gate dengan <n> berbeda (gate:1 untuk Task gate:2) tetap penurunan | 2 | tertangkap |
| 11 | A-6 | fixture: hapus event unlabeled gate di PR #49 (`test/fakeGithub.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; A-6 positif: gate:1 dicabut bot dari Issue #48 dan gate dicabut bot dari PR #49 | 2 | tertangkap |
| 12 | A-6 | fixture: pelaku unlabeled gate:1 #48 diganti Owner (`test/fakeGithub.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; A-6 positif: gate:1 dicabut bot dari Issue #48 dan gate dicabut bot dari PR #49 | 2 | tertangkap |
| 13 | A-6 | kode: hanya label "gate" persis (gate:* lolos) (`src/model.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; audit: anomali dilekatkan ke Task (urut) dan tidak dobel per rule:number ; A-6 positif: gate:1 dicabut bot dari Issue #48 dan gate dicabut bot dari PR #49 ; A-5/A-6: gate:3 dicabut lalu dipasang ulang bot → bukan penanda Owner; A-6 menyala | 4 | tertangkap |
| 14 | A-7 | fixture: label gate dihapus dari PR #45 (`test/fakeGithub.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; audit: anomali dilekatkan ke Task (urut) dan tidak dobel per rule:number ; A-7 positif (info): PR #45 berlabel gate, Task #44 tidak ditandai Owner | 3 | tertangkap |
| 15 | A-7 | fixture: pemasang gate:2 dan gate di #40 diganti bot (`test/fakeGithub.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; A-5 positif: PR menyalin gate dengan <n> berbeda (gate:1 untuk Task gate:2) tetap penurunan ; A-7 negatif: PR #41 berlabel gate dan Task #40 ditandai Owner tidak memicu; PR tanpa gate (#43) tidak memicu | 3 | tertangkap |
| 16 | A-7 | kode: severity A-7 diubah jadi alarm (`src/model.js`) — ronde 1 | audit: severity alarm untuk A-1/A-2/A-3/A-5/A-6, info untuk A-7; bentuk {rule, number, text} ; A-7 positif (info): PR #45 berlabel gate, Task #44 tidak ditandai Owner | 2 | tertangkap |
| 17 | cakupan | kode: event Issue bergate semua umur tidak diambil lagi (`src/fetcher.js`) — ronde 1 | audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat ; cakupan: event per item diambil untuk Issue/PR gate semua umur dan PR terbuka; Issue lama gate:5 (#61) tetap terdeteksi A-5 | 2 | tertangkap |
| 18 | A-5/A-6 | M1 kode: penanda Owner dari event labeled PERTAMA, bukan terakhir (`src/model.js`) — BARU (M1, reviewer) | A-5/A-6: gate:3 dicabut lalu dipasang ulang bot → bukan penanda Owner; A-6 menyala | 1 | tertangkap |

**Pemeriksaan tambahan ke-19 (terpisah, tidak termasuk klaim 18):** mutasi kode `kind` A-6 selalu `issue` (ekstra kode: kind A-6 selalu issue, `src/model.js`). Tertangkap: A-6 positif: gate:1 dicabut bot dari Issue #48 dan gate dicabut bot dari PR #49 (gagal 1).

**Mutasi dari review yang lolos suite ronde 1 (dinyatakan jujur):** 5 mutasi.
- M1, penanda Owner dari event labeled pertama: **kini tertangkap** oleh T-1 (baris 18; hanya T-1 yang gagal).
- M3, GATE_ANY tanpa jangkar (mis. label "gateway" ikut cocok): BELUM tertangkap. Follow-up.
- M8, pembandingan login peka huruf besar/kecil: BELUM tertangkap. Follow-up.
- M9, A-7 melewati PR tanpa baris Task:: BELUM tertangkap. Follow-up.
- M11, hasGate untuk PR dihapus dari cakupan fetcher: BELUM tertangkap. Follow-up.

M3, M8, M9, dan M11 tidak diklaim tertangkap dan tidak diuji ulang di ronde ini. Rumusan persisnya ada di catatan reviewer.

## Uji headless H-1/H-2 (index.html)

Cara: blok skrip inline ketiga diambil dari index.html. Fungsi asli `esc`, `num`, `anomalySeverity`, dan `renderHomeLive` dijalankan di `node:vm`, dengan stub `$`, `BULAN`, `fmtTime`, `ghLink`, dan `gateLiveHtml`.
`live.snap` adalah snapshot sungguhan: `fetchRaw` → `buildSnapshot` atas `buildAuditRepo()`. Untuk H-2, rute `/issues/48/events` dibuat menjawab HTTP 500 sehingga fetcher sungguh menghasilkan peringatan `events #48: …`.
Banner yang tampil dan hasil pemeriksaan:

```
[banner] Anomali di Issue #52: A-1 — label mulai dipasang oleh bot-uji, bukan Owner
[banner] Anomali di Issue #55: A-2 — status:done tanpa PR terkait yang di-merge Owner
[banner] Anomali di Issue #58: A-3 — label sumber:kjt dipasang lebih dari 60 detik setelah Issue dibuat
[banner] Anomali di Issue #59: A-3 — label sumber:kjt di Issue yang baris pertamanya bukan [KJT]
[banner] Anomali di Issue #42: A-5 — Task ditandai Owner gate:3, tetapi PR #43 tanpa gate, gate:3 (penurunan klasifikasi)
[banner] Anomali di Issue #61: A-5 — Task ditandai Owner gate:5, tetapi PR #62 tanpa gate, gate:5 (penurunan klasifikasi)
[banner] Anomali di Issue #48: A-6 — label gate:1 dicabut dari Issue #48 oleh bot-uji, bukan Owner
[banner] Anomali di PR #49: A-6 — label gate dicabut dari PR #49 oleh bot-uji, bukan Owner
[banner] Info di PR #45: A-7 — PR #45 berlabel gate, gate:1; Task #44 tidak ditandai gate oleh Owner (info, bukan alarm)
[banner warn] STATUS usang: STATUS.md belum diperbarui lebih dari 48 jam.
[banner warn] Peringatan audit: events #48: GitHub 500 untuk /repos/contoh/repo-uji/issues/48/events

warnings snapshot 1: ["events #48: GitHub 500 untuk /repos/contoh/repo-uji/issues/48/events"]
LULUS H-1 A-6 di PR → "Anomali di PR #49"
LULUS H-1 tidak ada "Anomali di Issue #49"
LULUS H-1 A-5 tetap "Anomali di Issue #42"
LULUS H-1 A-1 tetap "Anomali di Issue #52"
LULUS H-1 A-7 tetap "Info di PR #45"
LULUS H-2 banner Peringatan audit memuat "events #48:"
LULUS H-1 A-6 di Issue → "Anomali di Issue #48"
LULUS H-2 tanpa kegagalan → tanpa banner Peringatan audit
```

Harness (`headless.js`) adalah alat uji author dan tidak termasuk deliverable repo.

## Skrip A-4 (tanpa token asli)

```
== 1 tanpa token
KJT_GITHUB_TOKEN belum dipasang di environment (dipasang Owner sendiri; jangan ditulis di perintah atau file).
exit=2
== 2a argumen kurang
Pemakaian: node scripts/check-a4-graphql.js <owner> <repo> <nomor-issue> [bot-login]
exit=2
== 2b bot-login tidak sah
Pemakaian: node scripts/check-a4-graphql.js <owner> <repo> <nomor-issue> [bot-login]
exit=2
== 3 token PALSU (github_pat_PALSU_UJI_...) ke api.github.com sungguhan
exit=1
Memeriksa GraphQL userContentEdits untuk pandarighi/muse-campus-pilot Issue #13 ...
HTTP 401
A-4 NOT READABLE: HTTP 401 — Bad credentials
token tercetak (grep PALSU_UJI): 0
== 4..10 simulasi respons (fetch palsu, token palsu)
[viewer-owner (bukan bot)] exit=2 tokenBocor=false
   Memeriksa GraphQL userContentEdits untuk pandarighi/muse-campus-pilot Issue #13 ...
   HTTP 200
   viewer: pandarighi
   token bukan milik akun bot (viewer: pandarighi); diharapkan pandarighi-bot. Putusan A-4 tidak diambil.
[viewer-null (identitas tak terverifikasi)] exit=2 tokenBocor=false
   Memeriksa GraphQL userContentEdits untuk pandarighi/muse-campus-pilot Issue #13 ...
   HTTP 200
   Identitas token tidak terverifikasi (viewer { login } tidak terbaca); putusan A-4 tidak diambil.
[viewer-bot + READABLE] exit=0 tokenBocor=false
   Memeriksa GraphQL userContentEdits untuk pandarighi/muse-campus-pilot Issue #13 ...
   HTTP 200
   viewer: pandarighi-bot
   userContentEdits.totalCount = 2
   nodes (maks. 10) = 2
   - 2026-12-01T09:00:00Z oleh pandarighi · diff 3 karakter
   - 2026-12-01T08:50:00Z oleh pandarighi · diff 2 karakter
   A-4 READABLE
[viewer-bot + totalCount 0 (belum terbukti)] exit=3 tokenBocor=false
   Memeriksa GraphQL userContentEdits untuk pandarighi/muse-campus-pilot Issue #13 ...
   HTTP 200
   viewer: pandarighi-bot
   userContentEdits.totalCount = 0
   nodes (maks. 10) = 0
   A-4 BELUM TERBUKTI: Issue ini belum pernah diedit (totalCount = 0). Ulangi dengan Issue yang badannya pernah diedit.
[viewer-bot + galat GraphQL] exit=1 tokenBocor=false
   Memeriksa GraphQL userContentEdits untuk pandarighi/muse-campus-pilot Issue #13 ...
   HTTP 200
   viewer: pandarighi-bot
   A-4 NOT READABLE: galat GraphQL — FORBIDDEN: Resource not accessible by personal access token [TOKEN-DISEMBUNYIKAN]
[viewer bot-lain via argumen ke-4] exit=2 tokenBocor=false
   Memeriksa GraphQL userContentEdits untuk pandarighi/muse-campus-pilot Issue #13 ...
   HTTP 200
   viewer: pandarighi-bot
   token bukan milik akun bot (viewer: pandarighi-bot); diharapkan bot-lain. Putusan A-4 tidak diambil.
[HTTP 403] exit=1 tokenBocor=false
   Memeriksa GraphQL userContentEdits untuk pandarighi/muse-campus-pilot Issue #13 ...
   HTTP 403
   A-4 NOT READABLE: HTTP 403 — Resource not accessible by personal access token
(nomor Issue 13 hanya argumen uji; README tidak memakai nomor default)
```

## SEBELUM — npm run check (verbatim)

```

> kjt-server@0.1.0 check
> node --check src/main.js && node --check src/config.js && node --check src/github.js && node --check src/fetcher.js && node --check src/model.js && node --check src/parsers.js && node --check src/http.js

EXIT check=0
```

## SEBELUM — npm test (verbatim)

```

> kjt-server@0.1.0 test
> node --test "test/*.test.js"

TAP version 13
# Subtest: extractField: sebaris, setelah ". ", dan gaya issue form
ok 1 - extractField: sebaris, setelah ". ", dan gaya issue form
  ---
  duration_ms: 1.437632
  type: 'test'
  ...
# Subtest: pencocokan peran ke peran[] kursi, tidak peka huruf besar/kecil; tak dikenal → Sobirin + catatan
ok 2 - pencocokan peran ke peran[] kursi, tidak peka huruf besar/kecil; tak dikenal → Sobirin + catatan
  ---
  duration_ms: 0.318901
  type: 'test'
  ...
# Subtest: §2.7 Issue sah: (i) Owner tanpa mulai, (ii) mulai dari Owner; mulai dari bot tidak sah
ok 3 - §2.7 Issue sah: (i) Owner tanpa mulai, (ii) mulai dari Owner; mulai dari bot tidak sah
  ---
  duration_ms: 37.031521
  type: 'test'
  ...
# Subtest: anomali A-1, A-2, A-3 muncul hanya di Issue yang tepat
ok 4 - anomali A-1, A-2, A-3 muncul hanya di Issue yang tepat
  ---
  duration_ms: 11.640808
  type: 'test'
  ...
# Subtest: status kursi §2.4
ok 5 - status kursi §2.4
  ---
  duration_ms: 9.479221
  type: 'test'
  ...
# Subtest: Approval Queue: PR review usang, deploy, usulan belum sah; komentar luar bukan putusan
ok 6 - Approval Queue: PR review usang, deploy, usulan belum sah; komentar luar bukan putusan
  ---
  duration_ms: 8.456278
  type: 'test'
  ...
# Subtest: atribusi §2.5 di timeline
ok 7 - atribusi §2.5 di timeline
  ---
  duration_ms: 6.877261
  type: 'test'
  ...
# Subtest: banner limit, STATUS usang, Gerbang LIVE, aturan dan keputusan
ok 8 - banner limit, STATUS usang, Gerbang LIVE, aturan dan keputusan
  ---
  duration_ms: 5.856246
  type: 'test'
  ...
# Subtest: detail Task berisi badan, komentar, PR, review
ok 9 - detail Task berisi badan, komentar, PR, review
  ---
  duration_ms: 5.116245
  type: 'test'
  ...
# Subtest: peran Issue \#13 "Backend, Frontend" → kursi Tuti; peran tak dikenal → Sobirin
ok 10 - peran Issue \#13 "Backend, Frontend" → kursi Tuti; peran tak dikenal → Sobirin
  ---
  duration_ms: 4.935159
  type: 'test'
  ...
# Subtest: N-k: Issue akun luar ditandai, tidak dipetakan ke kursi, tidak memunculkan usulan nama palsu
ok 11 - N-k: Issue akun luar ditandai, tidak dipetakan ke kursi, tidak memunculkan usulan nama palsu
  ---
  duration_ms: 4.304887
  type: 'test'
  ...
# Subtest: B-2: detail Task memberi tanda external pada konten akun luar (untuk disaring halaman)
ok 12 - B-2: detail Task memberi tanda external pada konten akun luar (untuk disaring halaman)
  ---
  duration_ms: 6.990871
  type: 'test'
  ...
# Subtest: N-d, N-e, N-f: A-2 hanya jendela 30 hari; timeline hanya label status:*; Gerbang LIVE hanya preview
ok 13 - N-d, N-e, N-f: A-2 hanya jendela 30 hari; timeline hanya label status:*; Gerbang LIVE hanya preview
  ---
  duration_ms: 5.227618
  type: 'test'
  ...
# Subtest: WAJIB 1: tabel risiko §4 = 4 baris (LOW, MEDIUM, HIGH, CRITICAL) walau terpotong baris kosong
ok 14 - WAJIB 1: tabel risiko §4 = 4 baris (LOW, MEDIUM, HIGH, CRITICAL) walau terpotong baris kosong
  ---
  duration_ms: 2.451214
  type: 'test'
  ...
# Subtest: WAJIB 2: larangan §8 = 6 butir, termasuk "Memakai akun Owner" setelah baris kosong
ok 15 - WAJIB 2: larangan §8 = 6 butir, termasuk "Memakai akun Owner" setelah baris kosong
  ---
  duration_ms: 1.905744
  type: 'test'
  ...
# Subtest: WAJIB 3: DECISIONS.md = 10 baris (D-01 s.d. D-10)
ok 16 - WAJIB 3: DECISIONS.md = 10 baris (D-01 s.d. D-10)
  ---
  duration_ms: 0.529001
  type: 'test'
  ...
# Subtest: AGENTS.md dipotong per judul "\#\# <n>." menjadi 9 bagian dengan teks
ok 17 - AGENTS.md dipotong per judul "\#\# <n>." menjadi 9 bagian dengan teks
  ---
  duration_ms: 0.489159
  type: 'test'
  ...
# Subtest: DECISIONS.md versi PR ini (D-14, D-15, D-16) terbaca 15 baris tanpa peringatan; D-13 dicadangkan
ok 18 - DECISIONS.md versi PR ini (D-14, D-15, D-16) terbaca 15 baris tanpa peringatan; D-13 dicadangkan
  ---
  duration_ms: 0.712262
  type: 'test'
  ...
# Subtest: parseWarnings terisi bila format rusak
ok 19 - parseWarnings terisi bila format rusak
  ---
  duration_ms: 1.590455
  type: 'test'
  ...
# Subtest: splitRow tidak memotong pipa di dalam `kode` atau \\|
ok 20 - splitRow tidak memotong pipa di dalam `kode` atau \\|
  ---
  duration_ms: 0.122135
  type: 'test'
  ...
# Subtest: STATUS.md: baris Diperbarui dan penanda usang > 48 jam
ok 21 - STATUS.md: baris Diperbarui dan penanda usang > 48 jam
  ---
  duration_ms: 0.767525
  type: 'test'
  ...
# Subtest: seats.json repo: 8 kursi, models K-06, Tuti dan Romlah Opus 5.5, Sobirin tanpa model
ok 22 - seats.json repo: 8 kursi, models K-06, Tuti dan Romlah Opus 5.5, Sobirin tanpa model
  ---
  duration_ms: 0.801847
  type: 'test'
  ...
# Subtest: N-g: judul "\#\# 3.1" tetap di dalam bagian 3; butir bersarang digabung ke induknya
ok 23 - N-g: judul "\#\# 3.1" tetap di dalam bagian 3; butir bersarang digabung ke induknya
  ---
  duration_ms: 1.309367
  type: 'test'
  ...
# Subtest: server: 10 endpoint baca menjawab 200 + JSON, tanpa CORS, tanpa token
ok 24 - server: 10 endpoint baca menjawab 200 + JSON, tanpa CORS, tanpa token
  ---
  duration_ms: 54.952495
  type: 'test'
  ...
# Subtest: server: Host/Origin di luar allowlist → 403; lintas situs → 403; POST → 405; path lain → 404
ok 25 - server: Host/Origin di luar allowlist → 403; lintas situs → 403; POST → 405; path lain → 404
  ---
  duration_ms: 19.669033
  type: 'test'
  ...
# Subtest: server: index.html disajikan dengan CSP berbasis hash dan tanpa CORS
ok 26 - server: index.html disajikan dengan CSP berbasis hash dan tanpa CORS
  ---
  duration_ms: 8.793764
  type: 'test'
  ...
# Subtest: klien GitHub: hanya GET, token hanya ke api.github.com, ETag dipakai (304) di siklus kedua
ok 27 - klien GitHub: hanya GET, token hanya ke api.github.com, ETag dipakai (304) di siklus kedua
  ---
  duration_ms: 8.468502
  type: 'test'
  ...
# Subtest: GitHub gagal → snapshot lama dipertahankan, githubOk=false
ok 28 - GitHub gagal → snapshot lama dipertahankan, githubOk=false
  ---
  duration_ms: 9.622134
  type: 'test'
  ...
# Subtest: cek identitas token: bot diterima, akun Owner ditolak
ok 29 - cek identitas token: bot diterima, akun Owner ditolak
  ---
  duration_ms: 0.568162
  type: 'test'
  ...
# Subtest: config: bind hanya Tailscale/loopback; token classic ditolak; pesan galat tanpa token
ok 30 - config: bind hanya Tailscale/loopback; token classic ditolak; pesan galat tanpa token
  ---
  duration_ms: 1.127421
  type: 'test'
  ...
# Subtest: index.html repo: tiga skrip inline, hash CSP cocok, tanpa handler inline (on...=) dan tanpa sumber eksternal
ok 31 - index.html repo: tiga skrip inline, hash CSP cocok, tanpa handler inline (on...=) dan tanpa sumber eksternal
  ---
  duration_ms: 4.21581
  type: 'test'
  ...
1..31
# tests 31
# suites 0
# pass 31
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 390.834169
EXIT test=0
```

## SESUDAH — npm run check (verbatim)

```

> kjt-server@0.1.0 check
> node --check src/main.js && node --check src/config.js && node --check src/github.js && node --check src/fetcher.js && node --check src/model.js && node --check src/parsers.js && node --check src/http.js

EXIT check=0
```

## SESUDAH — npm test (verbatim)

```

> kjt-server@0.1.0 test
> node --test "test/*.test.js"

TAP version 13
# Subtest: audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat
ok 1 - audit: hasil lengkap fixture audit, tiap aturan di Issue/PR yang tepat
  ---
  duration_ms: 44.149111
  type: 'test'
  ...
# Subtest: audit: severity alarm untuk A-1/A-2/A-3/A-5/A-6, info untuk A-7; bentuk {rule, number, text}
ok 2 - audit: severity alarm untuk A-1/A-2/A-3/A-5/A-6, info untuk A-7; bentuk {rule, number, text}
  ---
  duration_ms: 20.287589
  type: 'test'
  ...
# Subtest: audit: anomali dilekatkan ke Task (urut) dan tidak dobel per rule:number
ok 3 - audit: anomali dilekatkan ke Task (urut) dan tidak dobel per rule:number
  ---
  duration_ms: 10.662314
  type: 'test'
  ...
# Subtest: A-1 positif: mulai dipasang bot (\#52)
ok 4 - A-1 positif: mulai dipasang bot (\#52)
  ---
  duration_ms: 6.922522
  type: 'test'
  ...
# Subtest: A-1 negatif: mulai dipasang Owner (\#51) tidak memicu; pelaku diganti Owner → hilang
ok 5 - A-1 negatif: mulai dipasang Owner (\#51) tidak memicu; pelaku diganti Owner → hilang
  ---
  duration_ms: 13.402812
  type: 'test'
  ...
# Subtest: A-2 positif: status:done tanpa PR di-merge Owner (\#55)
ok 6 - A-2 positif: status:done tanpa PR di-merge Owner (\#55)
  ---
  duration_ms: 5.530281
  type: 'test'
  ...
# Subtest: A-2 negatif: PR \#54 di-merge Owner (\#53) dan not_planned oleh Owner (\#56) tidak memicu
ok 7 - A-2 negatif: PR \#54 di-merge Owner (\#53) dan not_planned oleh Owner (\#56) tidak memicu
  ---
  duration_ms: 8.639478
  type: 'test'
  ...
# Subtest: A-3 positif: sumber:kjt dipasang 120 detik setelah dibuat (\#58) dan baris pertama bukan [KJT] (\#59)
ok 8 - A-3 positif: sumber:kjt dipasang 120 detik setelah dibuat (\#58) dan baris pertama bukan [KJT] (\#59)
  ---
  duration_ms: 7.366769
  type: 'test'
  ...
# Subtest: A-3 negatif: [KJT] + label 30 detik setelah dibuat (\#57); batas tepat 60 detik tidak memicu
ok 9 - A-3 negatif: [KJT] + label 30 detik setelah dibuat (\#57); batas tepat 60 detik tidak memicu
  ---
  duration_ms: 20.637013
  type: 'test'
  ...
# Subtest: A-5 positif: gate:3 dari Owner di Task \#42, PR \#43 tanpa gate → penurunan
ok 10 - A-5 positif: gate:3 dari Owner di Task \#42, PR \#43 tanpa gate → penurunan
  ---
  duration_ms: 3.561883
  type: 'test'
  ...
# Subtest: A-5 positif: PR menyalin gate dengan <n> berbeda (gate:1 untuk Task gate:2) tetap penurunan
ok 11 - A-5 positif: PR menyalin gate dengan <n> berbeda (gate:1 untuk Task gate:2) tetap penurunan
  ---
  duration_ms: 4.620743
  type: 'test'
  ...
# Subtest: A-5 negatif: PR \#41 menyalin gate + gate:2 (Task \#40); gate:4 dari bot (\#46) bukan penanda Owner; PR ditutup tanpa merge tidak dihitung
ok 12 - A-5 negatif: PR \#41 menyalin gate + gate:2 (Task \#40); gate:4 dari bot (\#46) bukan penanda Owner; PR ditutup tanpa merge tidak dihitung
  ---
  duration_ms: 8.631154
  type: 'test'
  ...
# Subtest: A-6 positif: gate:1 dicabut bot dari Issue \#48 dan gate dicabut bot dari PR \#49
ok 13 - A-6 positif: gate:1 dicabut bot dari Issue \#48 dan gate dicabut bot dari PR \#49
  ---
  duration_ms: 8.527412
  type: 'test'
  ...
# Subtest: A-6 negatif: gate:2 dicabut Owner (\#50) tidak memicu; pelaku \#48/\#49 diganti Owner → hilang
ok 14 - A-6 negatif: gate:2 dicabut Owner (\#50) tidak memicu; pelaku \#48/\#49 diganti Owner → hilang
  ---
  duration_ms: 8.294144
  type: 'test'
  ...
# Subtest: A-7 positif (info): PR \#45 berlabel gate, Task \#44 tidak ditandai Owner
ok 15 - A-7 positif (info): PR \#45 berlabel gate, Task \#44 tidak ditandai Owner
  ---
  duration_ms: 4.922543
  type: 'test'
  ...
# Subtest: A-7 negatif: PR \#41 berlabel gate dan Task \#40 ditandai Owner tidak memicu; PR tanpa gate (\#43) tidak memicu
ok 16 - A-7 negatif: PR \#41 berlabel gate dan Task \#40 ditandai Owner tidak memicu; PR tanpa gate (\#43) tidak memicu
  ---
  duration_ms: 6.363526
  type: 'test'
  ...
# Subtest: audit: repo tanpa label proyek (keadaan 2 Des 2026) → nol anomali
ok 17 - audit: repo tanpa label proyek (keadaan 2 Des 2026) → nol anomali
  ---
  duration_ms: 4.563601
  type: 'test'
  ...
# Subtest: cakupan: event per item diambil untuk Issue/PR gate semua umur dan PR terbuka; Issue lama gate:5 (\#61) tetap terdeteksi A-5
ok 18 - cakupan: event per item diambil untuk Issue/PR gate semua umur dan PR terbuka; Issue lama gate:5 (\#61) tetap terdeteksi A-5
  ---
  duration_ms: 8.492357
  type: 'test'
  ...
# Subtest: cakupan: riwayat label gate tidak terbaca → peringatan, bukan anomali palsu
ok 19 - cakupan: riwayat label gate tidak terbaca → peringatan, bukan anomali palsu
  ---
  duration_ms: 7.155236
  type: 'test'
  ...
# Subtest: A-5/A-6: gate:3 dicabut lalu dipasang ulang bot → bukan penanda Owner; A-6 menyala
ok 20 - A-5/A-6: gate:3 dicabut lalu dipasang ulang bot → bukan penanda Owner; A-6 menyala
  ---
  duration_ms: 3.304761
  type: 'test'
  ...
# Subtest: extractField: sebaris, setelah ". ", dan gaya issue form
ok 21 - extractField: sebaris, setelah ". ", dan gaya issue form
  ---
  duration_ms: 1.160764
  type: 'test'
  ...
# Subtest: pencocokan peran ke peran[] kursi, tidak peka huruf besar/kecil; tak dikenal → Sobirin + catatan
ok 22 - pencocokan peran ke peran[] kursi, tidak peka huruf besar/kecil; tak dikenal → Sobirin + catatan
  ---
  duration_ms: 0.301959
  type: 'test'
  ...
# Subtest: §2.7 Issue sah: (i) Owner tanpa mulai, (ii) mulai dari Owner; mulai dari bot tidak sah
ok 23 - §2.7 Issue sah: (i) Owner tanpa mulai, (ii) mulai dari Owner; mulai dari bot tidak sah
  ---
  duration_ms: 35.97383
  type: 'test'
  ...
# Subtest: anomali A-1, A-2, A-3 muncul hanya di Issue yang tepat
ok 24 - anomali A-1, A-2, A-3 muncul hanya di Issue yang tepat
  ---
  duration_ms: 9.992595
  type: 'test'
  ...
# Subtest: status kursi §2.4
ok 25 - status kursi §2.4
  ---
  duration_ms: 15.142966
  type: 'test'
  ...
# Subtest: Approval Queue: PR review usang, deploy, usulan belum sah; komentar luar bukan putusan
ok 26 - Approval Queue: PR review usang, deploy, usulan belum sah; komentar luar bukan putusan
  ---
  duration_ms: 5.478019
  type: 'test'
  ...
# Subtest: atribusi §2.5 di timeline
ok 27 - atribusi §2.5 di timeline
  ---
  duration_ms: 8.82775
  type: 'test'
  ...
# Subtest: banner limit, STATUS usang, Gerbang LIVE, aturan dan keputusan
ok 28 - banner limit, STATUS usang, Gerbang LIVE, aturan dan keputusan
  ---
  duration_ms: 7.669789
  type: 'test'
  ...
# Subtest: detail Task berisi badan, komentar, PR, review
ok 29 - detail Task berisi badan, komentar, PR, review
  ---
  duration_ms: 4.879215
  type: 'test'
  ...
# Subtest: peran Issue \#13 "Backend, Frontend" → kursi Tuti; peran tak dikenal → Sobirin
ok 30 - peran Issue \#13 "Backend, Frontend" → kursi Tuti; peran tak dikenal → Sobirin
  ---
  duration_ms: 4.781585
  type: 'test'
  ...
# Subtest: N-k: Issue akun luar ditandai, tidak dipetakan ke kursi, tidak memunculkan usulan nama palsu
ok 31 - N-k: Issue akun luar ditandai, tidak dipetakan ke kursi, tidak memunculkan usulan nama palsu
  ---
  duration_ms: 5.689124
  type: 'test'
  ...
# Subtest: B-2: detail Task memberi tanda external pada konten akun luar (untuk disaring halaman)
ok 32 - B-2: detail Task memberi tanda external pada konten akun luar (untuk disaring halaman)
  ---
  duration_ms: 4.891019
  type: 'test'
  ...
# Subtest: N-d, N-e, N-f: A-2 hanya jendela 30 hari; timeline hanya label status:*; Gerbang LIVE hanya preview
ok 33 - N-d, N-e, N-f: A-2 hanya jendela 30 hari; timeline hanya label status:*; Gerbang LIVE hanya preview
  ---
  duration_ms: 3.540165
  type: 'test'
  ...
# Subtest: WAJIB 1: tabel risiko §4 = 4 baris (LOW, MEDIUM, HIGH, CRITICAL) walau terpotong baris kosong
ok 34 - WAJIB 1: tabel risiko §4 = 4 baris (LOW, MEDIUM, HIGH, CRITICAL) walau terpotong baris kosong
  ---
  duration_ms: 2.196137
  type: 'test'
  ...
# Subtest: WAJIB 2: larangan §8 = 6 butir, termasuk "Memakai akun Owner" setelah baris kosong
ok 35 - WAJIB 2: larangan §8 = 6 butir, termasuk "Memakai akun Owner" setelah baris kosong
  ---
  duration_ms: 1.529903
  type: 'test'
  ...
# Subtest: WAJIB 3: DECISIONS.md = 10 baris (D-01 s.d. D-10)
ok 36 - WAJIB 3: DECISIONS.md = 10 baris (D-01 s.d. D-10)
  ---
  duration_ms: 0.453183
  type: 'test'
  ...
# Subtest: AGENTS.md dipotong per judul "\#\# <n>." menjadi 9 bagian dengan teks
ok 37 - AGENTS.md dipotong per judul "\#\# <n>." menjadi 9 bagian dengan teks
  ---
  duration_ms: 0.436829
  type: 'test'
  ...
# Subtest: DECISIONS.md versi PR ini (D-14, D-15, D-16) terbaca 15 baris tanpa peringatan; D-13 dicadangkan
ok 38 - DECISIONS.md versi PR ini (D-14, D-15, D-16) terbaca 15 baris tanpa peringatan; D-13 dicadangkan
  ---
  duration_ms: 0.476596
  type: 'test'
  ...
# Subtest: parseWarnings terisi bila format rusak
ok 39 - parseWarnings terisi bila format rusak
  ---
  duration_ms: 0.612035
  type: 'test'
  ...
# Subtest: splitRow tidak memotong pipa di dalam `kode` atau \\|
ok 40 - splitRow tidak memotong pipa di dalam `kode` atau \\|
  ---
  duration_ms: 0.089392
  type: 'test'
  ...
# Subtest: STATUS.md: baris Diperbarui dan penanda usang > 48 jam
ok 41 - STATUS.md: baris Diperbarui dan penanda usang > 48 jam
  ---
  duration_ms: 0.658392
  type: 'test'
  ...
# Subtest: seats.json repo: 8 kursi, models K-06, Tuti dan Romlah Opus 5.5, Sobirin tanpa model
ok 42 - seats.json repo: 8 kursi, models K-06, Tuti dan Romlah Opus 5.5, Sobirin tanpa model
  ---
  duration_ms: 0.541097
  type: 'test'
  ...
# Subtest: N-g: judul "\#\# 3.1" tetap di dalam bagian 3; butir bersarang digabung ke induknya
ok 43 - N-g: judul "\#\# 3.1" tetap di dalam bagian 3; butir bersarang digabung ke induknya
  ---
  duration_ms: 1.303278
  type: 'test'
  ...
# Subtest: server: 10 endpoint baca menjawab 200 + JSON, tanpa CORS, tanpa token
ok 44 - server: 10 endpoint baca menjawab 200 + JSON, tanpa CORS, tanpa token
  ---
  duration_ms: 60.79548
  type: 'test'
  ...
# Subtest: server: Host/Origin di luar allowlist → 403; lintas situs → 403; POST → 405; path lain → 404
ok 45 - server: Host/Origin di luar allowlist → 403; lintas situs → 403; POST → 405; path lain → 404
  ---
  duration_ms: 23.305665
  type: 'test'
  ...
# Subtest: server: index.html disajikan dengan CSP berbasis hash dan tanpa CORS
ok 46 - server: index.html disajikan dengan CSP berbasis hash dan tanpa CORS
  ---
  duration_ms: 10.908858
  type: 'test'
  ...
# Subtest: klien GitHub: hanya GET, token hanya ke api.github.com, ETag dipakai (304) di siklus kedua
ok 47 - klien GitHub: hanya GET, token hanya ke api.github.com, ETag dipakai (304) di siklus kedua
  ---
  duration_ms: 8.924688
  type: 'test'
  ...
# Subtest: GitHub gagal → snapshot lama dipertahankan, githubOk=false
ok 48 - GitHub gagal → snapshot lama dipertahankan, githubOk=false
  ---
  duration_ms: 5.404668
  type: 'test'
  ...
# Subtest: cek identitas token: bot diterima, akun Owner ditolak
ok 49 - cek identitas token: bot diterima, akun Owner ditolak
  ---
  duration_ms: 0.564759
  type: 'test'
  ...
# Subtest: config: bind hanya Tailscale/loopback; token classic ditolak; pesan galat tanpa token
ok 50 - config: bind hanya Tailscale/loopback; token classic ditolak; pesan galat tanpa token
  ---
  duration_ms: 1.053729
  type: 'test'
  ...
# Subtest: index.html repo: tiga skrip inline, hash CSP cocok, tanpa handler inline (on...=) dan tanpa sumber eksternal
ok 51 - index.html repo: tiga skrip inline, hash CSP cocok, tanpa handler inline (on...=) dan tanpa sumber eksternal
  ---
  duration_ms: 2.403871
  type: 'test'
  ...
1..51
# tests 51
# suites 0
# pass 51
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 657.382207
EXIT test=0
```
