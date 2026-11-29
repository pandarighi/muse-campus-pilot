# SPEC v1 — Desain Gate 2 Pilot Form Proyek

| Kunci | Nilai |
|---|---|
| Versi | **v1.0** (2026-11-29) |
| Task | #3 · Peran: Designer (UI/UX & Product Design) · Risiko: MEDIUM |
| Gate | 2 — Desain. Approval mengikat ke isi file ini pada commit yang di-merge Owner. |
| Mengacu | `docs/prd/PRD-v0.1.md` (Gate 1), canvas wireframe di `docs/design/DESIGN-LINK.md` |
| Sifat | Wireframe netral untuk Arsitek dan Frontend, **bukan** desain visual final |

Bila canvas dan file ini berbeda, **file ini yang berlaku**. Perubahan setelah merge = versi baru (v1.1, v2) lewat PR baru.

**Legenda:** §1 = keputusan Owner. Item bertanda (usulan) boleh diubah Arsitek di Gate 3. Sisanya isi desain Designer, termasuk tambahan di luar canvas: pesan galat tambahan, teks "Memuat prospek…", layar "Prospek tidak ditemukan", toast "Catatan ditambahkan.", toast hilang ±5 detik, dan tombol "Muat lebih banyak" di HP.

---

## 1. Keputusan desain yang disetujui Owner

| No | Keputusan |
|---|---|
| G2-1 | Status prospek diubah lewat **pilihan (select) + tombol Simpan**, bukan seret-lepas. |
| G2-2 | Login admin memakai **email + kata sandi**, tanpa "Lupa kata sandi" dan tanpa pendaftaran (reset oleh Owner). Melengkapi PRD F-04: jenis kredensial ditetapkan di sini; mekanisme sesi tetap ditetapkan Arsitek. |
| G2-3 | **Tidak ada tautan** ke halaman admin dari halaman publik. |
| G2-4 | Pilihan kisaran anggaran dan target waktu persis seperti di §5.2. |
| G2-5 | Catatan internal maksimal **1.000 karakter**. |
| G2-6 | Di HP, detail prospek menampilkan **Status dulu**, lalu Brief, lalu Catatan. |

## 2. Status prospek (berlaku di semua layar)

Lima status, dengan urutan tampil tetap:

| Urutan | Nama (persis) | Nilai simpan (usulan) | Chip latar / teks |
|---|---|---|---|
| 1 | Baru | `baru` | #DBEAFE / #1E3A8A |
| 2 | Dihubungi | `dihubungi` | #FEF3C7 / #78350F |
| 3 | Negosiasi | `negosiasi` | #EDE9FE / #4C1D95 |
| 4 | Deal | `deal` | #DCFCE7 / #14532D |
| 5 | Batal | `batal` | #EEF0F2 / #424A53 |

Aturan:
- Brief baru selalu berstatus **Baru**.
- Alur umum Baru → Dihubungi → Negosiasi → Deal / Batal, tetapi status **bebas dipindah** ke status mana pun (PRD F-06).
- Setiap perubahan status dicatat di **riwayat status** beserta waktunya.
- Chip status **selalu bertuliskan nama status**; warna hanya pendukung.
- Nama status sama persis di chip, filter, select, riwayat, dan toast. Nama lain (mis. "Selesai", "Ditolak") tidak dipakai.
- Nilai simpan hanya usulan; skema akhir ditetapkan Arsitek/DB di Gate 3.

## 3. Peta layar

| ID | Layar | Fitur PRD | Alamat (usulan) | State yang wajib dibuat |
|---|---|---|---|---|
| L-01 | Halaman depan | F-01 | `/` | Normal |
| L-02 | Formulir brief | F-02 | `/ajukan` | Kosong, galat per kolom, ringkasan galat, mengirim, gagal server |
| L-03 | Terima kasih | F-03 | `/ajukan/terkirim` | Normal (tanpa data pribadi) |
| A-01 | Login admin | F-04 | `/admin/masuk` | Normal, kredensial salah, sesi berakhir, memproses, terjeda sementara |
| A-02 | Daftar prospek | F-05 | `/admin` | Ada data, filter aktif, hasil cari kosong, belum ada prospek, memuat |
| A-03 | Detail prospek | F-06, F-07 | `/admin/prospek/[id]` | Normal, status tersimpan (toast), catatan kosong, gagal simpan, prospek tidak ditemukan |

## 4. Alur

**Klien:** L-01 → tombol "Ajukan Proyek" → L-02 → Kirim → valid: L-03.
- Tidak valid: tetap di L-02, isian tidak hilang, ringkasan galat muncul di atas form dan menerima fokus.
- Honeypot terisi atau batas kiriman per IP terlewati: server menolak dengan pesan umum (§5.2).

**Admin:** `/admin` tanpa sesi → A-01 → A-02 → A-03 → ubah status / tambah catatan → kembali ke daftar.
- Halaman dan API admin tanpa sesi ditolak (redirect ke A-01 atau 401/403, sesuai PRD F-04).

- Sesi habis: kembali ke A-01 dengan pesan sesi berakhir; setelah login diarahkan ke halaman terakhir.

---

## 5. Spesifikasi per layar

Semua layar publik (L-01, L-02, L-03) menampilkan **banner pilot** di paling atas:
> Ini aplikasi pilot untuk uji coba. Mohon isi dengan data contoh, jangan data asli.

Versi HP (<640px) boleh memakai teks pendek: "Aplikasi pilot. Isi dengan data contoh."

Copy banner ini adalah penyempurnaan dari copy banner di PRD F-01 ("Pilot uji — jangan isi data asli"); maknanya sama.

Header publik: teks "Pilot Form Proyek" (tanpa logo). Tidak ada tautan ke admin (G2-3).

### 5.1 L-01 Halaman depan — `/`

Struktur, dari atas:
1. Banner pilot
2. Header: "Pilot Form Proyek" + tombol primer "Ajukan Proyek" (desktop)
3. Hero
   - H1: **Punya ide website atau aplikasi? Ceritakan kebutuhan Anda.**
   - Teks: "Isi brief singkat sekitar 3 menit. Kami pelajari kebutuhan Anda, lalu menghubungi Anda untuk diskusi lebih lanjut."
   - Tombol primer: "Ajukan Proyek" → `/ajukan`
4. H2 "Layanan yang bisa Anda ajukan" — 3 kartu (H3 + teks):
   - **Website Company Profile** — Halaman resmi untuk memperkenalkan usaha, layanan, dan kontak Anda.
   - **Toko Online** — Katalog produk dan pemesanan untuk menjual langsung ke pelanggan.
   - **Aplikasi Web** — Sistem khusus untuk proses bisnis Anda, misalnya pendaftaran atau pengelolaan data.
5. H2 "Cara kerjanya" — 3 langkah (label "Langkah n" + H3 + teks):
   - Langkah 1 · **Isi brief** — Ceritakan jenis proyek, kisaran anggaran, dan target waktu.
   - Langkah 2 · **Kami pelajari** — Tim kami membaca brief dan menyiapkan pertanyaan bila perlu.
   - Langkah 3 · **Kami hubungi** — Kami menghubungi lewat email atau WhatsApp untuk diskusi.
6. H2 "Siap memulai?" — "Brief tidak mengikat. Anda bisa berdiskusi dulu sebelum memutuskan." + tombol primer "Ajukan Proyek"
7. Footer: "© 2026 Pilot Form Proyek · Aplikasi uji coba. Data di aplikasi ini tidak dipakai untuk kegiatan bisnis."

HP: satu kolom, kartu bertumpuk, tombol selebar layar.

### 5.2 L-02 Formulir brief — `/ajukan`

Struktur:
1. Banner pilot, header, tautan "← Kembali ke halaman depan" (HP: "← Kembali")
2. H1: **Ajukan Proyek**
3. Teks: "Isi brief di bawah ini. Kolom bertanda "(wajib)" harus diisi."
4. Ringkasan galat (hanya setelah Kirim gagal)
5. Grup **Tentang Anda**, lalu grup **Tentang proyek**, lalu persetujuan dan tombol
6. Desktop: panel samping H2 "Setelah Anda mengirim": Brief Anda tersimpan. / Kami pelajari kebutuhan Anda. / Kami hubungi lewat email atau WhatsApp. / Data hanya dipakai untuk menghubungi Anda terkait permintaan ini.

**Field** (urutan tampil):

| Field | Label | Kontrol | Wajib | Aturan validasi (klien + server) | Pesan galat per kolom |
|---|---|---|---|---|---|
| nama | Nama lengkap (wajib) | input teks | Ya | Tidak kosong setelah trim; maks 100 karakter | "Nama lengkap wajib diisi." |
| email | Email (wajib) | input `type="email"` | Ya | Format email valid; maks 254 karakter | Kosong: "Email wajib diisi." · Salah: "Format email belum benar. Contoh: nama@domain.com" |
| whatsapp | Nomor WhatsApp (opsional) | input `type="tel"`, placeholder `08xxxxxxxxxx`, petunjuk "Isi bila ingin dihubungi lewat WhatsApp." | Tidak | Bila diisi: hanya angka, spasi, `-`, `+`; 9–15 digit | "Nomor WhatsApp belum benar. Contoh: 0812-0000-0000" |
| perusahaan | Nama perusahaan (opsional) | input teks | Tidak | Maks 100 karakter | "Nama perusahaan maksimal 100 karakter." |
| jenis | Jenis proyek (wajib) | select, opsi awal "Pilih jenis proyek" | Ya | Salah satu: Website Company Profile, Toko Online, Aplikasi Web, Lainnya | "Pilih jenis proyek." |
| anggaran | Kisaran anggaran (wajib) | select, opsi awal "Pilih kisaran" | Ya | Salah satu: Di bawah Rp10 juta, Rp10–25 juta, Rp25–50 juta, Di atas Rp50 juta, Belum tahu | "Pilih kisaran anggaran." |
| target | Target waktu selesai (wajib) | select, opsi awal "Pilih target waktu" | Ya | Salah satu: Kurang dari 1 bulan, 1–3 bulan, 3–6 bulan, Fleksibel | "Pilih target waktu." |
| deskripsi | Deskripsi kebutuhan (wajib) | textarea + penghitung "n / 2.000"; petunjuk "Ceritakan tujuan, fitur utama, dan contoh website yang Anda suka. Minimal 30, maksimal 2.000 karakter." | Ya | 30–2.000 karakter setelah trim | Kurang: "Deskripsi minimal 30 karakter. Saat ini n karakter." · Lebih: "Deskripsi maksimal 2.000 karakter." |
| persetujuan | Saya setuju data ini dipakai untuk menghubungi saya terkait permintaan proyek ini. (wajib) | checkbox | Ya | Harus dicentang | "Centang persetujuan untuk mengirim brief." |
| honeypot | (tidak terlihat) | input tersembunyi | — | Harus kosong; terisi = ditolak server | Pesan umum (di bawah) |

Catatan:
- Opsi "Website Company Profile" = jenis "company profile" di PRD F-02.
- Batas panjang nama/email/perusahaan dan pola WhatsApp adalah usulan desain; Arsitek boleh menyesuaikan di Gate 3 tanpa mengubah perilaku layar.
- Server mengulang semua validasi; klien tidak dipercaya.

**Tombol:** primer "Kirim Brief". Saat diproses berubah menjadi "Mengirim…", nonaktif, tidak bisa ditekan dua kali.

**Ringkasan galat** (di atas form, `role="alert"`, menerima fokus):
- Judul H2: "Ada n isian yang perlu diperbaiki"
- Daftar tautan ke tiap kolom bermasalah, format "Label: pesan singkat" (contoh: "Email: format belum benar", "Deskripsi kebutuhan: minimal 30 karakter").

**Gagal server / ditolak anti-spam** (pesan umum, tanpa menyebut penyebab):
> Brief belum bisa dikirim. Coba lagi beberapa menit lagi.

Isian tidak hilang pada semua kasus gagal.

### 5.3 L-03 Terima kasih — `/ajukan/terkirim`

- Banner pilot, header
- H1: **Terima kasih, brief Anda sudah kami terima** (menerima fokus otomatis saat halaman terbuka)
- Teks: "Kami akan mempelajari kebutuhan Anda dan menghubungi Anda lewat kontak yang Anda isi."
- Tombol sekunder: "Kembali ke halaman depan" → `/`
- **Tidak menampilkan ulang** nama, email, atau isi brief (PRD F-03).
- Desktop: kartu yang sama di tengah layar.

### 5.4 A-01 Login admin — `/admin/masuk`

- Header: "Pilot Form Proyek" (tanpa banner pilot; banner wajib hanya di layar publik)
- H1: **Masuk Admin**
- Field: "Email" (`type="email"`), "Kata sandi" (`type="password"`) + tombol "Tampilkan" (`aria-pressed`, label berubah "Sembunyikan" saat aktif)
- Tombol primer: "Masuk" (saat diproses: "Memproses…", nonaktif)
- Teks kecil: "Hanya untuk admin."
- Tidak ada pendaftaran dan tidak ada "Lupa kata sandi" (G2-2).

| State | Pesan |
|---|---|
| Kredensial salah | "Email atau kata sandi salah. Periksa lalu coba lagi." (umum, tidak menyebut mana yang salah) |
| Sesi berakhir | "Sesi Anda berakhir. Silakan masuk lagi." |
| Terjeda setelah gagal berulang | "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." |

Batas percobaan dan lama jeda ditetapkan Arsitek dan Security.

### 5.5 A-02 Daftar prospek — `/admin`

Header admin (semua layar admin setelah login): "Pilot Form Proyek · Admin" + tombol sekunder "Keluar".

Struktur:
1. H1: **Prospek**
2. Filter status: tombol dengan jumlah, `aria-pressed`, satu aktif sekaligus. Urutan: Semua · Baru · Dihubungi · Negosiasi · Deal · Batal. Format label "Status · n". Angka berikut hanya **ilustrasi** dari canvas dan tidak cocok dengan 6 baris data dummy di bawah: Semua · 12, Baru · 4, Dihubungi · 3, Negosiasi · 2, Deal · 2, Batal · 1. Di aplikasi, angka dihitung dari data.
3. Kotak cari: label "Cari prospek", `type="search"`, placeholder "Nama atau email". Mencari di nama dan email; bisa digabung dengan filter status.
4. Info: "Urut dari yang terbaru. Menampilkan a–b dari n."
5. Desktop/tablet: **tabel**, kolom: Masuk · Nama · Email · Jenis proyek · Anggaran · Status (chip) · Aksi ("Lihat" → A-03). Header kolom `<th scope="col">`.
6. Pagination: tombol "Sebelumnya" / "Berikutnya" (nonaktif di ujung). Usulan 20 baris per halaman; jumlah final ditetapkan Arsitek.
7. HP: **kartu** per prospek — nama, chip status, "Jenis · Anggaran", "Masuk {tanggal}"; seluruh kartu adalah tautan ke A-03. Filter status bisa digeser ke samping. Tombol "Muat lebih banyak" menggantikan pagination.

Format tanggal: "28 Nov 2026, 14.05" (WIB).

| State | Tampilan |
|---|---|
| Belum ada prospek | "Belum ada prospek." + "Brief yang dikirim dari halaman depan akan muncul di sini." |
| Hasil cari/filter kosong | "Tidak ada prospek yang cocok dengan pencarian Anda." |
| Memuat | Kerangka baris/kartu, diumumkan "Memuat prospek…" |

Contoh data dummy (hanya untuk mockup/seed, bukan data asli):

| Masuk | Nama | Email | Jenis | Anggaran | Status |
|---|---|---|---|---|---|
| 28 Nov 2026, 14.05 | Budi Contoh | budi@contoh.test | Toko Online | Rp10–25 juta | Baru |
| 27 Nov 2026, 09.40 | Sari Uji | sari@contoh.test | Website Company Profile | Di bawah Rp10 juta | Baru |
| 26 Nov 2026, 16.22 | Andi Dummy | andi@contoh.test | Aplikasi Web | Rp25–50 juta | Dihubungi |
| 25 Nov 2026, 11.10 | CV Contoh Jaya | jaya@contoh.test | Aplikasi Web | Di atas Rp50 juta | Negosiasi |
| 24 Nov 2026, 08.55 | Rina Contoh | rina@contoh.test | Toko Online | Belum tahu | Deal |
| 23 Nov 2026, 19.30 | Dodi Uji | dodi@contoh.test | Lainnya | Di bawah Rp10 juta | Batal |

### 5.6 A-03 Detail prospek — `/admin/prospek/[id]`

Atas: tautan "← Daftar prospek" (HP: "← Daftar"), H1 = nama prospek, chip status saat ini, "Masuk {tanggal}".

Desktop (≥1024px) **dua kolom**:
- Kiri — H2 **Brief klien**: Email, WhatsApp, Perusahaan, Jenis proyek, Kisaran anggaran, Target waktu, Deskripsi kebutuhan, "Persetujuan penggunaan data: Ya". Field opsional kosong ditampilkan "—".
- Kanan — H2 **Status** lalu H2 **Catatan internal**.

HP (<640px) dan tablet: satu kolom, urutan **Status → Brief klien → Catatan internal** (G2-6). Catatan: keputusan Owner G2-6 hanya untuk HP; perluasan urutan ini ke tablet adalah pilihan Designer, bukan keputusan Owner.

**Panel Status:**
- Label "Ubah status", select berisi 5 status (§2), terpilih status saat ini
- Tombol primer "Simpan" (HP: "Simpan status"); nonaktif bila pilihan sama dengan status saat ini
- Berhasil: toast "Status diperbarui menjadi {Status}." dan chip di atas ikut berubah
- Gagal: "Status belum tersimpan. Coba lagi." (`role="alert"`), pilihan tidak hilang
- H3 **Riwayat status**: "{Status} · {tanggal}", terbaru di atas; entri pertama selalu "Baru · {waktu masuk}"

**Catatan internal** (PRD F-07, G2-5):
- Label "Catatan baru", textarea + penghitung "n / 1.000"
- Petunjuk: "Catatan tidak bisa diedit atau dihapus setelah disimpan. Maksimal 1.000 karakter."
- Tombol sekunder "Tambah catatan"; validasi 1–1.000 karakter setelah trim (kosong: "Catatan belum diisi."; lebih: "Catatan maksimal 1.000 karakter.")
- Berhasil: toast "Catatan ditambahkan.", textarea dikosongkan
- Gagal: "Catatan belum tersimpan. Coba lagi." (`role="alert"`), isi textarea tidak hilang
- Linimasa: tanggal + isi, **terbaru di atas**, tanpa tombol edit atau hapus
- State kosong: "Belum ada catatan."

**Prospek tidak ditemukan:** H1 "Prospek tidak ditemukan" + tautan "← Daftar prospek".

---

## 6. Komponen

| Komponen | Spesifikasi |
|---|---|
| Tombol primer | Latar #1D4ED8, teks putih, tinggi 44px. Satu aksi utama per area. |
| Tombol sekunder | Garis (outline) #1D4ED8 pada latar putih, tinggi 44px. |
| Field | Teks, email, telepon, select, textarea dengan penghitung, checkbox. Label selalu terlihat di atas field; penanda wajib berupa teks "(wajib)", penanda opsional "(opsional)". |
| Pesan galat | Per kolom (di bawah field) + ringkasan galat di atas form. |
| Banner pilot | Di semua layar publik (§5). |
| Chip status | Teks nama status + warna pendukung (§2). |
| Filter status | Tombol dengan jumlah, `aria-pressed`. |
| Kotak cari | `type="search"`, label terlihat. |
| Tabel prospek / kartu prospek | Tabel di ≥640px, kartu di <640px. |
| Panel status | Select + Simpan + riwayat status. |
| Linimasa catatan | Terbaru di atas, tanpa edit/hapus. |
| Toast | Konfirmasi singkat setelah simpan, `aria-live="polite"`, hilang sendiri ±5 detik. |

**Gaya dasar:** font Inter; teks #1F2328; teks sekunder #57606A; aksen biru #1D4ED8; latar #F6F7F9; tanpa logo; warna netral (PRD §7).

**Breakpoint:**
- HP <640px: satu kolom, tombol utama selebar layar.
- Tablet 640–1023px: satu kolom, lebar konten maks 720px.
- Desktop ≥1024px: form maks 720px + panel samping; area admin maks 1120px; detail prospek dua kolom.

## 7. Aksesibilitas

- `lang="id"` di semua halaman; **satu H1 per layar**; urutan judul berurutan (H1 → H2 → H3).
- Setiap input punya `<label>` terlihat. Petunjuk dan galat ditautkan lewat `aria-describedby`; field galat diberi `aria-invalid="true"`.
- Kirim gagal: fokus pindah ke ringkasan galat (`role="alert"`) yang berisi tautan ke tiap kolom bermasalah.
- Penanda wajib berupa teks "(wajib)", tidak hanya tanda bintang.
- Honeypot disembunyikan dari pembaca layar dan keyboard (`aria-hidden="true"`, `tabindex="-1"`, `autocomplete="off"`).
- Kontras teks minimal 4.5:1; batas field minimal 3:1. Status tidak dibedakan oleh warna saja.
- Target sentuh minimal 44×44px. Fokus keyboard terlihat jelas (garis 2px biru #1D4ED8 dengan jarak 2px).
- Tabel memakai `<th scope>`. Filter status memakai `aria-pressed`.
- Toast dan hasil simpan diumumkan lewat `aria-live="polite"`; galat simpan memakai `role="alert"`.
- Tombol ikon punya `aria-label`.
- Pesan login salah dibuat umum.
- L-03: fokus otomatis ke H1 saat halaman terbuka.

## 8. Di luar lingkup SPEC ini

Mengikuti PRD §4: notifikasi, multi-admin/peran, portal klien, upload file, pembayaran, CRM/ekspor/analitik, CMS/blog, multi-bahasa. Juga di luar Gate 2: desain visual final, skema DB, metode sesi, batas rate-limit (Gate 3).

## 9. Riwayat versi

| Versi | Tanggal | Task | Perubahan |
|---|---|---|---|
| v1.0 | 2026-11-29 | #3 | Versi pertama dari canvas wireframe Gate 2 + 6 keputusan Owner. Termasuk rework 1 (legenda, catatan G2-2, banner, angka filter ilustrasi, contoh WhatsApp/email dummy, catatan tablet G2-6). |
