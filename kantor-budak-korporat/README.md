# Kantor Budak Korporat — Mockup Statis

Task: #7 · Peran: Frontend · Risiko: MEDIUM

Halaman ini adalah **mockup statis** dari "Kantor Budak Korporat": kantor berisi 8 kursi agent AI yang dikoordinasikan dari satu layar (tema Helios, hitam + mauve). Halaman ini **bukan aplikasi live**. Semua isinya simulasi untuk menunjukkan tampilan dan alur kerja.

## Cara membuka

1. Unduh atau clone repo, lalu checkout branch PR (atau `main` setelah di-merge).
2. Buka `kantor-budak-korporat/index.html` langsung di browser (klik dua kali file-nya).

Tidak perlu `npm install`, build step, atau server. Satu file HTML dengan CSS + JS inline, tanpa dependency eksternal.

Opsional, lewat server lokal:

```bash
cd kantor-budak-korporat
python3 -m http.server 8000
# buka http://localhost:8000
```

## Fitur

- **Layout tiga kolom**: sidebar ikon (Home, Chat, Jobs, Approvals dengan badge, Memory, Settings), area tengah, dan panel tim di kanan. Di layar kecil, sidebar jadi bar atas dan panel tim turun ke bawah tanpa overflow horizontal.
- **Chat**: channel `#umum` dan 4 channel job (`#job-hackathon`, `#job-caption`, `#job-deploy · dry-run`, `#job-crypto`) dalam bentuk tab.
- **Contoh alur di #umum**: tugas Owner tanpa mention → kartu delegasi Sobirin → draft hackathon Aceng (tautan sumber + deadline + eligibility) → draft caption Asep → laporan dry-run Tuti dengan gerbang LIVE → ringkasan crypto Marni.
- **Approval Queue**: Approve/Reject menonaktifkan kartu draft dan menurunkan badge. Status tersinkron di chat, channel job, dan view Approvals.
- **Gerbang LIVE**: tombol `Deploy --live` aktif hanya jika input diisi persis `LIVE`. Setelah diklik, input dan tombol terkunci dengan catatan konfirmasi. Deploy hanya disimulasikan.
- **Composer**: ketik misalnya `@Tuti siapkan build` lalu Kirim. Pesan Owner muncul, lalu balasan draft dari kursi yang di-mention, lengkap dengan Approve/Reject. Kursi yang sudah limit (Marni) menolak dan menunggu reset. Tanpa mention, Sobirin yang menjawab.
- **Panel tim**: 8 kursi dengan peran, model/provider, status, bar pemakaian token terhadap limit harian, dan biaya dummy.
- **Memori Inti**: 8 aturan dasar. Aturan baru bisa ditambahkan dari form (jadi aturan ke-9 dst.).
- **Settings**: ganti model per kursi (claude-sonnet-4-5, claude-haiku-4-5, gpt-5-mini, gemini-2.5-flash, deepseek-chat, llama-4-scout via OpenRouter). Provider ikut berubah di panel tim.


Semua perubahan hanya tersimpan di memori halaman dan hilang saat halaman di-refresh.

## Data dummy

Semua nama kursi, angka token, biaya, nama hackathon, berita crypto, dan tautan sumber adalah **data dummy**. Tautan memakai domain fiktif `*.contoh.test` atau `#`. Tidak ada data pribadi asli.

## Batasan (di luar lingkup)

- **Tidak ada backend.** Semua interaksi berjalan dengan JavaScript lokal di browser.
- **Tidak ada koneksi** ke Muse, Claude, GitHub, atau API/model AI mana pun. Halaman tidak melakukan request jaringan.
- **Tidak ada secret atau API key.** Key hanya ditampilkan sebagai `••••`.
- Tidak mengubah `.github/`, `AGENTS.md`, atau folder `dashboard/`.
