# Dashboard monitoring (privat, read-only)
    
    Satu file HTML statis (`index.html`) yang menampilkan kondisi pilot dari repo publik `pandarighi/muse-campus-pilot`. Dashboard ini berjalan di laptop dan **hanya dibuka lewat Tailscale**. Tidak ada login, token, build step, atau dependency. Semua tombol hanya membuka GitHub. Task, review, approval, dan merge tetap dilakukan di GitHub.
    
    ## Panel dan sumber data
    
    | Panel | Sumber data (semua publik, tanpa token) |
    |---|---|
    | Kesehatan: Muse terakhir aktif (peringatan bila > 2 jam) | Events API repo (aktor `pandarighi-bot`) + Issue/PR yang dibuat akun bot |
    | Kesehatan: gate-check terakhir di main | Checks API `commits/main/check-runs` (fallback: commit status `main`) |
    | Kesehatan: ruleset main | Rules API `rules/branches/main` |
    | Menunggu kamu | Issues API (PR terbuka + review Owner, Issue `status:need-human`, usulan tanpa label `mulai`) |
    | Papan Task | Issues API (label `status:*`, field Peran/Risiko dari label atau isi Issue) + Events API |
    | Gates 1–5 | PR berjudul "Gate <n>" (atau berlabel `gate:<n>`) yang sudah di-merge **oleh Owner** + fallback `project/STATUS.md` / `project/DECISIONS.md` |
    | 5 keputusan terakhir | `project/DECISIONS.md` (raw.githubusercontent.com) |
    | Jurnal terakhir | `project/JOURNAL.md` (raw.githubusercontent.com) |
    | Metrik pilot | Issue dibuat → PR "Task: #n" di-merge; rework = jumlah `REVIEW: FAIL` tercatat di PR (body, komentar, review) / label `status:rework` |
    
    ## Syarat
    
    - Tailscale terpasang dan tersambung di laptop dan di HP, dalam tailnet yang sama milik Owner.
    - Python 3 di laptop. Ini hanya dipakai sebagai server file statis.
    
    ## Menjalankan di laptop (hanya lewat Tailscale)
    
    **Langkah 1.** Pastikan Tailscale sudah tersambung, lalu lihat IP Tailscale laptop:
    
        tailscale ip -4
    
    Nilai ini disebut `<IP-TAILSCALE-LAPTOP>` di bawah. **Jangan tulis nilai sebenarnya di repo, Issue, PR, atau chat.**
    
    **Langkah 2.** Jalankan server, di-bind ke IP Tailscale saja, dan hanya menyajikan folder `dashboard`.
    
    
    Linux/macOS:
    
        python3 -m http.server 8787 --bind <IP-TAILSCALE-LAPTOP> --directory <FOLDER-REPO>/dashboard
    
    Windows (PowerShell):
    
        py -m http.server 8787 --bind <IP-TAILSCALE-LAPTOP> --directory <FOLDER-REPO>\dashboard
    
    Penting:
    
    - **Wajib memakai `--bind <IP-TAILSCALE-LAPTOP>`.** Tanpa `--bind`, atau dengan `0.0.0.0`, server terbuka ke semua jaringan, termasuk Wi-Fi lokal.
    - **Wajib memakai `--directory .../dashboard`.** `http.server` menampilkan daftar isi folder. Jangan jalankan dari folder home atau root repo.
    - Jalankan server setelah Tailscale tersambung. Kalau IP Tailscale belum ada, bind akan gagal.
    - Untuk berhenti, tekan `Ctrl+C`.
    
    **Langkah 3.** Buka di laptop: `http://<IP-TAILSCALE-LAPTOP>:8787/`
    
    ## Membuka dari HP
    
    1. Nyalakan aplikasi Tailscale di HP, dengan akun tailnet yang sama.
    2. Buka browser HP ke `http://<IP-TAILSCALE-LAPTOP>:8787/`. **Pakai IP, jangan nama MagicDNS** (lihat bagian "Header Origin" di bawah).
    3. Kalau tidak bisa dibuka, cek tiga hal: Tailscale di HP aktif, laptop menyala dan tersambung, dan server masih berjalan.
    
    ## Cek bahwa dashboard hanya terbuka lewat Tailscale
    
    Dari perangkat di Wi-Fi yang sama **tanpa** Tailscale, buka `http://<IP-LAN-LAPTOP>:8787/`. Hasilnya harus **gagal**. Kalau ternyata terbuka, hentikan server dan periksa parameter `--bind`.
    
    Bila perlu, Owner bisa mempersempit akses lewat ACL Tailscale di dashboard admin Tailscale, misalnya hanya untuk perangkat Owner. Pengaturan ini dilakukan Owner sendiri.
    
    ## Header Origin ke GitHub
    
    
    Browser selalu mengirim header `Origin` (alamat yang dipakai membuka dashboard) setiap kali dashboard mengambil data dari `api.github.com` dan `raw.githubusercontent.com`. Ini perilaku CORS bawaan browser dan tidak bisa dicegah dari halaman. Akibatnya:
    
    - Alamat Tailscale laptop terlihat oleh GitHub, tetapi tidak publik. Alamat ini juga tidak bisa dijangkau dari luar tailnet.
    - Kalau dashboard dibuka lewat nama MagicDNS, **nama laptop ikut terkirim ke GitHub**. Karena itu selalu buka lewat IP Tailscale.
    - Header `Referer` tidak dikirim (`no-referrer`).
    
    ## Bila panel kosong atau menampilkan pesan error
    
    Setiap panel menampilkan pesannya sendiri. Kalau data lama masih ada, panel memakainya dan memberi tanda "data terakhir yang berhasil dimuat".
    
    - **"Batas API GitHub tanpa token habis"**: tanpa token, GitHub hanya mengizinkan 60 permintaan per jam per IP publik, dan kuota ini dipakai bersama semua perangkat di jaringan yang sama. Satu kali refresh memakai ±3–4 permintaan, ditambah beberapa permintaan sekali jalan untuk detail PR. Auto-refresh berjalan tiap **10 menit**, jadi satu tab memakai ±20–25 permintaan per jam. Ruleset hanya dimuat ulang per jam, dan auto-refresh dijeda saat sisa kuota kurang dari 10. **ETag tidak menghemat kuota tanpa token**: respons 304 tetap dihitung, ETag hanya menghemat byte. Buka **satu tab saja**. Dua tab, atau HP dan laptop sekaligus di IP publik yang sama, bisa menghabiskan kuota. Solusinya: **tunggu ±1 jam**. Jam reset ditampilkan di header. Pilihan lain, Owner memasang token read-only sendiri di laptop. Ini **di luar Task ini**, butuh Task terpisah, dan token tidak boleh masuk repo.
    - **"Tidak bisa menghubungi api.github.com"**: koneksi internet laptop bermasalah.
    - **"Muse terakhir aktif terlihat lama"**: Events API GitHub bisa tertunda dari beberapa menit sampai beberapa jam. Bandingkan dengan aktivitas di tab Issues/PR.
    - **"Gate atau keputusan terlihat basi"**: dashboard membaca `STATUS.md`/`DECISIONS.md` apa adanya dari `main`. Status gate mengutamakan data PR yang sudah di-merge.
    
    ## Batasan
    
    - Dashboard mati bersama laptop atau server. Tidak ada salinan di internet publik (bukan GitHub Pages, bukan Vercel).
    - Tidak ada login. Yang membatasi akses **hanya Tailscale**, jadi siapa pun di tailnet yang sama bisa membukanya.
    - Data yang tampil hanya data yang sudah publik di repo: Issue, PR, label, review, check, ruleset, dan file `project/`. Tidak ada hostname, info laptop, screenshot, log Muse/Claude, atau data Drive.
    - Read-only: tidak ada tombol perintah atau approval. Semua tombol hanya tautan ke github.com.
    - Daftar Issue/PR dan event dibaca maksimal 100 item terbaru per permintaan, cukup untuk pilot.
    - Rework yang tampil adalah jumlah **yang tercatat di GitHub**: putusan `REVIEW: FAIL` di body, komentar, atau review PR Task, atau label `status:rework` (diambil yang lebih besar). Putaran review yang tidak ditulis sebagai komentar PR tidak terhitung, jadi angkanya batas bawah. Putusan review wajib ditulis sebagai komentar PR (`REVIEW: PASS|FAIL|UNCERTAIN`).
