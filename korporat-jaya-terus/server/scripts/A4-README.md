# A-4 — pemeriksaan keterbacaan GraphQL userContentEdits (Task #30)

Skrip: `korporat-jaya-terus/server/scripts/check-a4-graphql.js` (Node 22+, tanpa dependency).

- Token HANYA dari environment variable `KJT_GITHUB_TOKEN`, variabel yang sama dengan server (token baca D-11).
- Skrip tidak pernah mencetak token: tidak di keluaran dan tidak di pesan galat. Nilai token yang muncul di respons diganti `[TOKEN-DISEMBUNYIKAN]`.
- Skrip diagnostik terpisah, bukan bagian server: server tetap baca-saja tanpa endpoint baru. GraphQL selalu memakai POST, tetapi isinya hanya `query` (tanpa `mutation`).
- Isi `diff` tidak dicetak, hanya panjangnya, supaya isi Issue tidak tumpah ke log.

## Pemakaian

```
node korporat-jaya-terus/server/scripts/check-a4-graphql.js <owner> <repo> <nomor-issue> [bot-login]
```

- `bot-login` opsional, default `pandarighi-bot` (D-10). Argumen ini hanya untuk dipakai bila token milik akun bot lain; bukti PR wajib menampilkan baris `viewer: pandarighi-bot`.
- `<nomor-issue>` WAJIB Issue yang badannya **pernah diedit** (lihat "Memilih Issue").

## Identitas token: viewer { login } (baru, rework ronde 1, A4-1)

Query memuat `viewer { login }`, dan skrip mencetak `viewer: <login>`.
Identitas diperiksa **sebelum** putusan apa pun:
- `viewer` sama dengan `bot-login` (tidak peka huruf besar/kecil): lanjut ke pemeriksaan A-4.
- `viewer` berbeda: pesan `token bukan milik akun bot (viewer: <login>)`, **exit 2**, dan putusan A-4 tidak diambil. Ini mempersempit risiko token fine-grained milik Owner, yang juga berawalan `github_pat_` dan sebelumnya lolos.
- `viewer` tidak terbaca: pesan "Identitas token tidak terverifikasi", **exit 2**, dan putusan tidak diambil.

## Kode keluar

| Kode | Arti |
|---|---|
| 0 | **A-4 READABLE**, terbukti: `totalCount > 0` dan riwayat edit terbaca |
| 1 | **A-4 NOT READABLE**: HTTP bukan 200, galat GraphQL, atau field null |
| 2 | Argumen/konfigurasi salah, token tidak ada/bukan fine-grained, atau **token bukan milik akun bot** / identitas tidak terverifikasi; galat GraphQL tanpa data sama sekali → exit 2 'identitas tidak terverifikasi' (tanpa alasan; periksa token/ulangi) |
| 3 | **A-4 BELUM TERBUKTI**: field terjawab tetapi `totalCount = 0` (Issue belum pernah diedit). Ulangi dengan Issue lain |

`totalCount = 0` **bukan** bukti READABLE. Daftar kosong tidak membedakan "belum pernah diedit" dari "riwayat disembunyikan". Bukti READABLE hanya `exit 0` dengan minimal satu node riwayat edit.

## Memilih Issue (wajib Issue yang pernah diedit)

1. Buka daftar Issue repo di GitHub, termasuk yang sudah ditutup.
2. Buka sebuah Issue. Bila badan Issue (komentar pertama) pernah diedit, di kepala komentar itu ada penanda **"edited"** (atau **"diedit"**). Klik penanda itu: GitHub menampilkan daftar riwayat edit.
3. Pakai nomor Issue itu sebagai `<nomor-issue>`. Jangan menebak nomor dan jangan memakai Issue yang tidak menunjukkan penanda "edited".
4. Bila tidak ada satu pun Issue yang pernah diedit, Owner mengedit badan satu Issue uji non-Task (tidak berstatus status:working) sekali (mis. menambah satu baris), lalu jalankan skrip pada Issue itu.

## Perintah di laptop server (PowerShell 7, dari root repo)

Owner memasang token sendiri. Nilai token TIDAK pernah ditulis di perintah, file, chat, atau log.

```powershell
# 0) Pastikan versi Node
node --version          # harus v22 atau lebih baru

# 1) Pasang token untuk sesi ini saja, diketik tersembunyi (tidak tampil di layar, tidak masuk riwayat)
$s = Read-Host -AsSecureString -Prompt 'Token baca D-11'
$env:KJT_GITHUB_TOKEN = [System.Net.NetworkCredential]::new('', $s).Password
Remove-Variable s
#    (Bila token sudah tersimpan di environment/secret store OS untuk server, langkah 1 dilewati.)

# 2) Isi nomor Issue yang PERNAH diedit (lihat "Memilih Issue"), lalu jalankan
$issue = Read-Host -Prompt 'Nomor Issue yang pernah diedit'
node korporat-jaya-terus/server/scripts/check-a4-graphql.js pandarighi muse-campus-pilot $issue
"exit=$LASTEXITCODE"

# 3) Hapus token dari sesi bila tadi dipasang di langkah 1
Remove-Item Env:KJT_GITHUB_TOKEN
```

Yang disalin ke PR hanya keluaran skrip: baris `HTTP ...`, baris `viewer: ...`, baris `totalCount`/`nodes`, dan baris putusan, plus `exit=`. Keluaran ini tidak memuat token.

## Keluaran yang diharapkan

### READABLE (exit 0): satu-satunya bukti sah

```
Memeriksa GraphQL userContentEdits untuk pandarighi/muse-campus-pilot Issue #<n> ...
HTTP 200
viewer: pandarighi-bot
userContentEdits.totalCount = 2
nodes (maks. 10) = 2
- <editedAt> oleh <login> · diff <panjang> karakter
- <editedAt> oleh <login> · diff <panjang> karakter
A-4 READABLE
exit=0
```
Cara membacanya untuk Tahap 2b-d2 sama dengan skrip ini: `repository.issue(number).userContentEdits(first: N) { nodes { editedAt editor { login } diff } }` lewat POST https://api.github.com/graphql dengan token baca, dan `viewer { login }` dicek sama dengan akun bot. Pemeriksaan isi A-4 (edit non-Owner setelah `status:working`) dibangun di Tahap 2, bukan di 2a.

### BELUM TERBUKTI (exit 3): bukan bukti, ulangi dengan Issue lain

```
HTTP 200
viewer: pandarighi-bot
userContentEdits.totalCount = 0
nodes (maks. 10) = 0
A-4 BELUM TERBUKTI: Issue ini belum pernah diedit (totalCount = 0). Ulangi dengan Issue yang badannya pernah diedit.
exit=3
```

### NOT READABLE (exit 1). Contoh bentuknya:

```
HTTP 403
A-4 NOT READABLE: HTTP 403 — Resource not accessible by personal access token
exit=1
```
atau galat GraphQL dengan HTTP 200 (viewer bot terbaca, field riwayat ditolak):
```
HTTP 200
viewer: pandarighi-bot
A-4 NOT READABLE: galat GraphQL — FORBIDDEN: Resource not accessible by personal access token
exit=1
```
atau token tidak sah atau kedaluwarsa:
```
HTTP 401
A-4 NOT READABLE: HTTP 401 — Bad credentials
exit=1
```
Bila hasilnya NOT READABLE, catat di PR sebagai **CELAH TERBUKA A-4**: riwayat edit badan Issue tidak bisa diaudit dengan token baca D-11. Jangan dibiarkan diam-diam.

### Token bukan milik bot (exit 2): tidak ada putusan

```
HTTP 200
viewer: <login-lain>
token bukan milik akun bot (viewer: <login-lain>); diharapkan pandarighi-bot. Putusan A-4 tidak diambil.
exit=2
```
Ganti token dengan token baca D-11 milik akun bot, lalu ulangi.

## Status putusan

Putusan akhir A-4 **belum ada**. Putusan datang dari run di laptop yang dikoordinasi koordinator, dengan Issue yang pernah diedit. Chat author tidak memegang dan tidak boleh memegang token.

Yang sudah diverifikasi author (tanpa token asli; rincian di TEST-EVIDENCE.md):
- Tanpa token: exit 2.
- Argumen kurang atau `bot-login` tidak sah: exit 2.
- Panggilan nyata ke api.github.com dengan token PALSU: HTTP 401, NOT READABLE, exit 1, token tidak tercetak.
- Simulasi respons:
  - viewer Owner → exit 2 "token bukan milik akun bot (viewer: pandarighi)";
  - viewer null → exit 2;
  - viewer bot + riwayat edit → exit 0 READABLE;
  - viewer bot + totalCount 0 → exit 3 BELUM TERBUKTI;
  - viewer bot + galat GraphQL → exit 1;
  - viewer bot tetapi argumen ke-4 berbeda → exit 2;
  - HTTP 403 → exit 1.

  Token palsu tidak tercetak di semua kasus.
