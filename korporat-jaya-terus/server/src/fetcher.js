'use strict';
// Satu siklus polling: ambil data mentah dari GitHub (hanya GET, dengan ETag), lalu bangun snapshot.

const { buildSnapshot } = require('./model');

const DAY = 24 * 3600 * 1000;

async function pool(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  });
  await Promise.all(workers);
  return out;
}

const labelSet = (x) => new Set((x.labels || []).map((l) => String(typeof l === 'string' ? l : l.name).toLowerCase()));

async function fetchRaw(gh, cfg, nowMs) {
  const R = `/repos/${cfg.repo}`;
  const warnings = [];
  const content = async (p) => {
    const r = await gh.get(`${R}/contents/${p.split('/').map(encodeURIComponent).join('/')}`, { raw: true });
    if (r.status === 404) { warnings.push(`File ${p} tidak ditemukan di repo`); return ''; }
    return typeof r.body === 'string' ? r.body : '';
  };
  // Inti: bila gagal, siklus gagal dan snapshot lama dipertahankan.
  const [agentsText, decisionsText, statusText, seatsText] = await Promise.all([
    content('AGENTS.md'), content('project/DECISIONS.md'), content('project/STATUS.md'), content(cfg.seatsPath),
  ]);
  const issuesAll = await gh.getAll(`${R}/issues?state=all&sort=updated&direction=desc&per_page=100`, 3);
  const pulls = await gh.getAll(`${R}/pulls?state=all&sort=updated&direction=desc&per_page=100`, 2);
  const repoComments = await gh.getAll(`${R}/issues/comments?sort=created&direction=desc&per_page=100`, 2);
  const repoEvents = await gh.getAll(`${R}/issues/events?per_page=100`, 2);

  const issues = issuesAll.filter((i) => !i.pull_request);
  const windowStart = nowMs - 30 * DAY;
  const recent = (x) => x.state === 'open' || Date.parse(x.closed_at || x.updated_at) >= windowStart;

  // Tambahan per item: kegagalan dicatat sebagai peringatan, tidak menggagalkan siklus.
  const soft = async (label, f) => { try { return await f(); } catch (e) { warnings.push(`${label}: ${e.message}`); return null; } };

  // Cakupan event per item (audit §6.1 + A-5..A-7, Issue #30):
  // - Issue: terbuka; jendela 30 hari dengan sumber:kjt/status:done/mulai (seperti Tahap 1);
  //   ditambah semua umur bila berlabel mulai, sumber:kjt, gate atau gate:* (penanda Owner, A-1, A-3, A-5).
  // - PR: terbuka, jendela 30 hari, atau berlabel gate/gate:* (A-6 unlabeled, A-7).
  // Di luar itu, event hanya terbaca lewat /issues/events (200 event terbaru); batas ini dicatat di laporan audit.
  const hasGate = (x) => [...labelSet(x)].some((l) => /^gate(?::.*)?$/.test(l));
  const eventTargets = [
    ...issues.filter((i) => {
      const ls = labelSet(i);
      return i.state === 'open' || (recent(i) && (ls.has('sumber:kjt') || ls.has('status:done') || ls.has('mulai'))) || ls.has('mulai') || ls.has('sumber:kjt') || hasGate(i);
    }),
    ...pulls.filter((p) => p.state === 'open' || recent(p) || hasGate(p)),
  ];
  const issueEvents = {};
  await pool(eventTargets, 4, async (i) => {
    const r = await soft(`events #${i.number}`, () => gh.getAll(`${R}/issues/${i.number}/events?per_page=100`, 3));
    if (r) issueEvents[i.number] = r;
  });

  const issueComments = {};
  const openPrs = pulls.filter((p) => p.state === 'open');
  await pool([...issues.filter((i) => i.state === 'open'), ...openPrs], 4, async (x) => {
    const r = await soft(`comments #${x.number}`, () => gh.getAll(`${R}/issues/${x.number}/comments?per_page=100`, 3));
    if (r) issueComments[x.number] = r;
  });

  const pullDetails = {};
  await pool(pulls.filter(recent), 4, async (p) => {
    const r = await soft(`pull #${p.number}`, () => gh.get(`${R}/pulls/${p.number}`));
    if (r && r.body) pullDetails[p.number] = r.body;
  });

  const prTimelines = {};
  const prReviews = {};
  await pool(openPrs, 4, async (p) => {
    const t = await soft(`timeline #${p.number}`, () => gh.getAll(`${R}/issues/${p.number}/timeline?per_page=100`, 3));
    if (t) prTimelines[p.number] = t;
    const rv = await soft(`reviews #${p.number}`, () => gh.getAll(`${R}/pulls/${p.number}/reviews?per_page=100`, 2));
    if (rv) prReviews[p.number] = rv;
  });

  const gateCheckRuns = await soft('gate-check', async () => {
    const r = await gh.get(`${R}/commits/${encodeURIComponent(cfg.mainBranch)}/check-runs?check_name=gate-check&per_page=5`);
    return r.body && Array.isArray(r.body.check_runs) ? r.body.check_runs : [];
  }) || [];

  const deployments = (await soft('deployments', async () => {
    const r = await gh.get(`${R}/deployments?per_page=5`);
    return Array.isArray(r.body) ? r.body : [];
  })) || [];
  await pool(deployments, 3, async (d) => {
    const s = await soft(`deployment ${d.id}`, () => gh.get(`${R}/deployments/${d.id}/statuses?per_page=1`));
    d.statuses = s && Array.isArray(s.body) ? s.body : [];
  });

  return {
    agentsText, decisionsText, statusText, seatsText,
    issues: issuesAll, pulls, repoComments, repoEvents,
    issueEvents, issueComments, pullDetails, prTimelines, prReviews,
    gateCheckRuns, deployments, warnings,
  };
}

function createPoller({ gh, cfg, log, now = () => Date.now() }) {
  const state = { snapshot: null, lastSuccessAt: null, githubOk: false, lastError: null, running: false };
  let timer = null;

  async function cycle() {
    if (state.running) return;
    state.running = true;
    const t0 = now();
    try {
      const raw = await fetchRaw(gh, cfg, t0);
      state.snapshot = buildSnapshot(raw, cfg, now());
      state.lastSuccessAt = now();
      state.githubOk = true;
      state.lastError = null;
      log(`poll ok ${now() - t0}ms requests=${gh.stats.requests} notModified=${gh.stats.notModified} rateRemaining=${gh.stats.rateRemaining}`);
    } catch (e) {
      state.githubOk = false;
      state.lastError = e && e.status ? `GitHub ${e.status}` : 'galat polling';
      log(`poll gagal: ${e && e.message ? e.message : 'galat'}`); // pesan GitHubError tidak memuat token atau header
    } finally {
      state.running = false;
    }
  }

  function start() {
    cycle();
    timer = setInterval(cycle, cfg.pollSeconds * 1000);
    if (timer.unref) timer.unref();
  }
  function stop() { if (timer) clearInterval(timer); timer = null; }

  return { state, cycle, start, stop };
}

module.exports = { fetchRaw, createPoller };
