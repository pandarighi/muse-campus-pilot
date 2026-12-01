# KJT server (Tahap 1, baca-saja)

Server kecil yang menyajikan `korporat-jaya-terus/index.html` dan 10 endpoint baca (`/api/*`) dari data repo GitHub. Dasar: `docs/design/KJT-LIVE-DESIGN.md` §3.1–§3.4, Task #13, keputusan D-11 (K-07) dan D-12 (K-06).

- **Bahasa**: Node.js ≥ 22 (sejalan D-02; `node --test` memakai pola glob bawaan Node 22, jadi `npm test` juga jalan di Windows). **Tanpa dependency eksternal**: hanya modul bawaan (`http`, `fetch`, `crypto`, `node:test`). Tidak ada `npm install` dari registry, jadi tidak ada rantai pasok baru.
- **Tanpa database.** State hanya cache di memori (snapshot + ETag per URL). Restart = cache kosong, dibangun ulang pada polling pertama. File cache opsional di desain **tidak diimplementasikan** di Tahap 1.
- **Baca-saja.** Klien GitHub hanya mengirim `GET`. Server hanya menerima `GET`/`HEAD`; method lain dijawab `405`, path lain `404`. Endpoint tulis (§3.3) baru ada di Tahap 2.

## Struktur

```
korporat-jaya-terus/
  index.html            halaman (mode demo + mode live baca-saja)
  seats.json            definisi kursi (§2.1, K-06)
  server/
    package.json        skrip start/check/test, tanpa dependency
    src/main.js         titik masuk: config → cek token milik bot → polling → listen
    src/config.js       env var, validasi bind/allowlist/token
    src/github.js       klien GitHub GET + ETag; token hanya ke api.github.com
    src/fetcher.js      satu siklus polling (60 detik)
    src/model.js        snapshot: kursi, Task, Issue sah, review usang, Approval Queue, timeline, anomali A-1..A-3
    src/parsers.js      parser AGENTS.md / DECISIONS.md / STATUS.md / seats.json (§3.4)
    src/http.js         route, allowlist Host/Origin, Sec-Fetch-Site, CSP, tanpa CORS
    test/               uji parser (3 kasus wajib), model, integrasi server; GitHub palsu
```

## Environment variable

| Nama | Wajib | Isi |
|---|---|---|
| `KJT_GITHUB_TOKEN` | ya | Token **fine-grained** akun bot, dipasang Owner (D-11). Token classic ditolak. Server menghapusnya dari `process.env` setelah dibaca supaya tidak diwariskan ke proses anak, **tetapi nilai itu tetap ada di lingkungan awal proses**: proses lain yang berjalan dengan akun OS yang sama tetap bisa membacanya (mis. `/proc/<pid>/environ` di Linux, alat debug proses di Windows). Lihat S-17 |
| `KJT_REPO` | ya | `<owner>/<repo>` |
| `KJT_OWNER_LOGIN` | ya | `<OWNER_LOGIN>` |
| `KJT_BOT_LOGIN` | ya | `<BOT_LOGIN>`. Server menolak jalan bila token bukan milik login ini, atau milik Owner (S-03, D-10) |
| `KJT_BIND_HOST` | ya | `<TAILSCALE-IP>` (100.64.0.0/10 atau fd7a:115c:a1e0::/48) **atau** `127.0.0.1` bila memakai `tailscale serve`. `0.0.0.0`, `::`, IP LAN, dan nama host ditolak |
| `KJT_PORT` | ya | `<PORT>` (1024–65535) |
| `KJT_ALLOWED_HOSTS` | tidak | Nilai `Host` tambahan, dipisah koma. **Hanya untuk nama `tailscale serve` milik tailnet sendiri** (`<NAMA>.<TAILNET>.ts.net`) atau alamat Tailscale/loopback lain milik laptop ini. Server menolak nama lain (bukan `*.ts.net`). Jangan isi nama host publik atau milik pihak lain. Default hanya `<BIND_HOST>:<PORT>` |
| `KJT_POLL_SECONDS` | tidak | Default 60 (30–600) |
| `KJT_MAIN_BRANCH` | tidak | Default `main` (untuk check `gate-check`) |
| `KJT_DEPLOY_TARGET` | tidak | Nama aplikasi di Gerbang LIVE. Default `Pilot Form Proyek` |

Nilai asli hanya ada di laptop server. Jangan menulisnya ke file yang di-commit (S-14).

## Langkah Owner menjalankan server

1. **Buat token** (akun bot, bukan akun Owner): GitHub → Settings → Developer settings → Fine-grained tokens. Repository access: hanya repo ini.
   **Rekomendasi Tahap 1: Issues = Read** (bukan Read & Write). Server Tahap 1 tidak menulis apa pun, jadi izin tulis belum dibutuhkan. Ini lebih ketat dari D-11 dan tetap sah. Izin tulis Issues baru dipasang di Tahap 2.
   Izin lengkap Tahap 1: Metadata **Read**, Contents **Read**, Issues **Read**, Pull requests **Read**, Checks **Read**, Commit statuses **Read**, Deployments **Read**. Izin lain: **No access**. Beri masa berlaku, misalnya 30–90 hari.

   **Ceklis S-04 (dicek Owner di halaman token akun bot sebelum server pertama kali jalan):**
   - [ ] Token dibuat dari akun **bot**, bukan akun Owner
   - [ ] Resource owner dan Repository access = hanya repo `<owner>/<repo>` (bukan "All repositories")
   - [ ] Contents = **Read** (bukan Read and write)
   - [ ] Issues = **Read** untuk Tahap 1
   - [ ] Pull requests = **Read**; Checks, Commit statuses, Deployments = **Read**
   - [ ] Administration, Workflows, Actions, Secrets, Environments, Webhooks, dan izin lain = **No access**
   - [ ] Account permissions (izin akun) = semua **No access**
   - [ ] Ada tanggal kedaluwarsa
2. **Pasang Node.js ≥ 22** di laptop server (hanya Owner yang memasang software di laptop itu, S-17).
3. **Pasang token di environment proses**, jangan di file repo. Contoh (PowerShell, hanya untuk sesi terminal itu):
   ```powershell
   $env:KJT_GITHUB_TOKEN = Read-Host -AsSecureString "Token" | ConvertFrom-SecureString -AsPlainText
   ```
   atau bash:
   ```bash
   read -rs KJT_GITHUB_TOKEN && export KJT_GITHUB_TOKEN
   ```
   Untuk layanan permanen, pakai secret store OS / variabel layanan yang hanya bisa dibaca akun OS penjalan server. Jangan simpan di `.env` di dalam folder repo.
   Penting: siapa pun yang bisa menjalankan proses dengan akun OS yang sama bisa membaca token dari proses server (lihat tabel env di atas). Jalankan server dengan akun OS khusus, dan jangan jalankan kode dari Task dengan akun itu (S-17).
4. **Isi variabel lain** (contoh bash, nilai diganti):
   ```bash
   export KJT_REPO='<owner>/<repo>' KJT_OWNER_LOGIN='<OWNER_LOGIN>' KJT_BOT_LOGIN='<BOT_LOGIN>'
   export KJT_BIND_HOST='<TAILSCALE-IP>' KJT_PORT='<PORT>'
   ```
5. **Cek dan uji** (tanpa token, tanpa jaringan):
   ```bash
   cd korporat-jaya-terus/server
   npm run check && npm test
   ```
   Hasil yang diharapkan: `# tests 31`, `# pass 31`, `# fail 0`.
6. **Jalankan**: `npm start` (sama dengan `node src/main.js`). Log yang diharapkan: `token terverifikasi milik akun bot`, `KJT server baca-saja aktif: ...`, lalu `poll ok ...` tiap 60 detik.
7. **Akses dari perangkat Owner**: `http://<TAILSCALE-IP>:<PORT>/`.
   Pilihan lain lewat `tailscale serve` (bukan `funnel`): set `KJT_BIND_HOST=127.0.0.1`, `KJT_ALLOWED_HOSTS=<NAMA>.<TAILNET>.ts.net`, lalu `tailscale serve --bg <PORT>`. Pastikan `tailscale funnel status` kosong.
8. **ACL Tailscale**: hanya perangkat Owner yang boleh ke `<PORT>` laptop server (S-05).

Menghentikan: Ctrl+C. Mencabut akses: hapus token di halaman token akun bot; server akan menampilkan `githubOk: false`.

## Kontrol keamanan yang ada di kode

| Kontrol | Di mana |
|---|---|
| Bind hanya Tailscale/loopback, tidak pernah `0.0.0.0` | `config.js` `isAllowedBindHost` |
| Allowlist `Host` di **semua** request (lawan DNS rebinding) | `http.js` |
| Allowlist `Origin` bila header ada; `Origin: null` ditolak | `http.js` |
| `/api/*` menolak `Sec-Fetch-Site` selain `same-origin`/`none` | `http.js` |
| Tidak ada header CORS sama sekali | `http.js` (diuji) |
| Hanya `GET`/`HEAD`; tidak ada endpoint tulis | `http.js` (diuji: POST/PUT/PATCH/DELETE → 405) |
| Token tidak pernah di respons atau log; log hanya `method path status ms` | `http.js`, `github.js` (diuji) |
| Token dihapus dari `process.env` (tidak diwariskan ke proses anak). **Bukan** perlindungan dari proses lain dengan akun OS yang sama | `main.js` |
| Konten akun luar (Issue, komentar) diberi tanda `external`, tidak dipetakan ke kursi, tidak dipakai untuk usulan nama, dan disembunyikan halaman secara default | `model.js`, `index.html` |
| Token hanya dikirim ke `https://api.github.com/`, redirect ditolak | `github.js` |
| Token harus fine-grained dan milik `KJT_BOT_LOGIN`, bukan Owner | `config.js`, `main.js` |
| CSP `index.html`: skrip inline hanya lewat hash SHA-256 dari file itu, `connect-src 'self'`, `frame-ancestors 'none'` | `http.js` |
| Teks GitHub dikirim mentah; halaman me-render dengan `textContent`/`esc()` | `index.html` |
| Komentar `REVIEW:` dari akun luar tidak dihitung sebagai putusan | `model.js` (diuji) |

Batas kepercayaan: proses lain di laptop server bisa memalsukan header dan setara dengan pemegang token (S-17). Jangan jalankan kode dari Task dengan akun OS yang menjalankan server.

## Asumsi implementasi (untuk reviewer)

- **Issue Task** = semua Issue (bukan PR) kecuali `DEPLOY_PROPOSAL`. `DEPLOY_PROPOSAL` dikenali dari label `DEPLOY_PROPOSAL`/`deploy-proposal` atau judul berawalan `DEPLOY_PROPOSAL`.
- `Peran:`/`Risiko:` dibaca sebaris (`Peran: X`, juga setelah `. ` seperti `Peran: Backend, Frontend. Risiko: HIGH.`) atau gaya issue form (`### Peran` lalu baris nilai). Nilai berisi beberapa peran (`Backend, Frontend`) dicocokkan per bagian; kursi pertama yang cocok dipakai.
- Jendela data: Issue/PR terbuka + yang ditutup ≤ 30 hari; komentar dan event repo 200 terbaru; Issue 300 terbaru. Riwayat event per Issue diambil untuk Issue terbuka dan Issue tertutup ≤ 30 hari berlabel `sumber:kjt`/`status:done`/`mulai`.
- A-4 (edit badan Issue) **belum** ada, sesuai desain (Tahap 2).
- Issue dari login selain Owner dan bot ditandai `external`. Issue seperti itu tidak dipetakan ke kursi sampai sah (label `mulai` dari Owner, §2.7 ii).
- Pill "usulan nama" hanya muncul dari Issue berlabel `usulan` + `sumber:kjt`, ditulis bot, dan tidak kena A-3.
- Timeline #umum hanya memuat perubahan label `status:*` (§2.2). Label lain tetap terlihat di GitHub.
- Gerbang LIVE hanya menampilkan deployment yang environment-nya mengandung "preview" (tidak peka huruf besar/kecil). **Cek saat run pertama**: nama environment preview Vercel di repo ini (mis. `Preview`) memang cocok.
- A-2 hanya dihitung untuk Issue terbuka atau yang ditutup ≤ 30 hari.
- Parser: judul `## 3.1` dianggap bagian dari §3; butir daftar bersarang (indentasi ≥ 2 spasi) digabung ke butir induknya dengan pemisah ` · `.
- Atribusi `Owner via halaman` untuk Issue butuh label `sumber:kjt` + baris pertama `[KJT]` + tidak kena A-3. Karena Tahap 1 belum punya endpoint tulis, pada praktiknya belum ada Issue seperti itu.
