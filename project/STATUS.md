# STATUS

Diperbarui: 2026-12-17 · oleh: Muse (koordinator)

## Posisi

- Proyek: Pilot Form Proyek (beban uji AI Campus versi Muse) + Korporat Jaya Terus (KJT)
- Gate 1 (PRD) disetujui 28 Nov 2026 · **Gate 2 (Desain) disetujui 29 Nov 2026** (PR #4; 5 status prospek: Baru, Dihubungi, Negosiasi, Deal, Batal)
- Dashboard Task #5 di-merge 30 Nov 2026 (PR #6) tetapi **tidak lagi dipakai untuk monitoring** (perbaikan overflow panel Gates DIBATALKAN 30 Nov; monitoring memakai halaman KJT)
- KJT: halaman statis di `korporat-jaya-terus/` (PR #10, 30 Nov 2026; tema Sakuga, mode gelap, semua agent Claude); desain data live di `docs/design/KJT-LIVE-DESIGN.md` (PR #12, 1 Des 2026; keputusan terbuka K-01–K-11)
- **Tahap 1 mode live baca-saja di-merge 1 Des 2026 (PR #14)**: `seats.json` + server baca-saja Node.js (10 endpoint GET, token server-side) + parser AGENTS.md/DECISIONS.md + mode live di halaman KJT; `npm test` 31 tes, 31 lolos; REVIEW: PASS putaran 2
- **Task #16 (perbaikan UI KJT) di-merge 1 Des 2026 (PR #17)**: logo "KJT", pill "Sakuga" dihapus dari header, efek animasi ala Sakuga (CSS-only, tanpa dependensi baru); REVIEW: PASS tanpa blocking; Issue #16 ditutup bot
- **Task #19 (efek Sakuga KJT) di-merge 2 Des 2026 (PR #20)**: tooltip.js + button.js Sakuga VFX (MIT, commit 58e1fae) di-inline ke halaman KJT; tooltip pada avatar kursi + tombol bantuan "?"; efek klik penuh pada tombol utama, tenang pada tombol lain; REVIEW: PASS tanpa blocking; Issue #19 ditutup bot
- **Task #22 (tes CSP 3 skrip) di-merge 2 Des 2026 (PR #23)**: tes CSP diperbarui dari satu ke tiga skrip inline (2 vendor Sakuga byte-identik upstream + 1 aplikasi), hash CSP diverifikasi per blok; `npm test` 31/31; REVIEW: PASS tanpa blocking; Issue #22 ditutup bot
- **Task #27 (tes parser DECISIONS.md 15 baris) di-merge 2 Des 2026 (PR #28)**: tes parser diperbarui dari 12 ke 15 baris keputusan (D-14/D-15/D-16), D-13 ditegaskan tidak ada (dicadangkan untuk G2-1–G2-6), D-15 dicek memuat "Digantikan oleh D-16"; `npm test` 31/31 (sebelumnya 30/1); REVIEW: PASS tanpa blocking; Issue #27 ditutup bot
- **Tahap 2a (audit baca-saja A-1 s.d. A-7, Task #30) di-merge 6 Des 2026 (PR #31)**: 17 label proyek dibuat (task, status:*, usulan, sumber:kjt, mulai, gate, gate:1–5, blokir:limit); server menghitung A-1/A-2/A-3/A-5/A-6/A-7 tiap siklus polling dengan token baca saja; banner anomali di halaman KJT; A-4 terbukti READABLE (Issue #22, HTTP 200, viewer pandarighi-bot, totalCount 2, exit 0); audit ulang pasca-label 0 anomali; `npm test` 51/51 (31 lama + 20 baru); REVIEW: PASS (Commit: 44b6853) setelah UNCERTAIN + REWORK: PASS; Issue #30 ditutup bot
- **Task #33 (perbaikan CRLF permanen) di-merge 13 Des 2026 (PR #34)**: `.gitattributes` `korporat-jaya-terus/index.html text eol=lf` + `buildIndex` menormalisasi akhir baris (`/\r\n?/g`, CR tunggal ikut) hanya untuk hash CSP; 2 tes baru, `npm test` 53/53; REVIEW: PASS tanpa blocking; verifikasi laptop Owner langkah 0–6 selesai (checkout ulang wajib hapus file dulu; mode live dari HP tanpa konversi manual); Issue #33 ditutup bot. Konversi CRLF→LF manual tidak diperlukan lagi
- **Tahap 2b-e (mode e tautan pra-isi Issue, Task #36) di-merge 13 Des 2026 (PR #37, merge commit 1cf8a6e)**: composer live aktif membangun URL pra-isi `issues/new` (judul/badan berawalan `[KJT]`/baris `Peran:`/label `usulan,sumber:kjt`, batas URL 6.000, panel pratinjau + peringatan publik/Submit Owner/`mulai` D-16, penjaga klik ganda); `validity()` basis (i) ditangguhkan selama mode e (semua Issue wajib `mulai` Owner), Approval Queue menampilkan Issue Owner belum sah, pengecualian A-3 untuk label manual Owner; server tetap baca-saja tanpa token tulis; `npm test` 86/86; REVIEW: PASS (Commit: 56b8633) setelah rework 1 (N-1 judul emoji, N-2 mention code span) FAIL B-1 (backtick lintas blok) lalu rework 2 (per baris + N-9 `_@nama_` + pengunci toast); verifikasi laptop/HP Owner DoD 7 langkah 1–7 selesai 13–14 Des 2026 (Issue uji #38; label tidak terpasang otomatis lewat aplikasi GitHub sehingga dipasang manual Owner tanpa A-3; teks 7.000 ditolak jelas, URL 5904 tampil pratinjau); Issue #36 ditutup bot
- **Task #41 (kartu chat scroll sendiri) di-merge 17 Des 2026 (PR #42, merge commit 0ab7d76)**: chat #umum/channel Task jadi kartu scroll internal, composer + Kirim selalu terlihat, dibuka di pesan terbaru, polling tidak melompat saat membaca ke atas (penanda "↓ Pesan baru"); `npm test` 96/96; REVIEW: PASS (Commit: aff25e6) tanpa blocking; tinggi kartu HP 46–52dvh (header memakan ruang, usul Task lanjutan header ringkas); verifikasi HP Owner 17 Des 2026 (Live, composer terlihat, terbaru di bawah); Issue #41 ditutup bot
- PR aktif: tidak ada · Issue terbuka: #40 (pilot peran desain banner anomali, gate:2)

## Berikutnya

1. Tahap 2b-d2 (GitHub App) — Owner menyiapkan App (nama TBD, instal hanya di repo ini, PEM di OS secret store); Issue terpisah dibuat Owner; mode e dipertahankan sebagai fallback
2. Token baca D-11 berlaku s.d. 31 Des 2026 — perpanjang/ganti sebelum tanggal itu
3. Follow-up Task #3 (belum di-Issue-kan): selaraskan PRD F-04 dengan SPEC G2-2; catat G2-1–G2-6 di DECISIONS.md dari D-13; perbarui judul DESIGN-LINK.md "(DITAHAN)"; bawa catatan teknis Gate 3; catat aturan "putusan review wajib diposting sebagai komentar PR" di AGENTS.md atau DECISIONS.md

## Terblokir

- Tahap 2b-d2 menunggu GitHub App disiapkan Owner
- Run pertama server sudah selesai (live 1 Des 2026, S-05 lengkap 2–3 Des 2026)
