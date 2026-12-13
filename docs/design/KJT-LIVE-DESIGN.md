# KJT-LIVE-DESIGN — Korporat Jaya Terus menampilkan data asli

Task: #11 · Peran: Architect · Risiko: MEDIUM · Status dokumen: usulan desain, menunggu approval Owner lewat merge PR
Revisi: 2 — memperbaiki temuan review B-3 dan N-10 s.d. N-13 (Revisi 1: B-1, B-2, N-1 s.d. N-9)
Pembaruan Task #36 (13 Des 2026, D-16): aturan mode e (tautan pra-isi Issue) di §2.7, §3.3 ditunda selama mode e, penyesuaian A-3 di §6.1

> Dokumen ini hanya desain. Tidak ada kode backend, token, atau secret, dan perilaku `korporat-jaya-terus/index.html` tidak berubah.
> Semua alamat, nama host, dan kredensial ditulis sebagai placeholder: `<TAILSCALE-IP>`, `<PORT>`, `<TOKEN-DI-SERVER>`, `<OWNER_LOGIN>`, `<BOT_LOGIN>`.

---

## 0. Ringkasan

1. KJT punya dua mode:
   - **mode demo**: perilaku sekarang, dengan data dummy;
   - **mode live**: data dibaca dari GitHub lewat server kecil di laptop.
2. Server hanya mendengarkan jaringan Tailscale dan memegang satu token GitHub milik **akun bot** (D-10). Token tidak pernah dikirim ke halaman. Menyimpan token di laptop adalah lokasi secret baru yang belum diizinkan AGENTS.md §8, jadi butuh keputusan Owner **K-07** sebelum Tahap 1 dimulai.
3. Kemampuan token dan kemampuan server tidak sama:
   - Secara teknis, token (izin Issues: Read & Write) **bisa** menambah atau menghapus label apa pun (termasuk `mulai`, `status:*`, `gate`, juga di PR lewat endpoint issues), menutup Issue, dan mengedit badan Issue.
   - Token **tidak bisa** approve, merge, push, deploy, atau mengubah Settings. Izin itu tidak diberikan, dan ruleset `main` (D-10) tetap mewajibkan approval Owner.
   - Server dibatasi kode supaya hanya **membaca** repo dan **membuat Issue usulan atau komentar** (daftar route tertutup, §3.3).
   - Perlindungan atas label dan penutupan Issue ada pada tiga hal: daftar route tertutup, pemeriksaan "Issue sah" oleh Muse (§2.7, S-07, kontrol utama), dan ruleset `main`.
4. Issue yang dibuat dari halaman ditulis oleh akun bot. Menurut AGENTS.md §3, Issue seperti itu adalah **usulan**. Issue yang ditulis Owner sendiri di GitHub tetap boleh langsung dikerjakan tanpa `mulai` (AGENTS.md §3.1, definisi "Issue sah" di §2.7). Server hanya memasang label `usulan` dan `sumber:kjt`, tanpa label status. Kerja baru mulai setelah Owner memberi label `mulai` dari akun Owner di GitHub. Jadi halaman bukan jalur perintah yang sah. Perintah sah tetap lahir di GitHub.
5. Tiga hal tidak bisa live di tahap ini: angka token, biaya, dan chat langsung dengan Claude. Token dan biaya disembunyikan di mode live. Chat langsung dengan Claude menjadi Tahap 3 yang terpisah.

---

## 1. Mode halaman

| Mode | Kapan aktif | Sumber data | Aksi tulis |
|---|---|---|---|
| `demo` | File dibuka langsung (`file://`), atau `GET /api/health` gagal saat halaman dimuat | Data dummy di `index.html`, seperti sekarang | Hanya di memori halaman, seperti sekarang |
| `live` | Halaman disajikan server lewat Tailscale dan `GET /api/health` sukses | `GET /api/snapshot` dari server (cache GitHub) | Hanya lewat endpoint tulis pada §3.3 |

- Header menampilkan pill mode: `Mode demo · data dummy` atau `Live · data per <jam>`.
- Mode live tidak pernah mencampur data dummy. Bagian yang tidak punya sumber data disembunyikan atau diberi label jelas (lihat §5).
- KJT **tidak** di-deploy ke Vercel atau hosting publik mana pun. KJT hanya disajikan server laptop lewat Tailscale (S-15).

---

## 2. Pemetaan panel ke sumber data asli

### 2.1 Definisi kursi: `korporat-jaya-terus/seats.json` (file baru di repo, dibuat di Task implementasi)

Daftar kursi adalah konfigurasi tim, jadi tempatnya di repo, bukan di memori halaman. File ini tidak berisi secret.

```json
{
  "version": 1,
  "maxNew": 4,
  "models": ["<MODEL-SONNET>", "<MODEL-HAIKU>"],
  "seats": [
    { "id": "sobirin", "name": "Sobirin", "role": "Koordinator", "kind": "muse",     "peran": ["Koordinator"] },
    { "id": "romlah",  "name": "Romlah",  "role": "Perencana",   "kind": "author",   "peran": ["PM", "Architect"],                 "model": "<MODEL-SONNET>" },
    { "id": "tuti",    "name": "Tuti",    "role": "Coder",       "kind": "author",   "peran": ["Backend", "Frontend", "DB", "DevOps"], "model": "<MODEL-SONNET>" },
    { "id": "ujang",   "name": "Ujang",   "role": "Peninjau",    "kind": "reviewer", "peran": ["Reviewer", "QA", "Security"],      "model": "<MODEL-SONNET>" },
    { "id": "cecep",   "name": "Cecep",   "role": "Visual",      "kind": "author",   "peran": ["Designer"],                        "model": "<MODEL-HAIKU>" },
    { "id": "aceng",   "name": "Aceng",   "role": "Scout",       "kind": "author",   "peran": ["Scout"],                           "model": "<MODEL-HAIKU>" },
    { "id": "asep",    "name": "Asep",    "role": "Copywriter",  "kind": "author",   "peran": ["Copywriter"],                      "model": "<MODEL-HAIKU>" },
    { "id": "marni",   "name": "Marni",   "role": "Riset Berita","kind": "author",   "peran": ["Riset"],                           "model": "<MODEL-HAIKU>" }
  ]
}
```

- `kind: muse` = koordinator (Muse, akun bot).
- `kind: author` = sesi Claude author.
- `kind: reviewer` = sesi Claude reviewer, yang harus terpisah dari author (AGENTS.md §5).
- Peran sebuah Issue ditentukan dengan urutan ini:
  1. baris `Peran: <X>` di badan Issue (ditulis Owner, atau dari form halaman);
  2. bila tidak ada, label `peran:<x>` yang dipasang Muse saat triase (K-09).

  Contoh: Issue #11 berisi `Peran: Architect`, jadi Issue itu tampil di kursi Romlah.
- **Pencocokan nilai peran** (berlaku untuk baris `Peran:`, label `peran:<x>`, dan baris `Kursi: <Peran>` di komentar bot, K-02): nilai dicocokkan dengan isi `peran[]` kursi, tanpa membedakan huruf besar/kecil. Nilai tidak dicocokkan dengan `name`, `role`, atau `id`. Alasannya, `name` bisa diganti lewat fitur ganti nama, sedangkan `peran[]` adalah kosakata yang dipakai di Issue. Karena itu Sobirin punya `peran: ["Koordinator"]`, sehingga `Kursi: Koordinator` cocok ke Sobirin. Nilai yang tidak cocok dengan kursi mana pun ditampilkan sebagai Sobirin dengan catatan "peran tidak dikenal: X".
- `models` berisi **nama model persis seperti yang tampil di pemilih model claude.ai** (bukan string API), karena Muse memilih model dari pemilih itu saat membuka chat baru di Project. Nama di mockup (`claude-sonnet-4-5`, `claude-haiku-4-5`) diganti dengan daftar yang ditetapkan Owner (K-06). Hanya model Claude yang boleh. Mockup sudah tidak memakai GPT, Gemini, atau DeepSeek, dan mode live juga tidak.

### 2.2 Tabel pemetaan panel

Aturan label: label `status:*` dipasang Muse **di Issue Task** (K-10). PR dikaitkan ke Task lewat `Task: #<n>`. Bila Muse juga memasang label status di PR, server membacanya sebagai cadangan, tetapi label di Issue yang menang.

| Panel / elemen KJT | Mode live: sumber data | Catatan |
|---|---|---|
| **Kursi: nama, peran** | `seats.json` | Perubahan lewat PR (§2.3) |
| **Kursi: model / provider** | `seats.json` → `model`. Provider selalu `Anthropic` | Sobirin menampilkan `Muse (koordinator)`. Muse bukan sesi Claude, tetapi Muse yang membuka sesi Claude untuk kursi lain |
| **Kursi: status** | Diturunkan dari label Issue dan PR (tabel §2.4) | Status `online` versi mockup diganti `terakhir aktif <waktu>` |
| **Kursi: token, progress, biaya** | **Tidak ada sumber.** Sesi Claude di browser tidak menyediakan angka token per sesi untuk dibaca server | Mode live menggantinya dengan "Task aktif: n · selesai 30 hari: m" dari Issue. Biaya disembunyikan (§5) |
| **Kursi: catatan "limit tercapai"** | **Dihapus per kursi.** Batas pemakaian claude.ai berlaku per akun, jadi semua kursi berhenti bersamaan. Penggantinya adalah **banner global** "Batas pemakaian Claude tercapai, perkiraan reset `<waktu>`", yang muncul bila ada Issue terbuka berlabel `blokir:limit` | Muse memasang label `blokir:limit` di Issue yang sedang dikerjakan, ditambah komentar `LIMIT: reset ~<waktu>`. **Muse yang mencabut label** saat melanjutkan kerja setelah reset. Konvensi ini perlu keputusan Owner (K-03) |
| **Panel tim: baris total (`team-sum`)** | "Total: n Task aktif · m selesai 30 hari · k kursi" dari Issue dan `seats.json` | Menggantikan total token dan biaya |
| **Ganti nama kursi** | Membuat Issue usulan "Ubah nama kursi X → Y" (`POST /api/proposals/seat`). Nama baru berlaku setelah PR yang mengubah `seats.json` di-merge Owner | Selama belum di-merge, kursi diberi pill `usulan nama: Y`. Validasi nama sama dengan mockup |
| **Tambah agent** | Membuat Issue usulan "Tambah kursi" berisi nama, peran, model, dan alasan. Secara operasional, satu kursi baru = **satu peran baru**, yaitu jenis sesi Claude baru yang dibuka Muse di Project "Korporat Jaya Terus" untuk Task dengan peran tersebut | Maksimal 4 kursi baru (total 12) dicek server dan divalidasi di `seats.json`. Kursi baru tampil setelah merge |
| **Slider limit token (form tambah agent)** | **Dihapus di mode live.** Tidak ada mekanisme yang menegakkan limit token per sesi browser | Tetap ada di mode demo |
| **Chat #umum** | Timeline gabungan dari repo: Issue dibuat atau ditutup, komentar, perubahan label `status:*`, PR dibuka atau di-merge, komentar `REVIEW:` | Pengirim ditentukan dengan urutan prioritas §2.5. Urutan berdasarkan waktu, 100 item terakhir |
| **Channel per job** | Satu tab per **Issue Task yang terbuka**: `#task-<n> · <slug>`. Isinya badan Issue, komentar, PR yang memuat `Task: #<n>`, review, dan komentar PR | Tab `#job-hackathon/caption/deploy/crypto` hanya ada di mode demo. Issue yang ditutup masuk "Arsip" (10 terakhir) |
| **Subtitle (deskripsi channel)** | `#umum`: teks tetap "Timeline repo: Issue, PR, review, dan label." `#task-<n>`: "`<judul Issue>` · Peran: X · Risiko: Y · `<label status>`" | Diambil dari Issue |
| **Composer** | `POST /api/tasks` (dari #umum) atau `POST /api/tasks/<n>/comments` (dari tab Task) | Lihat §4. Balasan otomatis kursi dihapus di mode live, karena balasan asli datang sebagai komentar atau PR |
| **Approval Queue: Menunggu** | (a) PR terbuka yang Issue Task-nya berlabel `status:review`, atau PR berlabel `gate`; (b) Issue `DEPLOY_PROPOSAL` terbuka; (c) **Issue berlabel `usulan` yang belum sah** (§2.7, menunggu label `mulai` dari Owner); selama mode e juga **Issue Owner tanpa `mulai`** (`type: "mulai"`, §2.7-e). Kartu PR menampilkan putusan `REVIEW:` terakhir dan apakah review itu masih berlaku untuk head commit (§2.6) | Kartu PR ditandai **review usang** bila review bukan untuk head commit (AGENTS.md §5). Tombol Approve/Reject diganti **"Buka di GitHub"** |
| **Approval Queue: Gerbang LIVE** | Sama dengan panel Gerbang LIVE di bawah | — |
| **Approval Queue: Riwayat** | 10 PR terakhir yang di-merge atau ditutup dalam 14 hari, dengan putusan `REVIEW:` terakhir dan siapa yang me-merge | Menggantikan riwayat Approve/Reject lokal |
| **Badge Approvals** | Jumlah item "Menunggu" (a)+(b)+(c) | — |
| **Memori Inti** | Dua bagian: (a) **Aturan** dari `AGENTS.md`: judul §1–§9 beserta **isi tiap bagian** (di-escape, bisa dilipat), termasuk tabel risiko §4, aturan review §5, dan semua butir larangan §8; (b) **Keputusan**: baris tabel `project/DECISIONS.md` (ID, tanggal, keputusan, pemutus) | Parser harus tahan format rusak (§3.4). 8 aturan mockup (hackathon, QRIS, dan sebagainya) hanya di mode demo. Form "Tambah aturan" membuat Issue usulan keputusan, lalu Owner mencatatnya di DECISIONS.md lewat PR. Perubahan AGENTS.md tetap Task HIGH |
| **Gerbang LIVE** | Status Gate 5 untuk **aplikasi di repo ini yang punya deployment Vercel**. Saat ini itu pilot Form Proyek (D-02, D-03). Sumbernya Issue `DEPLOY_PROPOSAL` terbuka (SHA, bukti test, hasil security review, rencana rollback) dan status deployment preview dari Checks/Deployments GitHub. Bila tidak ada, panel menampilkan **"Tidak ada deploy yang menunggu."** | Yang "dibuka" adalah **deploy produksi aplikasi itu via Vercel, ditekan Owner sendiri di dashboard Vercel** (D-03, AGENTS.md §7). KJT sendiri tidak pernah menjadi target deploy (S-15). Input "ketik LIVE" dan tombol `Deploy --live` dihapus di mode live, diganti tautan ke Issue `DEPLOY_PROPOSAL` |
| **Home: statistik** | Draft menunggu = badge Approvals. Kursi aktif = kursi berstatus `kerja`, `menunggu review`, atau `review`. Task aktif = Issue Task terbuka yang **sah** (§2.7). `gate-check` = hasil check run terakhir di `main` | Kartu "token" dan "biaya" diganti "Task selesai 7 hari" dan "status gate-check" |
| **Home: STATUS** | Isi `project/STATUS.md` (teks, di-escape) | Bila baris `Diperbarui:` > 48 jam, muncul peringatan **STATUS usang** (kondisi STATUS saat ini) |
| **Home: anomali** | Hasil audit anomali (§6.1): aturan A-1 s.d. A-4 (A-4 mulai Tahap 2) | Banner merah "Anomali di Issue #N: <aturan>". Label status yang dirawat Muse secara normal (termasuk `status:done` pada Task yang PR-nya sudah di-merge Owner) tidak memicu banner |
| **Jobs** | Daftar Issue Task terbuka: nomor, judul, peran, kursi, label status, PR terkait | Tombol "Buka channel" membuka tab `#task-<n>` |
| **Settings** | `seats.json` tampil read-only. Mengganti model membuat Issue usulan (`POST /api/proposals/seat`) | API key tetap tidak pernah tampil (tidak ada key di halaman) |
| **Toggle tema, Tabs, Toast, Tooltip** | Komponen UI, tanpa data | Tidak berubah |

### 2.3 Kenapa ganti nama, tambah agent, dan model lewat PR

Repo adalah satu-satunya sumber kebenaran (AGENTS.md §2). Perubahan yang hanya tersimpan di server atau browser akan hilang saat laptop mati, dan tidak tercatat. Risiko perubahan `seats.json` = LOW (konfigurasi teks), kecuali menambah `kind` baru, yang menjadi MEDIUM.

### 2.4 Aturan status kursi (dihitung server)

Urutan prioritas dari atas ke bawah. Aturan pertama yang cocok yang dipakai. "Issue kursi" = Issue Task terbuka yang perannya cocok dengan kursi (§2.1).

| Status | Berlaku untuk | Syarat |
|---|---|---|
| `butuh Owner` | author, reviewer | Ada Issue kursi berlabel `status:need-human` |
| `kerja` | author | Ada Issue kursi berlabel `status:working` atau `status:rework` |
| `menunggu review` | author | Ada Issue kursi berlabel `status:review` |
| `review` | reviewer | Ada PR terbuka yang Issue-nya berlabel `status:review`, dan belum ada komentar `REVIEW:` yang berlaku untuk head commit PR (§2.6) |
| `standby` | semua | Tidak ada yang cocok |

- Kursi Muse (Sobirin, `kind: muse`) tidak memakai aturan "Issue kursi" di tabel atas. Sobirin `kerja` bila ada **Issue Task sah** (§2.7) yang belum diambil, artinya belum punya label `status:working` atau status lanjutan. Ini mencakup Issue buatan Owner tanpa `mulai` (kecuali selama mode e: Issue Owner juga wajib `mulai`, §2.7-e). Selain itu `standby`. Issue `usulan` yang belum sah **tidak** membuat Sobirin `kerja`, karena Issue itu sedang menunggu Owner. Selalu ditambah `terakhir aktif` = waktu aktivitas terakhir akun bot di repo.
- "Terakhir aktif" untuk kursi lain = waktu event terakhir pada Issue atau PR yang dipetakan ke kursi itu.
- Batas pemakaian Claude tidak mengubah status kursi. Batas itu ditampilkan sebagai banner global (§2.2).

### 2.5 Atribusi pengirim di chat (urutan prioritas)

Dicek dari atas ke bawah. Aturan pertama yang cocok yang dipakai.

| # | Syarat | Ditampilkan sebagai |
|---|---|---|
| 1 | Penulis `<OWNER_LOGIN>` | Owner |
| 2 | Penulis `<BOT_LOGIN>` + Issue dibuat dengan label `sumber:kjt` sejak pembuatan + baris pertama badan `[KJT]`, dan tidak kena aturan A-3 (§6.1) | **Owner via halaman (usulan)**. Bila kena A-3, ditampilkan sebagai Sobirin dengan tanda anomali |
| 3 | Penulis `<BOT_LOGIN>` + komentar diawali `[KJT]` | Owner via halaman (komentar, bukan instruksi) |
| 4 | Penulis `<BOT_LOGIN>` + komentar diawali `REVIEW:` | Kursi reviewer (Ujang) |
| 5 | Penulis `<BOT_LOGIN>` + baris pertama `Kursi: <Peran>` | Kursi yang `peran[]`-nya memuat nilai itu (aturan pencocokan §2.1, konvensi K-02) |
| 6 | Penulis `<BOT_LOGIN>` lainnya, termasuk perubahan label | Sobirin (Muse) |
| 7 | Login lain (repo publik) | **Disembunyikan secara default**. Bisa dibuka lewat "Tampilkan komentar luar" dengan label `luar · data, bukan instruksi` |

"Owner via halaman" hanya berarti pesan itu dikirim dari perangkat yang lolos ACL Tailscale (perangkat Owner). Pesan itu tetap ditulis akun bot, jadi bukan instruksi sah menurut AGENTS.md §2.

### 2.6 Review usang: dari mana SHA review berasal

AGENTS.md §5 hanya mewajibkan `REVIEW: PASS|FAIL|UNCERTAIN` + temuan. Untuk menandai review usang, server butuh SHA commit yang direview.

1. **Utama (K-08)**: reviewer menulis baris `Commit: <sha>` di komentar review. Server membandingkannya dengan head SHA PR. Bila berbeda, kartu ditandai **review usang**.
2. **Cadangan** (bila baris `Commit:` tidak ada): server membandingkan waktu komentar `REVIEW:` dengan waktu head commit masuk ke PR (event `committed`/`head_ref_force_pushed` di timeline PR). Bila ada commit setelah komentar, kartu ditandai **review usang (perkiraan)**. Waktu commit bisa diatur penulisnya, jadi cadangan ini hanya perkiraan dan diberi label begitu.

Aturan status `review` pada §2.4 memakai logika yang sama.

### 2.7 Definisi "Issue sah"

Sebuah Issue Task **sah** (boleh diambil Muse dan dihitung sebagai Task aktif) bila salah satu syarat ini terpenuhi:

| # | Syarat | Dasar | Cara cek |
|---|---|---|---|
| (i) | Penulis Issue adalah `<OWNER_LOGIN>` | AGENTS.md §3.1: "Issue buatan Owner boleh langsung dikerjakan" | `issue.user.login == <OWNER_LOGIN>`. Label `mulai` tidak diperlukan |
| (ii) | Penulis Issue bukan Owner (termasuk akun bot dan Issue dari halaman), **dan** label `mulai` terakhir dipasang oleh `<OWNER_LOGIN>` | AGENTS.md §3.1: Issue usulan agent baru dikerjakan setelah Owner memberi `mulai` | Cara cek S-07: event `labeled` terakhir untuk `mulai` dengan `actor.login == <OWNER_LOGIN>`, tanpa event `unlabeled` `mulai` sesudahnya |

Definisi ini dipakai di semua tempat: S-07, Home (Task aktif), status Sobirin (§2.4), Approval Queue bagian usulan (§2.2), dan langkah §4.1-7. Definisi ini tidak menambah syarat baru pada alur AGENTS.md.

#### 2.7-e Aturan selama mode e (D-16, Task #36)

D-16 (2 Des 2026) menggantikan D-15: tidak ada token tulis. Selama **mode e** (mode tautan pra-isi Issue), aturan berikut **mengalahkan** tabel di atas:

- **Syarat (i) DITANGGUHKAN.** Setiap Issue, apa pun penulis dan labelnya, termasuk Issue yang ditulis Owner langsung di GitHub dan Issue yang Owner kirim lewat tautan pra-isi, sah **hanya** lewat syarat (ii): label `mulai` terakhir dipasang `<OWNER_LOGIN>` dan tidak dicabut sesudahnya. Issue Owner tanpa `mulai` tampil "belum sah · menunggu label mulai dari Owner (mode e, D-16 …)", tidak dihitung Task aktif, tidak membuat Sobirin `kerja`, dan **tetap tampil** di Approval Queue (`type: "usulan"` bila berlabel `usulan`, `type: "mulai"` bila tidak), bukan hilang dari antrean.
- **Berakhirnya penangguhan** hanya lewat keputusan baru di DECISIONS.md yang mencatat d2 (GitHub App) aktif dan lulus DoD-nya (termasuk uji S-07 dengan pelaku App). Mengembalikan syarat (i) dikerjakan sebagai Task tersendiri; server sengaja tidak punya saklar konfigurasi untuk itu.
- **Perbedaan teks yang diketahui**: `AGENTS.md` §3.1 masih berbunyi "Issue buatan Owner boleh langsung dikerjakan". Selama mode e, D-16 yang berlaku. Teks AGENTS.md diperbarui lewat satu Task HIGH setelah Tahap 2 stabil, bukan diam-diam di Task lain.
- **Alur mode e**: composer halaman (mode live) membangun URL `https://github.com/<OWNER>/<REPO>/issues/new?title=…&body=…&labels=usulan,sumber:kjt` dari isi composer dan, setelah halaman menampilkan peringatan (isi publik; periksa lalu tekan Submit dari akun Owner; tetap wajib `mulai`) dan ringkasan isi, membukanya di tab baru (`window.open(…, '_blank', 'noopener,noreferrer')`). Server tetap baca-saja; slug repo dikirim lewat field `repo` di `/api/snapshot` (nilai `KJT_REPO`). Baris pertama badan: `[KJT] Usulan dari halaman KJT (mode tautan pra-isi)`; bila mention kursi dikenali, baris `Peran: <peran[] kursi>` ikut agar pemetaan §2.1 bekerja. `@nama` di judul/badan ditulis sebagai kode agar GitHub tidak me-mention akun asli.
- **Batas panjang**: URL utuh ≤ 6.000 karakter (sesudah encoding). Diuji nyata 13 Des 2026 terhadap github.com: > ±6.272 karakter → HTTP 500 saat redirect ke login, > ±8.010 karakter → HTTP 414. Isi lebih panjang tidak dipotong: halaman menolak membuka tautan, menampilkan pesan batas, teks tetap di composer, dan badan lengkap tersedia di kotak salin.
- **Tanpa idempotency server.** Satu aksi membuka satu tab; klik ganda tidak membuka tab kedua (tombol Buka ulang diabaikan < 2 detik setelah tab dibuka); Kirim ulang dengan isi sama hanya memberi peringatan. Halaman tidak tahu apakah Issue sudah dibuat, jadi Owner memeriksa daftar Issue/Approval Queue sebelum mengirim ulang.

---

## 3. Arsitektur backend

### 3.1 Gambaran

```
[Perangkat Owner] --Tailscale--> [Laptop server: KJT server :<PORT> @ <TAILSCALE-IP>]
                                        |  menyajikan index.html + /api/*
                                        |  memegang <TOKEN-DI-SERVER> (akun bot)
                                        v
                                  [GitHub API: repo muse-campus-pilot]
                                        ^
[Laptop server: Muse di Chrome, login akun bot] -- mengambil Issue, membuka sesi Claude, membuka PR
```

- **Proses**: satu server HTTP kecil. Bahasa ditentukan di Task implementasi; kandidatnya Node.js, sejalan dengan D-02. Server tidak memakai database. State hanya cache di memori, ditambah file cache opsional yang boleh dihapus kapan saja.
- **Bind**: hanya ke `<TAILSCALE-IP>:<PORT>`, atau ke `127.0.0.1:<PORT>` yang diekspos lewat `tailscale serve` (bukan `funnel`). Tidak pernah ke `0.0.0.0`.
- **Akses**: ACL Tailscale hanya mengizinkan perangkat Owner ke `<PORT>` laptop server. Catatan: proses di laptop server sendiri, termasuk Chrome Muse yang membuka konten web, bisa menjangkau server tanpa melewati ACL. Karena itu server juga wajib memakai allowlist header `Host`/`Origin` dan tidak mengirim header CORS (§3.3, S-12). Allowlist itu hanya menahan **browser**. Proses non-browser di laptop server bisa memalsukan kedua header. Jadi **setiap proses lokal di laptop server dipercaya setara dengan pemegang token**: proses yang bisa berjalan di laptop itu secara praktis juga bisa membaca token dari environment atau secret store. Batas kepercayaan yang sebenarnya adalah laptop server itu sendiri (lihat S-17).
- **Token, status aturan**: AGENTS.md §8 berbunyi "Secret hanya dipasang Owner di dashboard Vercel/Neon". Token di environment variable atau secret store OS laptop adalah **lokasi secret baru yang tidak dicakup aturan itu**. Karena itu:
  - dibutuhkan keputusan Owner **K-07** (§7), dicatat sebagai D-xx di DECISIONS.md;
  - bila Owner menilai perlu, AGENTS.md §8 diubah lewat Task HIGH tersendiri;
  - **Tahap 1 tidak boleh dimulai sebelum K-07 disetujui.**
- **Token, cara simpan (berlaku setelah K-07 disetujui)**: `<TOKEN-DI-SERVER>` dipasang Owner sendiri di environment variable proses atau secret store OS laptop. Token tidak ada di repo, file konfigurasi yang di-commit, log, atau respons API.
- **Izin token** (fine-grained, akun bot, hanya repo ini):

  | Izin | Level | Alasan | Yang secara teknis bisa dilakukan token |
  |---|---|---|---|
  | Metadata | Read | Wajib | — |
  | Contents | **Read** | Membaca `AGENTS.md`, `STATUS.md`, `DECISIONS.md`, `seats.json` | Tidak bisa push atau mengubah file |
  | Issues | Read & Write | Membaca Issue, membuat Issue usulan dan komentar, memasang label `usulan`/`sumber:kjt` saat membuat Issue | **Bisa** menambah atau menghapus label apa pun (termasuk `mulai`, `status:*`, `gate`, `sumber:kjt`, juga label PR lewat endpoint issues), menutup atau membuka Issue, mengedit badan Issue. Dibatasi hanya oleh kode server (S-06), dicegah lewat S-07, dan dideteksi lewat audit §6.1 |
  | Pull requests | Read | Approval Queue | Tidak bisa membuat, me-review, approve, atau merge PR |
  | Checks, Commit statuses, Deployments | Read | `gate-check` dan status preview | Tidak bisa membuat status atau deployment |
  | Lainnya (Administration, Workflows, Actions, Secrets, dan sebagainya) | **Tidak ada** | — | Tidak bisa mengubah Settings, ruleset, workflow, atau secret |

- **Ambil data**: polling, bukan webhook. Webhook butuh endpoint publik, dan itu dilarang. Interval 60 detik, memakai request kondisional (`If-None-Match`/ETag) agar hemat rate limit. Satu siklus polling membangun satu `snapshot`.
- **"Menerima hasil sebagai PR"** berarti server **membaca** PR yang dibuka Muse di GitHub, lalu memetakannya ke Task lewat `Task: #<n>`. Server sendiri tidak menerima unggahan atau membuat PR.

### 3.2 Endpoint baca (dipakai halaman)

| Method + path | Dibaca dari GitHub | Isi respons (JSON) |
|---|---|---|
| `GET /api/health` | — | `{ ok, mode: "live", dataAge: <detik>, githubOk: bool }` |
| `GET /api/snapshot` | Semua sumber di bawah (cache) | `{ generatedAt, seats[], teamSummary, tasks[], approvals, timeline[], rules, decisions[], status, gate, gateCheck, limitBanner?, anomalies[] }`. Dipakai halaman saat dimuat dan setiap 60 detik |
| `GET /api/seats` | `contents/korporat-jaya-terus/seats.json`, Issues, PRs | `[{ id, name, role, kind, model, status, lastActiveAt, activeTasks, doneTasks30d, proposedName? }]` |
| `GET /api/tasks?state=open\|closed` | `issues` (tanpa PR) | `[{ number, title, peran, peranSource: "body"\|"label", risiko, labels[], seatId, linkedPRs[], fromKjt: bool, updatedAt, url }]` |
| `GET /api/tasks/{n}` | `issues/{n}`, `issues/{n}/comments`, PR terkait + `pulls/{p}/reviews` + komentar | `{ task, events[] }`. Events sudah diatribusi (§2.5) |
| `GET /api/timeline?since=<ISO>` | `issues/events`, komentar repo, PR | `[{ at, kind, actor, seatId?, refNumber, text }]` (maks 100) |
| `GET /api/approvals` | PR terbuka + label + komentar `REVIEW:` + head SHA + timeline PR, Issue `DEPLOY_PROPOSAL`, Issue `usulan` yang belum sah (§2.7; termasuk yang punya `mulai` tetapi bukan dari Owner) + event label `mulai`, PR merged/closed 14 hari | `{ pending: [{ type: "pr"\|"gate"\|"deploy"\|"usulan", number, title, verdict?, reviewedSha?, headSha?, stale?, staleEstimated?, url }], history: [{ number, title, verdict, mergedBy, closedAt, url }] }` |
| `GET /api/rules` | `contents/AGENTS.md`, `contents/project/DECISIONS.md` | `{ agentsSections: [{ no, title, text }], risiko: [{ level, contoh, syarat }], larangan[], decisions: [{ id, tanggal, keputusan, oleh }], parseWarnings[] }` |
| `GET /api/status` | `contents/project/STATUS.md` | `{ text, updatedLine, stale: bool }` |
| `GET /api/deploy` | Issue `DEPLOY_PROPOSAL`, `deployments` + statusnya, check run `gate-check` di `main` | `{ target: "<nama aplikasi>"\|null, proposals[], previews[], gateCheck: { conclusion, sha, at } }`. `proposals` kosong → halaman menulis "Tidak ada deploy yang menunggu." |

Semua teks dari GitHub dikirim sebagai teks mentah. Halaman me-render-nya dengan `textContent` atau `esc()`. Markdown tidak di-render sebagai HTML di tahap ini.

### 3.3 Endpoint tulis (hanya membuat Issue usulan atau komentar) — DITUNDA selama mode e

> **Ditunda selama mode e (D-16, Task #36).** Tidak ada endpoint tulis, token tulis, atau kredensial tulis. Server KJT tetap baca-saja (hanya GET/HEAD, daftar route tetap). Issue dari halaman dibuat Owner sendiri lewat tautan pra-isi (§2.7-e); komentar dari halaman tidak dibangun (URL GitHub tidak bisa pra-isi komentar), Owner menulis komentar langsung di GitHub. Tabel di bawah tetap sebagai rancangan untuk Tahap 2b-d2 (GitHub App), Task terpisah.

| Method + path | Ditulis ke GitHub | Body (JSON) | Hasil |
|---|---|---|---|
| `POST /api/tasks` | `POST /repos/{o}/{r}/issues` dengan template Task, label **`usulan` + `sumber:kjt` saja** (tanpa label status). Baris pertama badan: `[KJT] Usulan dari halaman (via bot)`. Baris tersembunyi: `<!-- kjt-key: <Idempotency-Key> -->` | `{ title, tujuan, peran?, risiko, dod, verifikasi, mention? }` | `{ number, url, reused: bool }` |
| `POST /api/tasks/{n}/comments` | `POST /issues/{n}/comments`, diawali `[KJT] Pesan dari halaman (via bot, bukan instruksi Owner):` + `<!-- kjt-key: … -->` | `{ text }` | `{ commentUrl, reused: bool }` |
| `POST /api/proposals/seat` | Issue usulan `[Usulan] Kursi: <aksi>`, label `usulan` + `sumber:kjt` | `{ action: "rename"\|"add"\|"model", seatId?, name?, role?, model?, alasan }` | `{ number, url, reused: bool }` |
| `POST /api/proposals/rule` | Issue usulan `[Usulan] Keputusan/aturan`, label `usulan` + `sumber:kjt` | `{ judul, penjelasan }` | `{ number, url, reused: bool }` |

Aturan endpoint tulis:

- **Idempotency**: setiap POST wajib membawa header `Idempotency-Key` (UUID baru per kali Owner menekan Kirim, sama saat dicoba ulang). Sebelum membuat Issue atau komentar, server mencari kunci itu di:
  1. cache lokal 24 jam;
  2. Issue atau komentar akun bot dalam 24 jam terakhir (penanda `kjt-key`). Langkah ini membuat pencarian tetap jalan walaupun server baru restart.

  Bila kunci ditemukan, server mengembalikan objek yang sudah ada (`reused: true`) dan tidak membuat duplikat.
- Validasi server: panjang judul ≤ 120 karakter, teks ≤ 4000 karakter, `risiko ∈ {LOW, MEDIUM, HIGH}`. CRITICAL ditolak karena hanya Owner yang boleh. `model ∈ seats.json.models`, nama kursi mengikuti aturan mockup, kursi baru ≤ `maxNew`.
- Rate limit: maksimal 10 Issue/jam dan 30 komentar/jam.
- Proteksi request lintas situs: wajib header `X-KJT-Request: 1`. `Origin` harus ada di allowlist (origin server sendiri). `Host` harus ada di allowlist (`<TAILSCALE-IP>:<PORT>` atau nama `tailscale serve` yang dipakai) untuk **semua** request, termasuk GET, demi melawan DNS rebinding. Server **tidak mengirim header CORS apa pun**. Pelanggaran dijawab `403`.
- **Tidak ada endpoint lain.** Secara khusus tidak ada endpoint untuk merge, approve, review, menutup Issue, mengedit badan Issue, mengubah label apa pun selain label awal saat membuat Issue, push, mengubah Settings, deploy, atau pembayaran. Request ke path lain dijawab `404`. Ini kontrol **kode**, bukan kontrol izin token (lihat §3.1 dan S-06).

### 3.4 Parser AGENTS.md dan DECISIONS.md

Format file repo tidak selalu rapi. Contohnya, di AGENTS.md saat ini tabel §4 terpotong oleh baris kosong setelah baris LOW, dan daftar §8 punya baris kosong sebelum butir terakhir. Aturan parser:

- Bagian dipotong per judul `## <n>.`, bukan per blok paragraf.
- Baris tabel (`| … |`) di dalam satu bagian digabung menjadi satu tabel walaupun dipisah baris kosong. Baris pemisah `|---|` diabaikan.
- Butir daftar (`- `) di dalam satu bagian digabung menjadi satu daftar walaupun dipisah baris kosong.
- Bila jumlah hasil tidak sesuai harapan, server mengisi `parseWarnings` dan halaman tetap menampilkan teks mentah bagian itu (di-escape).

Kasus uji wajib Tahap 1 (memakai salinan AGENTS.md saat ini):
- tabel risiko §4 menghasilkan **4 baris** (LOW, MEDIUM, HIGH, CRITICAL);
- larangan §8 menghasilkan **6 butir** (termasuk "Memakai akun Owner");
- DECISIONS.md menghasilkan **10 baris** (D-01 s.d. D-10).

---

## 4. Alur perintah

### 4.1 Owner memberi tugas dari halaman

1. Owner membuka KJT dari perangkatnya lewat Tailscale (`http://<TAILSCALE-IP>:<PORT>/`).
2. Di #umum Owner mengetik tugas. Bila ada `@NamaKursi`, halaman mengisi `peran` dari kursi itu. Bila tidak ada mention, `peran` dikosongkan.
3. Halaman menampilkan form ringkas (judul, tujuan, risiko, DoD, verifikasi) karena AGENTS.md §3.2 mewajibkan DoD dan verifikasi tertulis sebelum kerja. Lalu halaman memanggil `POST /api/tasks` dengan `Idempotency-Key` baru.
4. Server memvalidasi input, lalu membuat Issue dengan token bot. Issue hanya diberi label `usulan` + `sumber:kjt`, dengan baris `Peran: <X>` bila ada mention.
5. Server mengembalikan nomor Issue. Halaman menampilkan pesan sistem: "Issue #N dibuat sebagai usulan. Beri label `mulai` di GitHub dari akun Owner untuk memulai." disertai tautan. Issue itu juga muncul di Approval Queue bagian "Menunggu" sebagai tipe `usulan`.
6. **Owner membuka Issue di GitHub dari akun Owner** (perangkat Owner), memeriksa isinya, lalu memberi label `mulai`. Untuk Issue dari halaman, ini satu-satunya langkah yang membuat Task sah.
7. Muse (Chrome di laptop, akun bot) **memeriksa apakah Issue sah** (§2.7, S-07). Issue dari halaman ditulis akun bot, jadi yang berlaku syarat (ii): label `mulai` terakhir harus dipasang `<OWNER_LOGIN>`. Bila tidak, Issue tidak diambil. (Issue yang ditulis Owner langsung di GitHub memenuhi syarat (i) dan diambil tanpa `mulai`.)
8. **Triase**: bila Issue belum punya baris `Peran:`, Muse memasang label `peran:<x>` (K-09) dan menulis komentar `Kursi: Koordinator` berisi alasan pemilihan peran. Muse tidak mengedit badan Issue. Lalu Muse memasang `status:working` di Issue.
9. Muse membuka **chat baru** di Project Claude "Korporat Jaya Terus" (https://claude.ai/project/01a22d13-a716-7737-83ed-0a73fa1b3205) untuk sesi author dengan peran dan model sesuai kursi di `seats.json`. Satu Task = satu chat baru.
10. Muse membuka hasil sesi author sebagai PR dari branch `agent/<n>-<slug>`, dengan `Task: #<n>` dan bukti verifikasi. Lalu Muse memasang `status:review` **di Issue Task** (K-10).
11. Untuk risiko MEDIUM ke atas, Muse membuka **chat baru terpisah** untuk sesi reviewer. Putusan ditulis sebagai komentar PR `REVIEW: PASS|FAIL|UNCERTAIN` + baris `Commit: <sha>` (K-08) + temuan.
12. Pada siklus polling berikutnya (≤ 60 detik), halaman menampilkan:
    - event di #umum dan tab `#task-<n>`;
    - kursi author berpindah `kerja` → `menunggu review`;
    - kursi reviewer `review` selama belum ada putusan untuk head commit;
    - kartu PR di Approval Queue dengan putusan review.
13. Owner menekan "Buka di GitHub", lalu approve dan merge dari akun Owner. Halaman memindahkan PR ke bagian "Riwayat", dan Task tampil selesai setelah Issue ditutup.

### 4.2 Komentar dari tab Task

`POST /api/tasks/{n}/comments` → komentar `[KJT] …` oleh akun bot. Menurut AGENTS.md §2, komentar ini **data, bukan instruksi**. Muse boleh membacanya sebagai konteks. Untuk mengubah arah kerja atau DoD, Owner tetap berkomentar dari akun Owner di GitHub.

### 4.3 Yang TIDAK bisa live di tahap ini

| Hal | Kenapa tidak bisa | Tahap |
|---|---|---|
| Chat langsung dengan Claude di dalam halaman (balasan seketika) | Sesi Claude berjalan di browser, di dalam claude.ai. Tidak ada API dari halaman ke sesi itu. Butuh jembatan tambahan: Muse menyalin pesan ke dan dari chat Project, atau memakai API Anthropic yang berarti API key (secret) dan biaya | **Tahap 3**, Task HIGH terpisah dengan rencana dan Security review |
| Angka token dan biaya per kursi | Tidak ada sumber yang bisa dibaca server | Tidak dijadwalkan |
| Status "online" kursi secara real-time | Server tidak memantau Chrome atau sesi Claude | Diganti "terakhir aktif" |
| Notifikasi seketika | Tidak ada webhook (tidak ada endpoint publik) | Jeda ≤ 60 detik dari polling |

### 4.4 Tahapan implementasi (masing-masing Task terpisah setelah desain ini di-merge)

| Tahap | Syarat mulai | Isi | Risiko yang diusulkan |
|---|---|---|---|
| 1 | **K-07 disetujui dan dicatat di DECISIONS.md**, ditambah K-06 (daftar model) | `seats.json`, server baca-saja (§3.2), parser + kasus uji (§3.4), mode live di halaman (baca saja), mode demo tetap | **HIGH**: menyentuh env/secret (token) dan dependency baru, wajib Security review (AGENTS.md §5) |
| 2 | Tahap 1 selesai; S-07 sudah dipraktikkan Muse; K-11 diputuskan | Endpoint tulis (§3.3), idempotency, form di halaman, audit A-1 s.d. A-4 (§6.1). Security review wajib memeriksa audit edit badan Issue (A-4) | **HIGH**: menulis ke GitHub dengan token |
| 3 | Desain terpisah disetujui | Jembatan chat langsung ke Claude | **HIGH** |

---

## 5. Yang tetap dummy, dihapus, atau diubah

| Elemen mockup | Mode live | Alasan |
|---|---|---|
| Angka token per kursi, progress bar token | **Diganti** hitungan Task aktif/selesai | Tidak ada sumber token untuk sesi Claude di browser |
| Biaya per kursi dan total biaya | **Dihapus** | Tidak ada biaya per sesi yang bisa dihitung. Menampilkan angka karangan melanggar prinsip "jangan ngarang angka" |
| Baris total panel tim (token + biaya) | **Diganti** "n Task aktif · m selesai 30 hari · k kursi" | Sama dengan dua baris di atas |
| Slider limit token harian | **Dihapus** | Tidak ada yang menegakkan limit itu |
| Status `limit tercapai` per kursi + denyut | **Diganti** banner global batas pemakaian Claude (bila K-03 disetujui) | Batas pemakaian berlaku per akun claude.ai, bukan per kursi |
| Channel `#job-hackathon/caption/deploy/crypto` dan isinya | **Dihapus**, diganti tab per Issue Task | Job itu fiktif dan tidak ada di repo |
| Deskripsi channel di subtitle | **Diganti** deskripsi dari Issue (§2.2) | Channel fiktif dihapus |
| Draft d1–d3 (hackathon, caption, crypto) | **Dihapus** | Fiktif. Approval Queue diisi PR dan Issue asli |
| Tombol Approve/Reject | **Diganti** "Buka di GitHub" | Approval sah = approve + merge dari akun Owner (AGENTS.md §6) |
| Riwayat keputusan lokal di Approvals | **Diganti** PR yang di-merge/ditutup 14 hari terakhir | Keputusan asli ada di GitHub |
| Gerbang "ketik LIVE" + `Deploy --live` | **Diganti** status `DEPLOY_PROPOSAL` aplikasi ber-Vercel (saat ini Form Proyek) + tautan, atau "Tidak ada deploy yang menunggu" | Deploy produksi CRITICAL, hanya ditekan Owner di Vercel |
| Balasan otomatis kursi di composer | **Dihapus** | Balasan asli datang sebagai komentar atau PR. Chat seketika ada di Tahap 3 |
| 8 aturan Memori Inti versi mockup | **Diganti** isi AGENTS.md + DECISIONS.md | Aturan yang berlaku adalah aturan repo |
| Kursi Aceng, Asep, Marni (peran Scout, Copywriter, Riset) | **Tetap** sebagai kursi, status `standby` sampai ada Task dengan peran itu | Peran sah. Hanya isi job dummy-nya yang dihapus. Owner boleh menghapus kursi lewat PR `seats.json` (K-04) |
| Tanggal "Senin, 30 Nov 2026 (dummy)" di Home | **Diganti** tanggal hari ini dan `generatedAt` snapshot | — |
| Semua elemen di atas | **Tetap ada di mode demo** | Mode demo dipakai untuk presentasi dan saat server tidak tersedia |

---

## 6. Aturan keamanan (bisa dicek)

| ID | Aturan | Cara cek |
|---|---|---|
| S-01 | Token tidak pernah ada di repo, Issue, PR, chat, atau log | `git grep` pola token GitHub (`ghp_`, `github_pat_`) di repo = 0 hasil. Log server tidak mencetak header `Authorization` |
| S-02 | Token tidak pernah dikirim ke halaman | Semua respons `/api/*` dan `index.html` tidak memuat token. Tab Network di browser tidak menunjukkan request langsung ke `api.github.com` |
| S-03 | Token milik akun bot, bukan akun Owner (D-10) | Issue yang dibuat dari halaman bertuliskan penulis `<BOT_LOGIN>` |
| S-04 | Izin token minimum sesuai tabel §3.1: tanpa Contents write, Pull requests write, Administration, Workflows, Actions, atau Secrets | Halaman pengaturan token di akun bot, dicek Owner |
| S-05 | Server hanya bisa diakses lewat Tailscale | (a) Dari jaringan di luar tailnet, `<PORT>` tidak terjangkau. (b) `tailscale funnel` tidak aktif. (c) Server tidak bind ke `0.0.0.0`. (d) **Dari browser di laptop server sendiri**, halaman web lain yang mencoba `fetch` ke server gagal karena `Host`/`Origin` ditolak dan tidak ada header CORS. Catatan: (d) hanya berlaku untuk browser, lihat S-17 |
| S-06 | Server tidak menyediakan aksi approve, merge, review, menutup Issue, mengedit badan Issue, mengubah label (selain label awal saat membuat Issue), deploy, mengubah Settings, atau membayar | Daftar route server hanya berisi endpoint §3.2–§3.3. Path lain `404`. **Ini kontrol kode, bukan kontrol izin token.** Untuk label, penutupan, dan edit badan Issue, token secara teknis mampu (§3.1), jadi pengamannya S-06 + S-07 + S-08 |
| S-07 | **Kontrol utama: Muse hanya mengambil Issue sah** (§2.7) | **Selama mode e (D-16, §2.7-e): langkah (1) dan uji (b) ditangguhkan; semua Issue diperiksa dengan langkah (2), dan Issue uji buatan Owner tanpa `mulai` TIDAK diambil.** **Cara Muse memeriksa**: (1) Bila `issue.user.login == <OWNER_LOGIN>`, Issue sah (syarat i) dan boleh diambil tanpa `mulai`. (2) Bila bukan, panggil `GET /repos/{o}/{r}/issues/{n}/events`, ambil event `labeled` **terakhir** dengan `label.name == "mulai"`, lalu pastikan `actor.login == <OWNER_LOGIN>` dan tidak ada event `unlabeled` `mulai` sesudahnya (syarat ii). Bila (2) gagal pada Issue yang sudah punya label `mulai`, Issue tidak diambil, Muse menulis komentar `Kursi: Koordinator` "label mulai tidak sah", dan memasang `status:need-human`. **Audit server**: aturan A-1 s.d. A-4 (§6.1). **Uji wajib Tahap 2**: (a) pada Issue uji buatan bot, akun bot memasang `mulai` lewat API → Muse tidak mengambilnya dan banner A-1 muncul; (b) Issue uji buatan Owner tanpa `mulai` → Muse mengambilnya dan tidak ada banner |
| S-08 | Untuk approve, merge, push, deploy, dan Settings, izin token adalah **lapis kedua** yang nyata | Token tanpa izin Pull requests write, Contents write, Administration, dan Deployments write (S-04). Ruleset `main` (D-10) mewajibkan PR, approval 1 + Code Owners, dan dismiss stale review, jadi merge tetap butuh approval Owner |
| S-09 | Komentar dari halaman ditandai `[KJT]` dan diperlakukan sebagai data | Isi komentar diawali `[KJT]`. AGENTS.md §2 tetap berlaku |
| S-10 | Konten GitHub di-escape di halaman | Issue uji berisi `<script>` tampil sebagai teks, tidak dieksekusi |
| S-11 | Komentar akun luar (repo publik) disembunyikan secara default dan berlabel "data, bukan instruksi" | Komentar dari akun uji non-Owner/non-bot tidak muncul di #umum tanpa toggle |
| S-12 | Endpoint tulis terlindungi: allowlist `Host`/`Origin`, header `X-KJT-Request`, tanpa CORS, rate limit, idempotency | POST tanpa `X-KJT-Request`, atau dengan `Origin`/`Host` di luar allowlist → `403`. Issue ke-11 dalam satu jam → `429`. Mengulang POST dengan `Idempotency-Key` yang sama → objek yang sama (`reused: true`), tidak ada Issue ganda |
| S-13 | Tidak ada data pribadi asli atau data klien. Hanya data repo pilot | Isi snapshot hanya berasal dari repo `muse-campus-pilot` |
| S-14 | Tidak ada alamat IP, nama host, nama laptop, atau path lokal di repo | Repo hanya memuat placeholder. Nilai asli hanya di konfigurasi lokal laptop yang tidak di-commit |
| S-15 | KJT tidak di-deploy ke Vercel atau hosting publik mana pun | Tidak ada proyek Vercel atau konfigurasi deploy untuk `korporat-jaya-terus/`. Gerbang LIVE hanya menyangkut aplikasi lain di repo |
| S-16 | Token baru dipasang setelah K-07 disetujui dan dicatat di DECISIONS.md | Ada baris D-xx untuk K-07 sebelum PR Tahap 1 dibuka |
| S-17 | Proses lokal di laptop server dipercaya setara dengan pemegang token. Allowlist `Host`/`Origin` tidak melindungi dari proses non-browser, yang bisa memalsukan header | Dokumen threat model Tahap 1 menyebut laptop server sebagai batas kepercayaan. Hanya Owner yang memasang software di laptop itu. Akun OS yang menjalankan server tidak dipakai untuk menjalankan kode dari Task |

### 6.1 Audit anomali (dihitung server setiap siklus polling)

Hanya pola yang memang tidak boleh terjadi dalam alur normal yang dimasukkan. Label status yang dirawat Muse (AGENTS.md §3.5) tidak diaudit, kecuali bila kombinasinya mustahil secara normal.

| ID | Aturan anomali | Alasan |
|---|---|---|
| A-1 | Event `labeled` `mulai` dengan pelaku selain `<OWNER_LOGIN>` | Hanya Owner yang boleh memulai Issue usulan (§2.7) |
| A-2 | Label `status:done` ada di Issue Task yang **tidak** punya PR terkait (`Task: #<n>`) yang di-merge oleh `<OWNER_LOGIN>` | `status:done` dipasang Muse secara normal setelah merge Owner. Tanpa merge Owner, label itu tidak masuk akal. Pengecualian: Issue yang ditutup Owner sebagai "tidak dikerjakan" (`state_reason: not_planned` oleh `<OWNER_LOGIN>`) tidak dianggap anomali |
| A-3 | Label `sumber:kjt` dipasang **setelah** Issue dibuat (event `labeled` lebih dari 60 detik setelah `created_at`), atau ada di Issue yang baris pertama badannya bukan `[KJT]`. **Mode e (Task #36):** pemasangan belakangan **bukan** anomali bila penulis Issue **dan** pelaku event `labeled` keduanya `<OWNER_LOGIN>` (Owner memasang label manual bila parameter `labels` tautan pra-isi tidak terpasang). Baris pertama bukan `[KJT]` tetap A-3 untuk semua penulis; pemasangan belakangan oleh pelaku lain (bot, akun luar) tetap A-3 | Server hanya memasang `sumber:kjt` saat membuat Issue. Pola lain bisa membuat Issue tampil palsu sebagai "Owner via halaman". Issue tulisan Owner yang dilabel Owner tidak bisa dipalsukan bot, jadi pengecualian itu tidak membuka jalur pemalsuan |
| A-4 | Badan Issue Task diedit oleh selain `<OWNER_LOGIN>` setelah Issue mendapat `status:working` (dari riwayat edit GraphQL `userContentEdits`) | AGENTS.md §3.2: setelah `status:working`, DoD hanya boleh diubah Owner. Dibangun di Tahap 2 dan wajib diperiksa di Security review Tahap 2 |
| — | Label `gate` | **Tidak diaudit** sampai K-11 menetapkan siapa yang memasang label `gate` (AGENTS.md §6 tidak menyebutnya) |

Setiap anomali tampil sebagai banner di Home dan tanda di kartu atau tab Issue terkait. Anomali tidak memblokir apa pun secara otomatis. Owner yang menilai.

### 6.2 Bila laptop mati atau gangguan

| Kejadian | Akibat | Yang tetap aman / pemulihan |
|---|---|---|
| **Laptop mati / tidur / offline** | Halaman KJT live tidak bisa dibuka (server ikut mati). Muse juga berhenti, jadi tidak ada Task baru yang diambil. Remote desktop darurat (D-06) juga tidak tersedia. Task yang sedang dikerjakan bisa tertinggal di `status:working`, dengan sebagian hasil hanya ada di chat Claude (chat itu tersimpan di claude.ai, bukan di laptop) | Semua data (Issue, PR, review, STATUS, DECISIONS) tetap di GitHub. Owner tetap bisa membaca, approve, dan merge dari GitHub di perangkat Owner. Halaman tidak bisa mengirim apa pun saat server mati, jadi tidak ada perintah baru yang hilang |
| **Laptop hidup lagi** | Server membangun ulang snapshot dari GitHub pada polling pertama. Server stateless, cache boleh dibuang | **Pemulihan Task**: (1) Muse mencari Issue `status:working`/`status:rework` tanpa aktivitas > 2 jam. (2) Muse membaca Issue, komentar, branch `agent/<n>-<slug>` (bila ada), dan `project/JOURNAL.md`. (3) Bila chat Claude untuk Task itu masih ada di Project, Muse melanjutkan di chat yang sama. Bila tidak ada, Muse membuka chat baru dengan konteks Issue + branch. (4) Muse menulis komentar `Kursi: Koordinator` "Dilanjutkan setelah gangguan; hasil sebelumnya: <ada di branch / hilang>". (5) Bila hasil tidak bisa dipulihkan, Issue dipasangi `status:need-human` |
| **Respons POST hilang** (jaringan putus setelah Issue dibuat) | Owner mencoba lagi | Percobaan ulang memakai `Idempotency-Key` yang sama. Server menemukan penanda `kjt-key` dan mengembalikan Issue yang sudah ada, jadi tidak ada Issue ganda (S-12) |
| **GitHub tidak bisa diakses** | Halaman menampilkan snapshot terakhir dengan banner "data per <waktu>, GitHub tidak terjangkau". Semua tombol tulis nonaktif | POST yang gagal sebelum sampai ke GitHub tidak membuat apa pun, dan halaman memberi tahu. POST yang statusnya tidak pasti diselesaikan lewat idempotency |
| **Token dicabut atau kedaluwarsa** | `githubOk: false`, perilaku sama dengan baris di atas | Owner memasang token baru di laptop. Repo tidak perlu diubah |
| **File `index.html` dibuka langsung tanpa server** | Mode demo dengan data dummy | Tidak ada request jaringan |

---

## 7. Keputusan terbuka untuk Owner

Bila disetujui, keputusan dicatat di DECISIONS.md lewat PR terpisah (D-xx).

| ID | Pertanyaan | Usulan |
|---|---|---|
| K-01 | `seats.json` di repo sebagai sumber definisi kursi; ganti nama, tambah agent, dan ganti model lewat Issue usulan → PR | Ya |
| K-02 | Konvensi baris pertama `Kursi: <Peran>` pada komentar bot agar halaman bisa mengatribusi. Nilai dicocokkan dengan `peran[]` kursi (§2.1). Sobirin memakai `Kursi: Koordinator` | Ya, dipraktikkan Muse |
| K-03 | Label `blokir:limit` + komentar `LIMIT: reset ~<waktu>` di Issue yang sedang dikerjakan saat akun Claude kena batas pemakaian. Ditampilkan sebagai banner global, dan Muse mencabut label setelah reset | Ya. Bila ditolak, banner tidak ada di mode live |
| K-04 | Kursi Scout, Copywriter, dan Riset tetap ada atau dihapus | Tetap, status `standby` |
| K-05 | Risiko Tahap 1 dan 2 = HIGH (token di server) | Ya |
| K-06 | Daftar model di `seats.json`, ditulis persis seperti nama di pemilih model claude.ai (`<MODEL-SONNET>`, `<MODEL-HAIKU>`) | Ditetapkan Owner sebelum Tahap 1 |
| K-07 | **Izinkan satu token bot fine-grained (izin sesuai §3.1) disimpan di laptop server (environment variable atau secret store OS), dipasang Owner.** Lokasi ini tidak dicakup AGENTS.md §8, yang hanya menyebut dashboard Vercel/Neon | Ya, dicatat sebagai D-xx. Bila perlu, AGENTS.md §8 diubah lewat Task HIGH tersendiri. **Tahap 1 terblokir sampai K-07 disetujui** |
| K-08 | Konvensi baris `Commit: <sha>` di komentar `REVIEW:` agar halaman bisa menandai review usang | Ya. Tanpa K-08, halaman memakai cadangan perkiraan waktu (§2.6) |
| K-09 | Label `peran:<x>` dipasang Muse saat triase Issue tanpa baris `Peran:`, dan label `sumber:kjt` dipasang server pada Issue dari halaman | Ya |
| K-10 | Label `status:*` dipasang Muse di **Issue Task**, bukan di PR | Ya |
| K-11 | Siapa yang memasang label `gate` dan `gate:<n>` di PR gate (AGENTS.md §6 tidak menyebutnya) | Muse memasangnya saat membuka PR untuk Task gate. Setelah diputuskan, audit §6.1 bisa diberi aturan untuk label `gate` (misalnya `gate` di PR yang Task-nya bukan Task gate). Sampai itu, `gate` tidak diaudit |

---

## 8. Cek DoD Task #11

- [x] Semua panel KJT dipetakan ke sumber data, atau dinyatakan dummy/dihapus dengan alasan: §2.2 dan §5. Panel yang dicakup: kursi, total panel tim, ganti nama, tambah agent, chat #umum, channel job, subtitle channel, composer, Approval Queue (Menunggu, Gerbang LIVE, Riwayat), badge, Memori Inti, gerbang LIVE, Home, Jobs, Settings, komponen UI.
- [x] Arsitektur backend, bind Tailscale, token hanya di server (dengan syarat K-07), dan kemampuan teknis token yang ditulis jujur: §3.1
- [x] Endpoint dengan method, path, data, dan idempotency: §3.2–§3.3
- [x] Alur perintah langkah demi langkah, termasuk triase peran dan yang tidak bisa live: §4
- [x] Aturan keamanan yang bisa dicek, definisi Issue sah (§2.7), audit anomali (§6.1), dan skenario laptop mati beserta pemulihannya: §6
- [x] Tanpa token, secret, IP, nama host, nama laptop, path lokal, atau data pribadi. Hanya placeholder.
- [ ] `gate-check` hijau di PR (diisi saat PR dibuka)
- [ ] PR disetujui dan di-merge Owner
