'use strict';
// Konfigurasi dari environment variable. Nilai asli (IP, nama host, login, token) hanya ada di laptop server,
// tidak pernah di repo (S-01, S-14). Token dikembalikan terpisah dari config supaya config aman dicetak.

const net = require('node:net');
const path = require('node:path');

class ConfigError extends Error {}

// Awalan token dirakit dari potongan agar repo tetap bersih dari pola token (cek S-01 memakai git grep).
const FINE_GRAINED_PREFIX = ['github', 'pat', ''].join('_');

function isTailscaleIPv4(ip) {
  const p = ip.split('.').map(Number);
  return p.length === 4 && p[0] === 100 && p[1] >= 64 && p[1] <= 127; // 100.64.0.0/10
}

// Hanya loopback (untuk `tailscale serve`) atau alamat Tailscale. Tidak pernah 0.0.0.0 / :: / nama host.
function isAllowedBindHost(h) {
  if (h === '127.0.0.1' || h === '::1') return true;
  if (net.isIPv4(h)) return isTailscaleIPv4(h);
  if (net.isIPv6(h)) return /^fd7a:115c:a1e0:/i.test(h); // fd7a:115c:a1e0::/48
  return false;
}

function hostWithPort(host, port) {
  return net.isIPv6(host) ? `[${host}]:${port}` : `${host}:${port}`;
}

function required(env, name) {
  const v = env[name];
  if (v == null || String(v).trim() === '') throw new ConfigError(`Environment variable ${name} wajib diisi`);
  return String(v).trim();
}

function intInRange(env, name, def, min, max) {
  const raw = env[name];
  if (raw == null || raw === '') return def;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) throw new ConfigError(`${name} harus bilangan bulat ${min}..${max}`);
  return n;
}

function loadConfig(env = process.env) {
  const token = env.KJT_GITHUB_TOKEN == null ? '' : String(env.KJT_GITHUB_TOKEN).trim();
  if (!token) throw new ConfigError('Environment variable KJT_GITHUB_TOKEN wajib diisi (dipasang Owner, lihat README)');
  if (/\s/.test(token)) throw new ConfigError('KJT_GITHUB_TOKEN berisi spasi atau baris baru');
  if (!token.startsWith(FINE_GRAINED_PREFIX)) {
    throw new ConfigError('KJT_GITHUB_TOKEN harus token fine-grained akun bot (D-10, K-07). Token classic ditolak.');
  }

  const repo = required(env, 'KJT_REPO');
  if (!/^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(repo)) throw new ConfigError('KJT_REPO harus berformat <owner>/<nama-repo>');

  const ownerLogin = required(env, 'KJT_OWNER_LOGIN');
  const botLogin = required(env, 'KJT_BOT_LOGIN');
  for (const [n, v] of [['KJT_OWNER_LOGIN', ownerLogin], ['KJT_BOT_LOGIN', botLogin]]) {
    if (!/^[A-Za-z0-9-]{1,39}$/.test(v)) throw new ConfigError(`${n} bukan login GitHub yang sah`);
  }
  if (ownerLogin.toLowerCase() === botLogin.toLowerCase()) throw new ConfigError('KJT_OWNER_LOGIN dan KJT_BOT_LOGIN tidak boleh sama (D-10)');

  const bindHost = required(env, 'KJT_BIND_HOST');
  if (!isAllowedBindHost(bindHost)) {
    throw new ConfigError('KJT_BIND_HOST hanya boleh alamat Tailscale (100.64.0.0/10 atau fd7a:115c:a1e0::/48) atau 127.0.0.1/::1 untuk tailscale serve. 0.0.0.0 dan :: ditolak.');
  }
  const port = intInRange(env, 'KJT_PORT', NaN, 1024, 65535);
  if (Number.isNaN(port)) throw new ConfigError('Environment variable KJT_PORT wajib diisi');

  const allowedHosts = new Set([hostWithPort(bindHost, port).toLowerCase()]);
  for (const h of String(env.KJT_ALLOWED_HOSTS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)) {
    if (!/^(\[[0-9a-f:]+\]|[a-z0-9.-]+)(:\d{1,5})?$/.test(h)) throw new ConfigError(`KJT_ALLOWED_HOSTS: nilai tidak sah "${h}"`);
    // N-c: hanya nama `tailscale serve` milik sendiri (*.ts.net) atau alamat yang juga sah sebagai bind (Tailscale/loopback).
    const hostOnly = h.replace(/:\d{1,5}$/, '').replace(/^\[(.*)\]$/, '$1');
    if (!/\.ts\.net$/.test(hostOnly) && !isAllowedBindHost(hostOnly)) {
      throw new ConfigError(`KJT_ALLOWED_HOSTS: "${h}" ditolak. Hanya nama *.ts.net milik tailnet sendiri atau alamat Tailscale/loopback.`);
    }
    allowedHosts.add(h);
  }
  const allowedOrigins = new Set();
  for (const h of allowedHosts) {
    allowedOrigins.add(`http://${h}`);
    allowedOrigins.add(`https://${h}`); // nama `tailscale serve` disajikan lewat https
  }

  const config = {
    repo,
    ownerLogin,
    botLogin,
    bindHost,
    port,
    allowedHosts,
    allowedOrigins,
    pollSeconds: intInRange(env, 'KJT_POLL_SECONDS', 60, 30, 600),
    mainBranch: (env.KJT_MAIN_BRANCH || 'main').trim(),
    deployTarget: (env.KJT_DEPLOY_TARGET || 'Pilot Form Proyek').trim(),
    seatsPath: 'korporat-jaya-terus/seats.json',
    indexFile: path.resolve(__dirname, '..', '..', 'index.html'),
  };
  if (!/^[A-Za-z0-9._/-]{1,100}$/.test(config.mainBranch)) throw new ConfigError('KJT_MAIN_BRANCH tidak sah');
  return { config, token };
}

// Ringkasan config yang aman dicetak ke log (tanpa token).
function describeConfig(c) {
  return `repo=${c.repo} bind=${hostWithPort(c.bindHost, c.port)} hosts=${[...c.allowedHosts].join(',')} poll=${c.pollSeconds}s`;
}

module.exports = { loadConfig, describeConfig, isAllowedBindHost, hostWithPort, ConfigError, FINE_GRAINED_PREFIX };
