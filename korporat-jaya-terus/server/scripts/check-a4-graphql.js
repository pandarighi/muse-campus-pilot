'use strict';
// Pemeriksaan A-4 (Issue #30, DoD): apakah token baca D-11 bisa membaca riwayat edit badan Issue
// lewat GraphQL `userContentEdits`. Skrip diagnostik terpisah, BUKAN bagian server KJT: server tetap
// baca-saja tanpa endpoint baru. Permintaan GraphQL memakai POST, tetapi isinya hanya query (tanpa mutation).
//
// Pemakaian: node scripts/check-a4-graphql.js <owner> <repo> <nomor-issue> [bot-login]
//   bot-login opsional, default "pandarighi-bot" (D-10). Pilih Issue yang badannya PERNAH diedit.
// Token HANYA dari environment variable KJT_GITHUB_TOKEN (variabel yang sama dengan server).
// Token tidak pernah dicetak: tidak di keluaran, tidak di pesan galat.
// Identitas: query memuat viewer { login }; bila viewer bukan akun bot, skrip menolak (exit 2),
// karena token fine-grained milik Owner juga berawalan github_pat_ (A4-1, rework ronde 1).
// Kode keluar: 0 = A-4 READABLE (terbukti: ada riwayat edit yang terbaca);
//              1 = A-4 NOT READABLE;
//              2 = argumen/konfigurasi salah, atau token bukan milik akun bot;
//              3 = A-4 BELUM TERBUKTI (field terjawab tetapi totalCount = 0: Issue belum pernah diedit).

const GRAPHQL_URL = 'https://api.github.com/graphql';
const FINE_GRAINED_PREFIX = ['github', 'pat', ''].join('_'); // dirakit agar repo bersih dari pola token (S-01)
const TIMEOUT_MS = 15000;
const DEFAULT_BOT_LOGIN = 'pandarighi-bot';

const QUERY = `query($owner: String!, $repo: String!, $number: Int!) {
  viewer { login }
  repository(owner: $owner, name: $repo) {
    issue(number: $number) {
      number
      userContentEdits(first: 10) {
        totalCount
        nodes { editedAt editor { login } diff }
      }
    }
  }
}`;

function makeRedactor(token) {
  return (s) => {
    let out = String(s == null ? '' : s);
    if (token) out = out.split(token).join('[TOKEN-DISEMBUNYIKAN]');
    return out;
  };
}

function verdictNotReadable(redact, reason) {
  console.log(`A-4 NOT READABLE: ${redact(reason)}`);
  return 1;
}

async function run(argv, env, fetchImpl = globalThis.fetch) {
  const token = env.KJT_GITHUB_TOKEN == null ? '' : String(env.KJT_GITHUB_TOKEN).trim();
  const redact = makeRedactor(token);
  const [owner, repo, numberText, botArg] = argv;
  const botLogin = botArg === undefined ? DEFAULT_BOT_LOGIN : botArg;
  if (!owner || !repo || !numberText || argv.length > 4 || !/^[A-Za-z0-9-]{1,39}$/.test(owner) || !/^[A-Za-z0-9._-]{1,100}$/.test(repo) || !/^\d+$/.test(numberText) || !/^[A-Za-z0-9-]{1,39}$/.test(botLogin)) {
    console.error('Pemakaian: node scripts/check-a4-graphql.js <owner> <repo> <nomor-issue> [bot-login]');
    return 2;
  }
  if (!token) {
    console.error('KJT_GITHUB_TOKEN belum dipasang di environment (dipasang Owner sendiri; jangan ditulis di perintah atau file).');
    return 2;
  }
  if (/\s/.test(token) || !token.startsWith(FINE_GRAINED_PREFIX)) {
    console.error('KJT_GITHUB_TOKEN harus token fine-grained akun bot (D-11). Token lain ditolak.');
    return 2;
  }
  if (typeof fetchImpl !== 'function') {
    console.error('fetch tidak tersedia (butuh Node.js 22+)');
    return 2;
  }

  const number = Number(numberText);
  console.log(`Memeriksa GraphQL userContentEdits untuk ${owner}/${repo} Issue #${number} ...`);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res;
  try {
    res = await fetchImpl(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'kjt-a4-check',
      },
      body: JSON.stringify({ query: QUERY, variables: { owner, repo, number } }),
      signal: ctrl.signal,
      redirect: 'error',
    });
  } catch (e) {
    return verdictNotReadable(redact, `permintaan gagal (${e && e.name === 'AbortError' ? 'timeout' : 'jaringan'})`);
  } finally {
    clearTimeout(timer);
  }

  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  console.log(`HTTP ${res.status}`);
  if (res.status !== 200) {
    const msg = body && typeof body.message === 'string' ? body.message : 'tanpa pesan';
    return verdictNotReadable(redact, `HTTP ${res.status} — ${msg}`);
  }
  if (!body || typeof body !== 'object') return verdictNotReadable(redact, 'respons bukan JSON');
  // Identitas token dulu: viewer harus akun bot (D-10/D-11). Token Owner ditolak sebelum putusan apa pun.
  const viewer = body.data && body.data.viewer && typeof body.data.viewer.login === 'string' ? body.data.viewer.login : null;
  if (!viewer) {
    console.error('Identitas token tidak terverifikasi (viewer { login } tidak terbaca); putusan A-4 tidak diambil.');
    return 2;
  }
  console.log(`viewer: ${redact(viewer)}`);
  if (viewer.toLowerCase() !== botLogin.toLowerCase()) {
    console.error(`token bukan milik akun bot (viewer: ${redact(viewer)}); diharapkan ${botLogin}. Putusan A-4 tidak diambil.`);
    return 2;
  }
  if (Array.isArray(body.errors) && body.errors.length) {
    const msgs = body.errors.map((e) => `${e.type ? e.type + ': ' : ''}${e.message || 'galat GraphQL'}`).join(' | ');
    return verdictNotReadable(redact, `galat GraphQL — ${msgs}`);
  }
  const repoNode = body.data && body.data.repository;
  if (!repoNode) return verdictNotReadable(redact, 'repository tidak terbaca (null)');
  if (!repoNode.issue) return verdictNotReadable(redact, `Issue #${number} tidak terbaca (null) — periksa nomornya, atau ini PR`);
  const edits = repoNode.issue.userContentEdits;
  if (!edits || !Array.isArray(edits.nodes)) return verdictNotReadable(redact, 'field userContentEdits null');

  console.log(`userContentEdits.totalCount = ${edits.totalCount}`);
  console.log(`nodes (maks. 10) = ${edits.nodes.length}`);
  if (!(edits.totalCount > 0) || edits.nodes.length === 0) {
    // totalCount = 0 bukan bukti: GitHub bisa saja menjawab daftar kosong. Ulangi dengan Issue yang pernah diedit.
    console.log('A-4 BELUM TERBUKTI: Issue ini belum pernah diedit (totalCount = 0). Ulangi dengan Issue yang badannya pernah diedit.');
    return 3;
  }
  for (const n of edits.nodes) {
    const who = n.editor && n.editor.login ? n.editor.login : '(editor tidak diketahui)';
    const diffLen = typeof n.diff === 'string' ? n.diff.length : 0;
    console.log(`- ${n.editedAt} oleh ${redact(who)} · diff ${diffLen} karakter`);
  }
  console.log('A-4 READABLE');
  return 0;
}

if (require.main === module) {
  run(process.argv.slice(2), process.env).then(
    (code) => { process.exitCode = code; },
    () => { console.log('A-4 NOT READABLE: galat tak terduga di skrip'); process.exitCode = 1; },
  );
}

module.exports = { run, QUERY, GRAPHQL_URL, DEFAULT_BOT_LOGIN };
