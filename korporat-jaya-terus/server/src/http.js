'use strict';
// Server HTTP baca-saja (KJT-LIVE-DESIGN §3.1–§3.3, S-02, S-05, S-06, S-12, S-17).
// - Hanya GET/HEAD. Tidak ada endpoint tulis di Tahap 1.
// - Allowlist Host untuk SEMUA request (lawan DNS rebinding) dan allowlist Origin bila header Origin ada.
// - /api/* menolak Sec-Fetch-Site lintas situs.
// - Tidak pernah mengirim header CORS.

const fs = require('node:fs');
const crypto = require('node:crypto');
const { publicSnapshot, taskDetail } = require('./model');

const API_ROUTES = new Set(['/api/health', '/api/snapshot', '/api/seats', '/api/tasks', '/api/timeline', '/api/approvals', '/api/rules', '/api/status', '/api/deploy']);

function baseHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Cache-Control', 'no-store');
}

function sendJson(req, res, status, obj) {
  const body = Buffer.from(JSON.stringify(obj));
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', body.length);
  res.end(req.method === 'HEAD' ? undefined : body);
}

function sendText(req, res, status, text) {
  const body = Buffer.from(text);
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Length', body.length);
  res.end(req.method === 'HEAD' ? undefined : body);
}

// Browser menormalisasi akhir baris (CRLF dan CR tunggal → LF) saat memproses HTML, sebelum meng-hash isi skrip inline
// (HTML Living Standard, "preprocessing the input stream"). Server harus meng-hash isi yang sama, supaya file CRLF
// (checkout Windows) tetap menghasilkan hash yang cocok (Task #33). Hanya akhir baris; isi lain tidak disentuh.
function normalizeNewlines(s) {
  return s.replace(/\r\n?/g, '\n');
}

// CSP untuk index.html: skrip inline diizinkan lewat hash SHA-256 yang dihitung dari file itu sendiri.
// Byte yang disajikan (html) tidak diubah; normalisasi hanya dipakai untuk menghitung hash.
function buildIndex(file) {
  const html = fs.readFileSync(file);
  const text = html.toString('utf8');
  const hashes = [];
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(text))) hashes.push(`'sha256-${crypto.createHash('sha256').update(normalizeNewlines(m[1]), 'utf8').digest('base64')}'`);
  const csp = [
    "default-src 'none'",
    `script-src ${hashes.length ? hashes.join(' ') : "'none'"}`,
    "style-src 'unsafe-inline'", // blok <style> dan atribut style di halaman; tidak ada sumber gaya eksternal
    "img-src data:",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
  return { html, csp, mtimeMs: fs.statSync(file).mtimeMs };
}

function createHandler({ config, poller, log = () => {}, now = () => Date.now() }) {
  let index = null;
  function getIndex() {
    const st = fs.statSync(config.indexFile);
    if (!index || index.mtimeMs !== st.mtimeMs) index = buildIndex(config.indexFile);
    return index;
  }

  function snapshotOr503(req, res) {
    const s = poller.state.snapshot;
    if (!s) { sendJson(req, res, 503, { error: 'snapshot belum siap', githubOk: poller.state.githubOk }); return null; }
    return s;
  }

  return function handler(req, res) {
    const t0 = now();
    let pathname = '?';
    res.on('finish', () => log(`${req.method} ${pathname} ${res.statusCode} ${now() - t0}ms`)); // tanpa header, tanpa query
    baseHeaders(res);
    try {
      const host = String(req.headers.host || '').toLowerCase();
      if (!config.allowedHosts.has(host)) return sendText(req, res, 403, 'Host tidak diizinkan');
      const origin = req.headers.origin;
      if (origin !== undefined && !config.allowedOrigins.has(String(origin).toLowerCase())) return sendText(req, res, 403, 'Origin tidak diizinkan');
      if (!req.url || req.url.length > 2048 || !req.url.startsWith('/')) return sendText(req, res, 400, 'URL tidak sah');

      const url = new URL(req.url, 'http://kjt.invalid');
      pathname = url.pathname;

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.setHeader('Allow', 'GET, HEAD');
        return sendJson(req, res, 405, { error: 'Hanya baca. Tidak ada endpoint tulis di Tahap 1.' });
      }

      if (pathname === '/' || pathname === '/index.html') {
        const idx = getIndex();
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Content-Security-Policy', idx.csp);
        res.setHeader('Content-Length', idx.html.length);
        return res.end(req.method === 'HEAD' ? undefined : idx.html);
      }

      if (!pathname.startsWith('/api/')) return sendText(req, res, 404, 'Tidak ditemukan');

      const sfs = req.headers['sec-fetch-site'];
      if (sfs !== undefined && sfs !== 'same-origin' && sfs !== 'none') return sendJson(req, res, 403, { error: 'Request lintas situs ditolak' });

      const taskMatch = /^\/api\/tasks\/(\d{1,7})$/.exec(pathname);
      if (!API_ROUTES.has(pathname) && !taskMatch) return sendJson(req, res, 404, { error: 'Tidak ditemukan' });

      if (pathname === '/api/health') {
        const st = poller.state;
        return sendJson(req, res, 200, {
          ok: true,
          mode: 'live',
          ready: !!st.snapshot,
          dataAge: st.lastSuccessAt ? Math.round((now() - st.lastSuccessAt) / 1000) : null,
          githubOk: st.githubOk,
        });
      }

      const s = snapshotOr503(req, res);
      if (!s) return undefined;
      const meta = { generatedAt: s.generatedAt, githubOk: poller.state.githubOk };

      if (taskMatch) {
        const d = taskDetail(s, Number(taskMatch[1]));
        return d ? sendJson(req, res, 200, d) : sendJson(req, res, 404, { error: 'Issue Task tidak ada di snapshot' });
      }
      switch (pathname) {
        case '/api/snapshot':
          return sendJson(req, res, 200, { ...publicSnapshot(s), githubOk: poller.state.githubOk, dataAge: poller.state.lastSuccessAt ? Math.round((now() - poller.state.lastSuccessAt) / 1000) : null });
        case '/api/seats':
          return sendJson(req, res, 200, s.seats);
        case '/api/tasks': {
          const state = url.searchParams.get('state') || 'open';
          if (state !== 'open' && state !== 'closed') return sendJson(req, res, 400, { error: 'state harus open atau closed' });
          return sendJson(req, res, 200, s.tasks.filter((t) => t.state === state));
        }
        case '/api/timeline': {
          const since = url.searchParams.get('since');
          let items = s.timeline;
          if (since != null) {
            const t = Date.parse(since);
            if (Number.isNaN(t)) return sendJson(req, res, 400, { error: 'since harus waktu ISO 8601' });
            items = items.filter((x) => Date.parse(x.at) > t);
          }
          return sendJson(req, res, 200, items);
        }
        case '/api/approvals':
          return sendJson(req, res, 200, s.approvals);
        case '/api/rules':
          return sendJson(req, res, 200, { ...s.rules, decisions: s.decisions, ...meta });
        case '/api/status':
          return sendJson(req, res, 200, s.status);
        case '/api/deploy':
          return sendJson(req, res, 200, s.gate);
        default:
          return sendJson(req, res, 404, { error: 'Tidak ditemukan' });
      }
    } catch (e) {
      log(`galat handler: ${e && e.message ? e.message : 'galat'}`);
      if (!res.headersSent) return sendJson(req, res, 500, { error: 'galat server' });
      return res.end();
    }
  };
}

module.exports = { createHandler, buildIndex, API_ROUTES };
