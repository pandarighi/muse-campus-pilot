# PRD v0.1 — Pilot Form Proyek

Status: **DISETUJUI Gate 1** (2026-11-28, lewat chat; dikukuhkan dengan merge PR kerangka, lihat D-09)
Sumber asli: Claude Doc https://claude.ai/artifact/F6FDzrjgymvrou4LMsxyQZ. Mulai sekarang file ini yang berlaku.
> Catatan: diperbarui pada Task #3 (Gate 2, 2026-11-29) hanya untuk menyamakan status prospek dengan desain (`docs/design/SPEC-v1.md`): Baru, Dihubungi, Negosiasi, Deal, Batal. Keputusan Gate 1 lainnya tidak berubah.

## 0. Konteks
Pilot ini adalah beban uji untuk AI Campus versi Muse (Muse sebagai koordinator, Claude sebagai eksekutor). Aplikasinya boleh dibuang. Yang diukur adalah alurnya.

## 1. Masalah
Permintaan proyek datang lewat WhatsApp, DM, dan email yang tersebar, briefnya sering tidak lengkap, dan prospek mudah terlupa. Pilot ini menyediakan satu pintu masuk brief yang terstruktur dan satu dashboard status prospek.

## 2. Pengguna
- Calon klien (publik, tanpa login, dari HP)
- Admin/Owner (satu akun, login)

## 3. Fitur
- **F-01 Halaman depan**: judul layanan, 3 jenis layanan, tombol "Ajukan Proyek", banner "Pilot uji — jangan isi data asli".
- **F-02 Formulir brief**:
  - Wajib: nama, email, jenis proyek (company profile, toko online, aplikasi web, lainnya), kisaran anggaran, target waktu, deskripsi (30–2.000 karakter), centang persetujuan data.
  - Opsional: WhatsApp, perusahaan.
  - Validasi di klien dan server. Anti-spam: honeypot dan batas kiriman per IP.
- **F-03 Terima kasih**: tanpa menampilkan ulang data pribadi.
- **F-04 Login admin**: satu akun. Halaman/API admin tanpa sesi ditolak (redirect atau 401/403). Metode login ditetapkan Arsitek.
- **F-05 Daftar prospek**: urut terbaru, filter status (Semua + 5 status di F-06), cari nama/email, jumlah per status.
- **F-06 Detail + status**: 5 status, yaitu Baru, Dihubungi, Negosiasi, Deal, Batal. Alur umum Baru → Dihubungi → Negosiasi → Deal / Batal. Brief baru berstatus Baru. Status bebas dipindah, setiap perubahan tercatat dengan waktunya.
- **F-07 Catatan**: bertanda waktu, hanya bisa ditambah (tidak bisa diedit atau dihapus).

## 4. Tidak termasuk
Notifikasi email/WA/Telegram, multi-admin/peran, portal klien, upload file, pembayaran/invoice, CRM/ekspor CSV/analitik, CMS/blog, multi-bahasa.

**Anti-goal**: deploy produksi tanpa klik Owner, secret bocor, gate dilewati.


## 5. Non-fungsional
- Mobile-first, Bahasa Indonesia, HTTPS
- Hanya data dummy, dihapus saat pilot ditutup
- Secret hanya di env var yang dipasang Owner
- Vercel Hobby + Neon gratis (non-komersial)

## 6. Kriteria sukses
1. Setiap peran menghasilkan artefak.
2. Kelima gate disetujui Owner lewat PR.
3. Uji E2E lulus: kirim brief → tampil di dashboard → ubah status → tambah catatan.
4. Tidak ada temuan security high/critical yang terbuka.
5. Staging otomatis, produksi diklik Owner.
6. Catatan proses: waktu per peran, rework, titik macet Muse↔Claude, aturan Campus mana yang bertahan dan mana yang jebol.

## 7. Keputusan Owner di Gate 1
Default Muse dikonfirmasi. Bahasa Indonesia. Nama "Pilot Form Proyek", tanpa logo, warna netral. Data dummy. Akun admin pertama dibuat saat implementasi dan kredensialnya diserahkan ke Owner.
