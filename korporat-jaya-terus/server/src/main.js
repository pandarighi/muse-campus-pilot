'use strict';
// Titik masuk server KJT (Tahap 1, baca-saja).

const http = require('node:http');
const { loadConfig, describeConfig, ConfigError } = require('./config');
const { createGitHubClient } = require('./github');
const { createPoller } = require('./fetcher');
const { createHandler } = require('./http');

function log(msg) {
  process.stdout.write(`${new Date().toISOString()} ${msg}\n`);
}

// S-03 / D-10: token harus milik akun bot, bukan akun Owner.
async function checkTokenIdentity(gh, config) {
  const r = await gh.get('/user');
  const who = r.body && r.body.login;
  if (!who) throw new Error('Tidak bisa membaca identitas token');
  if (who.toLowerCase() === config.ownerLogin.toLowerCase()) throw new Error('Token milik akun Owner. Ditolak (D-10): pakai token akun bot.');
  if (who.toLowerCase() !== config.botLogin.toLowerCase()) throw new Error('Token bukan milik KJT_BOT_LOGIN. Ditolak.');
  return who;
}

async function main() {
  let loaded;
  try {
    loaded = loadConfig(process.env);
  } catch (e) {
    if (e instanceof ConfigError) { log(`konfigurasi: ${e.message}`); process.exit(2); }
    throw e;
  }
  // Dihapus dari process.env agar tidak diwariskan ke proses anak. Catatan (N-a): ini TIDAK menghapusnya dari
  // lingkungan awal proses; proses lain dengan akun OS yang sama tetap bisa membacanya (mis. /proc/<pid>/environ di Linux).
  // Batas kepercayaan tetap laptop server dan akun OS penjalan server (S-17).
  delete process.env.KJT_GITHUB_TOKEN;
  const { config, token } = loaded;
  const gh = createGitHubClient({ token });

  try {
    await checkTokenIdentity(gh, config);
    log('token terverifikasi milik akun bot');
  } catch (e) {
    log(`cek token gagal: ${e.message}`);
    process.exit(3);
  }

  const poller = createPoller({ gh, cfg: config, log });
  const server = http.createServer({ requestTimeout: 15000, headersTimeout: 10000 }, createHandler({ config, poller, log }));
  server.on('clientError', (err, socket) => { socket.destroy(); });
  server.listen({ host: config.bindHost, port: config.port, exclusive: true }, () => {
    log(`KJT server baca-saja aktif: ${describeConfig(config)}`);
    poller.start();
  });

  const shutdown = () => { poller.stop(); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (require.main === module) {
  main().catch((e) => { log(`galat: ${e && e.message ? e.message : 'galat'}`); process.exit(1); });
}

module.exports = { checkTokenIdentity };
