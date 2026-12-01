'use strict';
// Klien GitHub REST baca-saja. Hanya method GET. Request kondisional (If-None-Match/ETag) per URL.
// Token hanya dikirim ke API_BASE; URL lain (mis. Link "next" yang aneh) ditolak.

const API_BASE = 'https://api.github.com';

class GitHubError extends Error {
  constructor(status, apiPath) {
    super(`GitHub ${status} untuk ${apiPath}`); // tanpa header, tanpa token
    this.status = status;
    this.apiPath = apiPath;
  }
}

function parseNextLink(link) {
  if (!link) return null;
  for (const part of link.split(',')) {
    const m = /<([^>]+)>\s*;\s*rel="next"/.exec(part);
    if (m) return m[1];
  }
  return null;
}

function createGitHubClient({ token, fetchImpl = globalThis.fetch, timeoutMs = 15000 }) {
  if (typeof fetchImpl !== 'function') throw new Error('fetch tidak tersedia (butuh Node.js >= 18)');
  const cache = new Map(); // url -> { etag, body, link }
  const stats = { requests: 0, notModified: 0, rateRemaining: null, rateReset: null };

  function toUrl(pathOrUrl) {
    const url = pathOrUrl.startsWith('https://') ? pathOrUrl : API_BASE + pathOrUrl;
    if (!url.startsWith(API_BASE + '/')) throw new Error('URL di luar api.github.com ditolak');
    return url;
  }

  async function get(pathOrUrl, { raw = false } = {}) {
    const url = toUrl(pathOrUrl);
    const key = (raw ? 'raw:' : 'json:') + url;
    const apiPath = url.slice(API_BASE.length).split('?')[0];
    const cached = cache.get(key);
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'kjt-server',
    };
    if (cached && cached.etag) headers['If-None-Match'] = cached.etag;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    let res;
    try {
      res = await fetchImpl(url, { method: 'GET', headers, signal: ctrl.signal, redirect: 'error' });
    } catch (e) {
      throw new GitHubError(e && e.name === 'AbortError' ? 'timeout' : 'network', apiPath);
    } finally {
      clearTimeout(timer);
    }
    stats.requests++;
    const rem = res.headers.get('x-ratelimit-remaining');
    if (rem != null) stats.rateRemaining = Number(rem);
    const reset = res.headers.get('x-ratelimit-reset');
    if (reset != null) stats.rateReset = Number(reset);

    if (res.status === 304 && cached) {
      stats.notModified++;
      return { status: 200, body: cached.body, link: cached.link, fromCache: true };
    }
    if (res.status === 404) return { status: 404, body: null, link: null, fromCache: false };
    if (res.status < 200 || res.status >= 300) throw new GitHubError(res.status, apiPath);

    const body = raw ? await res.text() : await res.json();
    const entry = { etag: res.headers.get('etag'), body, link: res.headers.get('link') };
    cache.set(key, entry);
    return { status: res.status, body, link: entry.link, fromCache: false };
  }

  async function getAll(path, maxPages = 2) {
    const out = [];
    let next = path;
    for (let i = 0; i < maxPages && next; i++) {
      const r = await get(next);
      if (r.status === 404 || !Array.isArray(r.body)) break;
      out.push(...r.body);
      next = parseNextLink(r.link);
    }
    return out;
  }

  return { get, getAll, stats };
}

module.exports = { createGitHubClient, GitHubError, parseNextLink, API_BASE };
