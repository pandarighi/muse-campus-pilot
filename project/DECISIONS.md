# DECISIONS

Keputusan tidak dihapus. Keputusan yang berubah ditandai "digantikan oleh D-xx".

| ID | Tanggal | Keputusan | Diputuskan oleh |
|---|---|---|---|
| D-01 | 2026-11-28 | Pilot "Form Permintaan Proyek" = beban uji alur, boleh dibuang | Owner |
| D-02 | 2026-11-28 | Stack Next.js (TypeScript) + PostgreSQL Neon, deploy Vercel Hobby (non-komersial) | Owner |
| D-03 | 2026-11-28 | Staging otomatis, produksi diklik Owner (Gate 5) | Owner |
| D-04 | 2026-11-28 | Bahasa Indonesia, nama "Pilot Form Proyek", tanpa logo, warna netral, data dummy | Owner |
| D-05 | 2026-11-28 | Akun admin pertama dibuat saat implementasi, kredensial diserahkan ke Owner | Owner |
| D-06 | 2026-11-28 | Mission Control = GitHub repo ini; jalur darurat = remote desktop lewat Tailscale | Owner |
| D-07 | 2026-11-28 | Pilot dijalankan dengan aturan Campus (AGENTS.md) | Owner |
| D-08 | 2026-11-28 | Gate 2 menjadi approval pertama lewat PR + merge Owner | Owner |
| D-09 | 2026-11-28 | Gate 1 disetujui lewat chat sebelum mekanisme GitHub ada; dikukuhkan dengan merge PR kerangka | Owner |
| D-10 | 2026-11-28 | Sisi agent memakai akun `pandarighi-bot`; akun Owner hanya di perangkat Owner; ruleset main: PR wajib, approval 1 + Code Owners, dismiss stale, blok force push/hapus | Owner |
| D-11 | 2026-12-01 | K-07 disetujui: satu token fine-grained akun bot (izin sesuai KJT-LIVE-DESIGN §3.1: Metadata R, Contents R, Issues R/W, Pull requests R, Checks/Commit statuses/Deployments R, lainnya tanpa izin) boleh disimpan di laptop server (environment variable atau secret store OS), dipasang Owner sendiri. Pengecualian khusus atas AGENTS.md §8 untuk token ini saja; AGENTS.md tidak diubah. Token tidak boleh ada di repo, file konfigurasi yang di-commit, log, atau respons API | Owner (Issue #13) |
| D-12 | 2026-12-01 | K-06: daftar model di `korporat-jaya-terus/seats.json` memakai nama persis di pemilih model claude.ai: Sonnet 4.5, Haiku 4.5, Opus 5.5. Penetapan: Romlah (Perencana) dan Tuti (Coder) → Opus 5.5; Ujang (Peninjau) → Sonnet 4.5; Cecep, Aceng, Asep, Marni → Haiku 4.5; Sobirin (Koordinator, Muse) tanpa model | Owner (Issue #13) |
