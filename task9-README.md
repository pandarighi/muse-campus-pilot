# Korporat Jaya Terus — Mockup Statis

Task: #9 · Peran: Frontend · Risiko: MEDIUM

Halaman ini adalah **mockup statis** dari "Korporat Jaya Terus" (KJT): kantor berisi 8 kursi agent AI yang dikoordinasikan dari satu layar. Tema terang terinspirasi token warna Sakuga (putih, teks #1d1a4a, pink #ff5fa8, ungu #8f8df7, lavender #b8b3ff, bayangan keras, kartu radius 18 px), plus mode gelap ungu pastel tua. CSS ditulis sendiri, tidak menyalin file sumber Sakuga. Halaman ini **bukan aplikasi live**. Semua isinya simulasi untuk menunjukkan tampilan dan alur kerja.

## Cara membuka

1. Unduh atau clone repo, lalu checkout branch PR (atau `main` setelah di-merge).
2. Buka `korporat-jaya-terus/index.html` langsung di browser (klik dua kali file-nya).

Tidak perlu `npm install`, build step, atau server. Satu file HTML dengan CSS + JS inline, tanpa dependency eksternal.

Opsional, lewat server lokal:

```bash
cd korporat-jaya-terus
python3 -m http.server 8000
# buka http://localhost:8000
```

## Fitur

- **Layout tiga kolom**: sidebar ikon (Home, Chat, Jobs, Approvals dengan badge, Memory, Settings), area tengah, dan panel tim di kanan. Di layar kecil, sidebar jadi bar atas dan panel tim turun ke bawah tanpa overflow horizontal (dicek di 360, 768, dan 1280 px).
- **Tema terang Sakuga + mode gelap**: toggle "Mode gelap" di kanan atas header. Mode gelap memakai palet ungu pastel tua (latar dan kartu ungu gelap, teks terang), dengan aksen pink #ff5fa8 dan ungu #8f8df7 tetap. Pilihan tema tidak disimpan dan kembali ke terang saat refresh.
- **Komponen**: Toggle (tema), Slider (limit token agent baru), Progress (pemakaian token per kursi), Tabs (channel chat), Toast (notifikasi aksi), Tooltip (toggle tema, nama kursi, tombol tambah agent saat penuh). Efek visual dibuat tenang. Hanya status "limit tercapai" yang diberi denyut halus.
- **Chat**: channel `#umum` dan 4 channel job (`#job-hackathon`, `#job-caption`, `#job-deploy · dry-run`, `#job-crypto`) dalam bentuk tab.
- **Contoh alur di #umum**: tugas Owner tanpa mention → kartu delegasi Sobirin → draft hackathon Aceng (tautan sumber + deadline + eligibility) → draft caption Asep → laporan dry-run Tuti dengan gerbang LIVE → ringkasan crypto Marni.
- **Approval Queue**: Approve/Reject menonaktifkan kartu draft dan menurunkan badge. Status tersinkron di chat, channel job, dan view Approvals.
- **Gerbang LIVE**: tombol `Deploy --live` aktif hanya jika input diisi persis `LIVE`. Setelah diklik, input dan tombol terkunci dengan catatan konfirmasi. Deploy hanya disimulasikan.
- **Composer**: ketik misalnya `@Tuti siapkan build` lalu Kirim. Pesan Owner muncul, lalu balasan draft dari kursi yang di-mention, lengkap dengan Approve/Reject. Kursi yang sudah limit (Marni) menolak dan menunggu reset. Tanpa mention, Sobirin yang menjawab. Mention nama yang tidak ada akan dijawab dengan daftar kursi yang tersedia.
- **Ganti nama agent**: klik nama kursi di panel tim, ketik nama baru, lalu tekan Enter (Esc untuk batal). Nama harus 2–16 huruf/angka, diawali huruf, tanpa spasi, dan unik. Nama baru langsung dipakai di chat, Jobs, Approvals, Settings, dan untuk mention (`@NamaBaru`). Nama lama tidak bisa di-mention lagi.
- **Tambah agent**: tombol **+ Tambah Agent** membuka form berisi nama, peran, model Claude, dan limit token harian (slider 100–1000rb). Kursi baru tampil di panel tim dengan label BARU, muncul di Settings, dan bisa di-mention di composer. **Maksimal 4 kursi baru** (total 12 kursi). Setelah itu tombol nonaktif.
- **Panel tim**: kursi dengan peran, model/provider, status, progress pemakaian token terhadap limit harian, dan biaya dummy.
- **Memori Inti**: 8 aturan dasar. Aturan baru bisa ditambahkan dari form (jadi aturan ke-9 dst.).
- **Settings**: ganti model per kursi. Hanya model Claude: `claude-sonnet-4-5` dan `claude-haiku-4-5`, provider Anthropic.

Semua perubahan (tema, nama, kursi baru, keputusan approval, aturan) hanya tersimpan di memori halaman dan hilang saat halaman di-refresh.

## Data dummy

Semua nama kursi, angka token, biaya, nama hackathon, berita crypto, dan tautan sumber adalah **data dummy**. Tautan memakai domain fiktif `*.contoh.test` atau `#`. Tidak ada data pribadi asli.

## Batasan (di luar lingkup)

- **Statis, tidak ada backend.** Semua interaksi berjalan dengan JavaScript lokal di browser. Data live dikerjakan di Task terpisah.
- **Tidak ada koneksi** ke Muse, Claude, GitHub, atau API/model AI mana pun. Halaman tidak melakukan request jaringan.
- **Tidak ada secret atau API key.** Key hanya ditampilkan sebagai `••••`.
- Tidak mengubah `.github/`, `AGENTS.md`, atau folder `dashboard/`.
