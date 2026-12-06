# Daftar label proyek — Task #30 (Tahap 2a)

Dibuat oleh koordinator/bot lewat browser GitHub (Issues → Labels → New label), BUKAN lewat server.
Token baca tidak bisa menulis. Tidak ada label yang dibuat author.

Warna: usulan semantik (desain dan AGENTS.md tidak menetapkan warna resmi). Empat kelompok supaya mudah dibedakan:
- Item dan sumber: biru/teal
- Status: urutan "lampu" (abu → kuning → ungu → salmon → oranye → hijau)
- Gate: satu keluarga cokelat (gate gelap, gate:<n> muda)
- Blokir: merah tua

| # | Nama | Warna (hex) | Deskripsi (maks. 100 karakter, untuk kolom Description) | Alasan warna |
|---|---|---|---|---|
| 1 | task | 0052cc | Issue Task (AGENTS.md §3.1) | Biru tua: penanda jenis item, netral |
| 2 | status:inbox | ededed | Task masuk, belum diambil Muse | Abu: belum bergerak |
| 3 | status:working | fbca04 | Sedang dikerjakan; DoD hanya boleh diubah Owner (§3.2) | Kuning: sedang berjalan |
| 4 | status:review | 5319e7 | Menunggu putusan reviewer terpisah | Ungu: tahap tinjauan, beda dari kerja/selesai |
| 5 | status:rework | e99695 | Kembali ke author setelah FAIL (maks. 2 kali) | Salmon: perlu perbaikan, belum gawat |
| 6 | status:need-human | d93f0b | Butuh keputusan Owner (UNCERTAIN / rework > 2) | Oranye: perhatian Owner |
| 7 | status:done | 0e8a16 | Selesai setelah PR di-merge Owner (audit A-2) | Hijau: selesai |
| 8 | usulan | c5def5 | Issue usulan agent; dikerjakan setelah Owner memberi mulai | Biru muda: belum sah |
| 9 | sumber:kjt | bfdadc | Dibuat dari halaman KJT; baris pertama [KJT] (audit A-3) | Teal pucat: asal item |
| 10 | mulai | 006b75 | Hanya Owner yang memasang; memulai usulan (§2.7, audit A-1) | Teal tua: sinyal Owner, kontras dengan usulan |
| 11 | gate | 6f4e37 | PR/Task gate; hanya Owner yang menetapkan (D-14, audit A-5..A-7) | Cokelat tua: kelas gate |
| 12 | gate:1 | d4a373 | Gate 1: PRD | Cokelat muda: angka gate, satu keluarga |
| 13 | gate:2 | d4a373 | Gate 2: Desain | idem |
| 14 | gate:3 | d4a373 | Gate 3: Arsitektur + DB | idem |
| 15 | gate:4 | d4a373 | Gate 4: Hasil QA + Security | idem |
| 16 | gate:5 | d4a373 | Gate 5: Deploy produksi | idem |
| 17 | blokir:limit | b60205 | Batas pemakaian Claude tercapai; banner global (K-03) | Merah tua: pemblokir global |

Catatan:
- Label `peran:<x>` (misalnya peran:Backend) TIDAK dibuat sekarang. Label ini dibuat Muse saat triase sesuai kebutuhan (K-09). Sebutkan di PR bila ada yang dibuat.
- Setelah 17 label dibuat, audit bisa disalahgunakan untuk pertama kali (sebelumnya label belum ada). Audit live harus dijalankan ulang setelah pembuatan label (lihat PR-BODY-DRAFT.md).
- Saran (bukan keharusan): catat di PR siapa yang membuat label dan kapan. Event pembuatan label tidak muncul di /issues/events.
