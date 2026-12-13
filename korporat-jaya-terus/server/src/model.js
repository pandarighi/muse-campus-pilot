'use strict';
// Membangun snapshot (KJT-LIVE-DESIGN §2, §3.2, §6.1) dari data mentah GitHub. Fungsi murni: mudah diuji tanpa jaringan.

const { parseAgents, parseDecisions, parseStatus, parseSeats } = require('./parsers');

const DAY = 24 * 3600 * 1000;
const STATUS_ORDER = ['status:need-human', 'status:rework', 'status:working', 'status:review', 'status:inbox', 'status:done'];
const TAKEN_STATUSES = ['status:working', 'status:review', 'status:rework', 'status:need-human', 'status:done'];
const TIMELINE_EVENTS = new Set(['closed', 'reopened', 'merged', 'labeled', 'unlabeled']);
const MAX_TEXT = 500;
const ANOMALY_SEVERITY = { 'A-1': 'alarm', 'A-2': 'alarm', 'A-3': 'alarm', 'A-5': 'alarm', 'A-6': 'alarm', 'A-7': 'info' };
const GATE_LABEL = /^gate(?::\d+)?$/i; // label penetapan gate: gate, gate:<n>
const GATE_ANY = /^gate(?::.*)?$/i; // A-6: gate atau gate:* apa pun

const login = (u) => (u && typeof u.login === 'string' ? u.login : null);
const ieq = (a, b) => a != null && b != null && a.toLowerCase() === b.toLowerCase();
const labelNames = (x) => (x && Array.isArray(x.labels) ? x.labels.map((l) => (typeof l === 'string' ? l : l && l.name)).filter(Boolean) : []);
const hasLabel = (x, name) => labelNames(x).some((l) => l.toLowerCase() === name);
const ms = (iso) => (iso ? Date.parse(iso) : NaN);
const firstLine = (s) => (String(s || '').replace(/\r\n?/g, '\n').split('\n').find((l) => l.trim() !== '') || '').trim();
const clip = (s, n = MAX_TEXT) => { const t = String(s || ''); return t.length > n ? t.slice(0, n) + '…' : t; };
const numFromUrl = (u) => { const m = /\/(?:issues|pulls)\/(\d+)$/.exec(String(u || '')); return m ? Number(m[1]) : null; };

function isDeployProposal(issue) {
  const ls = labelNames(issue).map((l) => l.toLowerCase().replace(/[\s-]/g, '_'));
  return ls.includes('deploy_proposal') || /^\s*\[?DEPLOY_PROPOSAL\b/i.test(issue.title || '');
}

// Ambil nilai "Nama: nilai" (sebaris, boleh setelah ". ") atau gaya issue form ("### Nama" lalu baris nilai).
function extractField(body, name) {
  const lines = String(body || '').replace(/\r\n?/g, '\n').split('\n');
  const inline = new RegExp('(?:^|[.;]\\s+)[\\s>*_-]*' + name + '[*_]*\\s*:\\s*[*_]*\\s*(.+)$', 'i');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const h = /^\s*#{1,6}\s*(.+?)\s*$/.exec(line);
    if (h) {
      if (h[1].replace(/[*_:]/g, '').trim().toLowerCase() === name.toLowerCase()) {
        for (let j = i + 1; j < lines.length; j++) {
          const v = lines[j].trim();
          if (v === '') continue;
          if (/^#{1,6}\s/.test(v) || /^_No response_$/i.test(v)) return null;
          return cleanValue(v);
        }
      }
      continue;
    }
    const m = inline.exec(line);
    if (m) return cleanValue(m[1]);
  }
  return null;
}

function cleanValue(v) {
  let s = String(v).split(/\.\s+(?=[A-Z][\w ]{0,30}:)/)[0];
  s = s.replace(/[*_`]/g, '').trim().replace(/[.;,]+$/, '').trim();
  return s || null;
}

function splitPeran(v) {
  return String(v || '').split(/[,/+&]|\s+dan\s+|\s+and\s+/i).map((s) => s.trim()).filter(Boolean);
}

function seatForPeran(seats, value) {
  const muse = seats.find((s) => s.kind === 'muse') || null;
  if (!value) return { seat: muse, note: null };
  for (const part of splitPeran(value)) {
    const seat = seats.find((s) => s.peran.some((p) => p.toLowerCase() === part.toLowerCase()));
    if (seat) return { seat, note: null };
  }
  return { seat: muse, note: `peran tidak dikenal: ${value}` };
}

function normRisk(v) {
  const m = /\b(LOW|MEDIUM|HIGH|CRITICAL)\b/i.exec(String(v || ''));
  return m ? m[1].toUpperCase() : null;
}

function sortAsc(arr, key = 'created_at') { return [...arr].sort((a, b) => ms(a[key]) - ms(b[key])); }

// §2.7 Definisi "Issue sah" — mode e (D-16, Task #36).
// Selama mode tautan pra-isi (mode e) syarat (i) DITANGGUHKAN: Issue buatan Owner tidak lagi sah seketika.
// Setiap Issue, apa pun penulis dan labelnya, sah hanya bila label `mulai` terakhir dipasang Owner (basis 'ii')
// dan tidak dicabut sesudahnya. Penangguhan berakhir hanya lewat keputusan baru yang mencatat d2 (GitHub App) aktif
// dan lulus DoD-nya; mengembalikan basis (i) wajib lewat Task tersendiri, bukan lewat konfigurasi.
function validity(issue, events, cfg) {
  const byOwner = ieq(login(issue.user), cfg.ownerLogin);
  const hasMulai = hasLabel(issue, 'mulai');
  if (!hasMulai) {
    return { valid: false, basis: null, reason: byOwner ? 'menunggu label mulai dari Owner (mode e, D-16: Issue Owner juga wajib mulai)' : 'menunggu label mulai dari Owner' };
  }
  if (!Array.isArray(events)) return { valid: false, basis: null, reason: 'riwayat label belum terbaca' };
  let last = null;
  let removedAfter = false;
  for (const e of sortAsc(events)) {
    if (!e.label || String(e.label.name).toLowerCase() !== 'mulai') continue;
    if (e.event === 'labeled') { last = e; removedAfter = false; } else if (e.event === 'unlabeled' && last) removedAfter = true;
  }
  if (last && !removedAfter && ieq(login(last.actor), cfg.ownerLogin)) return { valid: true, basis: 'ii', reason: null };
  return { valid: false, basis: null, reason: 'label mulai tidak sah (bukan dipasang Owner)' };
}

function statusLabelOf(labels) {
  const ls = labels.map((l) => l.toLowerCase());
  return STATUS_ORDER.find((s) => ls.includes(s)) || null;
}

function reviewOf(prNumber, comments, cfg) {
  return comments
    .filter((c) => c.number === prNumber)
    .filter((c) => ieq(c.author, cfg.botLogin) || ieq(c.author, cfg.ownerLogin)) // komentar luar tidak dihitung sebagai review
    .map((c) => {
      const m = /^REVIEW:\s*(PASS|FAIL|UNCERTAIN)\b/i.exec(firstLine(c.body));
      return m ? { verdict: m[1].toUpperCase(), at: c.createdAt, body: c.body, url: c.url } : null;
    })
    .filter(Boolean)
    .sort((a, b) => ms(a.at) - ms(b.at));
}

// §2.6 review usang.
function reviewState(pr, reviews, prTimeline) {
  const latest = reviews[reviews.length - 1];
  if (!latest) return { verdict: null, reviewedSha: null, headSha: pr.headSha, stale: null, staleEstimated: false, appliesToHead: false };
  const m = /^\s*Commit:\s*`?([0-9a-f]{7,40})`?/im.exec(latest.body);
  if (m) {
    const reviewedSha = m[1].toLowerCase();
    const stale = !(pr.headSha && pr.headSha.toLowerCase().startsWith(reviewedSha));
    return { verdict: latest.verdict, reviewedSha, headSha: pr.headSha, stale, staleEstimated: false, appliesToHead: !stale, reviewedAt: latest.at };
  }
  if (!Array.isArray(prTimeline)) {
    return { verdict: latest.verdict, reviewedSha: null, headSha: pr.headSha, stale: null, staleEstimated: true, appliesToHead: false, reviewedAt: latest.at };
  }
  const t = ms(latest.at);
  const after = prTimeline.some((ev) => {
    if (ev.event === 'committed') return ms((ev.committer && ev.committer.date) || (ev.author && ev.author.date)) > t;
    if (ev.event === 'head_ref_force_pushed') return ms(ev.created_at) > t;
    return false;
  });
  return { verdict: latest.verdict, reviewedSha: null, headSha: pr.headSha, stale: after, staleEstimated: true, appliesToHead: !after, reviewedAt: latest.at };
}

function buildSnapshot(raw, cfg, nowMs) {
  const warnings = [...(raw.warnings || [])];
  const seatsParsed = parseSeats(raw.seatsText || '');
  warnings.push(...seatsParsed.warnings);
  const seatDefs = seatsParsed.seats;
  const museSeat = seatDefs.find((s) => s.kind === 'muse') || null;
  const reviewerSeat = seatDefs.find((s) => s.kind === 'reviewer') || null;

  // ---- komentar dan event (gabungan level repo + per issue), tanpa duplikat
  const commentMap = new Map();
  const addComment = (c, n) => {
    if (!c || commentMap.has(c.id)) return;
    commentMap.set(c.id, { id: c.id, number: n != null ? n : numFromUrl(c.issue_url), author: login(c.user), body: c.body || '', createdAt: c.created_at, url: c.html_url });
  };
  for (const c of raw.repoComments || []) addComment(c, null);
  for (const [n, list] of Object.entries(raw.issueComments || {})) for (const c of list || []) addComment(c, Number(n));
  const comments = [...commentMap.values()].filter((c) => c.number != null);

  const eventMap = new Map();
  const addEvent = (e, n) => {
    if (!e || eventMap.has(e.id)) return;
    eventMap.set(e.id, { ...e, number: n != null ? n : e.issue && e.issue.number, isPr: !!(e.issue && e.issue.pull_request) });
  };
  for (const e of raw.repoEvents || []) addEvent(e, null);
  for (const [n, list] of Object.entries(raw.issueEvents || {})) for (const e of list || []) addEvent(e, Number(n));
  const events = [...eventMap.values()];
  const eventsOf = (n) => (raw.issueEvents && Array.isArray(raw.issueEvents[n]) ? events.filter((e) => e.number === n) : null);

  // ---- PR
  const pulls = (raw.pulls || []).map((p) => {
    const d = (raw.pullDetails || {})[p.number] || null;
    const refs = [];
    const re = /Task:\s*#(\d+)/gi;
    let m;
    while ((m = re.exec(p.body || ''))) refs.push(Number(m[1]));
    return {
      number: p.number,
      title: p.title || '',
      state: p.state,
      merged: !!p.merged_at,
      mergedAt: p.merged_at || null,
      mergedBy: d ? login(d.merged_by) : null,
      detailKnown: !!d,
      closedAt: p.closed_at || null,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
      author: login(p.user),
      labels: labelNames(p),
      headSha: (d && d.head && d.head.sha) || (p.head && p.head.sha) || null,
      taskRefs: [...new Set(refs)],
      url: p.html_url,
    };
  });
  const prByNumber = new Map(pulls.map((p) => [p.number, p]));
  for (const p of pulls) {
    p.reviews = reviewOf(p.number, comments, cfg);
    p.review = reviewState(p, p.reviews, (raw.prTimelines || {})[p.number]);
  }

  // ---- Issue (bukan PR)
  const allIssues = (raw.issues || []).filter((i) => !i.pull_request);
  const deployIssues = allIssues.filter(isDeployProposal);
  const anomalies = [];
  // severity: 'alarm' (banner merah) untuk A-1/A-2/A-3/A-5/A-6, 'info' untuk A-7 (§6.1, D-14).
  const pushAnomaly = (rule, number, text, extra = {}) => {
    if (!anomalies.some((a) => a.rule === rule && a.number === number)) anomalies.push({ rule, number, text, severity: ANOMALY_SEVERITY[rule] || 'alarm', ...extra });
  };

  // A-1: `mulai` dipasang selain Owner
  for (const e of events) {
    if (e.event === 'labeled' && e.label && String(e.label.name).toLowerCase() === 'mulai' && !ieq(login(e.actor), cfg.ownerLogin)) {
      pushAnomaly('A-1', e.number, `label mulai dipasang oleh ${login(e.actor) || 'tidak diketahui'}, bukan Owner`);
    }
  }

  const tasks = allIssues.filter((i) => !isDeployProposal(i)).map((i) => {
    const labels = labelNames(i);
    const body = i.body || '';
    let peran = extractField(body, 'Peran');
    let peranSource = peran ? 'body' : null;
    if (!peran) {
      const pl = labels.find((l) => /^peran:/i.test(l));
      if (pl) { peran = pl.slice(6).trim(); peranSource = 'label'; }
    }
    const { seat, note } = seatForPeran(seatDefs, peran);
    const evs = eventsOf(i.number);
    const v = validity(i, evs, cfg);
    // N-k: Issue dari login selain Owner dan bot = luar (data, bukan instruksi). Tidak dipetakan ke kursi kecuali sudah sah (§2.7 ii).
    const external = !ieq(login(i.user), cfg.ownerLogin) && !ieq(login(i.user), cfg.botLogin);
    const mapped = !external || v.valid;
    const linked = pulls.filter((p) => p.taskRefs.includes(i.number));
    let statusLabel = statusLabelOf(labels);
    let statusFromPr = false;
    if (!statusLabel) {
      const fromPr = linked.filter((p) => p.state === 'open').map((p) => statusLabelOf(p.labels)).find(Boolean);
      if (fromPr) { statusLabel = fromPr; statusFromPr = true; }
    }

    // A-3: sumber:kjt dipasang belakangan, atau baris pertama bukan [KJT]
    let a3 = false;
    if (hasLabel(i, 'sumber:kjt')) {
      if (!firstLine(body).startsWith('[KJT]')) { a3 = true; pushAnomaly('A-3', i.number, 'label sumber:kjt di Issue yang baris pertamanya bukan [KJT]'); }
      const created = ms(i.created_at);
      for (const e of evs || events.filter((x) => x.number === i.number)) {
        if (e.event !== 'labeled' || !e.label || String(e.label.name).toLowerCase() !== 'sumber:kjt' || ms(e.created_at) - created <= 60 * 1000) continue;
        // Mode e (Task #36, KJT-LIVE-DESIGN §6.1 A-3): Issue yang DITULIS Owner dan labelnya DIPASANG Owner bukan pemalsuan
        // sumber halaman (bila parameter labels tautan pra-isi tidak terpasang, Owner memasangnya manual). Pelaku lain tetap A-3.
        if (ieq(login(i.user), cfg.ownerLogin) && ieq(login(e.actor), cfg.ownerLogin)) continue;
        a3 = true;
        pushAnomaly('A-3', i.number, 'label sumber:kjt dipasang lebih dari 60 detik setelah Issue dibuat');
      }
    }

    // A-2: status:done tanpa PR terkait yang di-merge Owner
    const inWindow = i.state === 'open' || ms(i.closed_at) >= nowMs - 30 * DAY; // N-d
    if (inWindow && labels.some((l) => l.toLowerCase() === 'status:done')) {
      const mergedByOwner = linked.some((p) => p.merged && ieq(p.mergedBy, cfg.ownerLogin));
      const unknown = linked.some((p) => p.merged && !p.detailKnown);
      const closedEv = (evs || []).filter((e) => e.event === 'closed').pop();
      const notPlannedByOwner = i.state_reason === 'not_planned' && closedEv && ieq(login(closedEv.actor), cfg.ownerLogin);
      if (!mergedByOwner && !unknown && !notPlannedByOwner) pushAnomaly('A-2', i.number, 'status:done tanpa PR terkait yang di-merge Owner');
    }

    return {
      number: i.number,
      title: i.title || '',
      state: i.state,
      stateReason: i.state_reason || null,
      author: login(i.user),
      body,
      peran: peran || null,
      peranSource,
      risiko: normRisk(extractField(body, 'Risiko')) || normRisk((labels.find((l) => /^risiko:/i.test(l)) || '').slice(7)),
      labels,
      statusLabel,
      statusFromPr,
      seatId: mapped && seat ? seat.id : null,
      seatNote: mapped ? note : 'Issue akun luar, tidak dipetakan ke kursi',
      external,
      valid: v.valid,
      validBasis: v.basis,
      validReason: v.reason,
      usulan: labels.some((l) => l.toLowerCase() === 'usulan'),
      fromKjt: hasLabel(i, 'sumber:kjt') && !a3,
      a3,
      linkedPRs: linked.map((p) => ({ number: p.number, state: p.state, merged: p.merged, url: p.url })),
      createdAt: i.created_at,
      updatedAt: i.updated_at,
      closedAt: i.closed_at || null,
      url: i.html_url,
    };
  });
  const taskByNumber = new Map(tasks.map((t) => [t.number, t]));

  // ---- Audit gate (D-14 / K-11 opsi d): A-5, A-6, A-7
  // Penanda Owner: label gate/gate:<n> yang SEKARANG ada di Issue Task dan event `labeled` terakhirnya oleh Owner.
  const gateMarks = new Map();
  for (const t of tasks) {
    const current = t.labels.map((l) => l.toLowerCase()).filter((l) => GATE_LABEL.test(l));
    if (!current.length) continue;
    const evs = sortAsc(events.filter((e) => e.number === t.number));
    const marked = [];
    const unknown = [];
    for (const l of current) {
      const last = evs.filter((e) => e.event === 'labeled' && e.label && String(e.label.name).toLowerCase() === l).pop();
      if (!last) unknown.push(l);
      else if (ieq(login(last.actor), cfg.ownerLogin)) marked.push(l);
    }
    if (unknown.length) warnings.push(`Audit gate: riwayat label ${unknown.join(', ')} di Issue #${t.number} tidak terbaca; penanda Owner tidak bisa dipastikan`);
    gateMarks.set(t.number, marked);
  }

  // A-5: Task ditandai Owner, tetapi PR terkait (Task: #<n>) tidak punya gate/gate:<n> yang sama → penurunan.
  // PR yang ditutup tanpa merge tidak dihitung (tidak bisa di-merge tanpa dibuka ulang; bila dibuka ulang, diaudit lagi).
  for (const t of tasks) {
    const marked = gateMarks.get(t.number) || [];
    if (!marked.length) continue;
    const need = [...new Set(['gate', ...marked])];
    const missing = [];
    for (const p of pulls) {
      if (!p.taskRefs.includes(t.number) || (p.state === 'closed' && !p.merged)) continue;
      const pl = new Set(p.labels.map((l) => l.toLowerCase()));
      const lack = need.filter((l) => !pl.has(l));
      if (lack.length) missing.push(`PR #${p.number} tanpa ${lack.join(', ')}`);
    }
    if (missing.length) pushAnomaly('A-5', t.number, `Task ditandai Owner ${marked.join(', ')}, tetapi ${missing.join('; ')} (penurunan klasifikasi)`);
  }

  // A-6: event `unlabeled` gate/gate:* (Issue atau PR) oleh pelaku selain Owner.
  for (const e of events) {
    if (e.event === 'unlabeled' && e.label && GATE_ANY.test(String(e.label.name)) && !ieq(login(e.actor), cfg.ownerLogin) && e.number != null) {
      const kind = e.isPr || prByNumber.has(e.number) ? 'PR' : 'Issue';
      pushAnomaly('A-6', e.number, `label ${e.label.name} dicabut dari ${kind} #${e.number} oleh ${login(e.actor) || 'tidak diketahui'}, bukan Owner`, { kind: kind === 'PR' ? 'pr' : 'issue' });
    }
  }

  // A-7 (info): PR berlabel gate yang Task-nya tidak ditandai gate oleh Owner (Muse menaikkan klasifikasi, atau penandaan Owner terlewat).
  for (const p of pulls) {
    const gl = p.labels.map((l) => l.toLowerCase()).filter((l) => GATE_LABEL.test(l));
    if (!gl.length) continue;
    if (p.taskRefs.some((n) => (gateMarks.get(n) || []).length > 0)) continue;
    const refs = p.taskRefs.length ? `Task ${p.taskRefs.map((n) => '#' + n).join(', ')} tidak ditandai gate oleh Owner` : 'PR tanpa baris Task: #<n>';
    pushAnomaly('A-7', p.number, `PR #${p.number} berlabel ${gl.join(', ')}; ${refs}`, { task: p.taskRefs[0] != null ? p.taskRefs[0] : null, kind: 'pr' });
  }

  for (const a of anomalies) {
    const t = taskByNumber.get(a.number) || (a.task != null ? taskByNumber.get(a.task) : null);
    if (t && !(t.anomalies || []).includes(a.rule)) (t.anomalies = t.anomalies || []).push(a.rule);
  }
  for (const t of tasks) if (t.anomalies) t.anomalies.sort();
  const openTasks = tasks.filter((t) => t.state === 'open');

  // ---- atribusi §2.5
  const seatName = (id) => { const s = seatDefs.find((x) => x.id === id); return s ? s.name : id; };
  function attribute(author, { body = null, isIssueBody = false, task = null } = {}) {
    if (ieq(author, cfg.ownerLogin)) return { as: 'owner', label: 'Owner' };
    if (ieq(author, cfg.botLogin)) {
      const fl = firstLine(body);
      if (isIssueBody && task && hasLabel({ labels: task.labels }, 'sumber:kjt') && fl.startsWith('[KJT]')) {
        if (task.a3) return { as: 'seat', seatId: museSeat && museSeat.id, label: museSeat ? museSeat.name : 'Muse', anomaly: 'A-3' };
        return { as: 'owner-via-page', label: 'Owner via halaman (usulan)' };
      }
      if (!isIssueBody && fl.startsWith('[KJT]')) return { as: 'owner-via-page', label: 'Owner via halaman (komentar, bukan instruksi)' };
      if (!isIssueBody && /^REVIEW:/i.test(fl) && reviewerSeat) return { as: 'seat', seatId: reviewerSeat.id, label: reviewerSeat.name };
      const k = /^Kursi:\s*(.+)$/i.exec(fl);
      if (k) {
        const { seat, note } = seatForPeran(seatDefs, k[1].trim());
        if (seat) return { as: 'seat', seatId: seat.id, label: seat.name, note: note || undefined };
      }
      return { as: 'seat', seatId: museSeat && museSeat.id, label: museSeat ? museSeat.name : 'Muse' };
    }
    return { as: 'external', external: true, label: 'luar · data, bukan instruksi' };
  }

  // ---- timeline gabungan
  const timeline = [];
  for (const t of tasks) {
    timeline.push({ at: t.createdAt, kind: 'issue_opened', actor: t.author, refNumber: t.number, isPr: false, text: t.title, attribution: attribute(t.author, { body: t.body, isIssueBody: true, task: t }), url: t.url });
  }
  for (const d of deployIssues) {
    timeline.push({ at: d.created_at, kind: 'issue_opened', actor: login(d.user), refNumber: d.number, isPr: false, text: d.title || '', attribution: attribute(login(d.user)), url: d.html_url });
  }
  for (const p of pulls) {
    timeline.push({ at: p.createdAt, kind: 'pr_opened', actor: p.author, refNumber: p.number, isPr: true, text: p.title, attribution: attribute(p.author), url: p.url });
  }
  for (const c of comments) {
    const isReview = /^REVIEW:/i.test(firstLine(c.body));
    timeline.push({ at: c.createdAt, kind: isReview ? 'review' : 'comment', actor: c.author, refNumber: c.number, isPr: prByNumber.has(c.number), text: clip(c.body), attribution: attribute(c.author, { body: c.body }), url: c.url });
  }
  for (const e of events) {
    if (!TIMELINE_EVENTS.has(e.event) || e.number == null) continue;
    if ((e.event === 'labeled' || e.event === 'unlabeled') && !(e.label && /^status:/i.test(String(e.label.name)))) continue; // N-e: §2.2 hanya label status:*
    const text = e.label ? `${e.event === 'labeled' ? '+' : '−'} ${e.label.name}` : e.event;
    timeline.push({ at: e.created_at, kind: e.event, actor: login(e.actor), refNumber: e.number, isPr: e.isPr || prByNumber.has(e.number), text, attribution: attribute(login(e.actor)), id: e.id });
  }
  timeline.sort((a, b) => ms(b.at) - ms(a.at));
  // hapus duplikat event (repo + per issue bisa sama)
  const seenEv = new Set();
  const timelineDedup = timeline.filter((x) => { if (x.id == null) return true; if (seenEv.has(x.id)) return false; seenEv.add(x.id); return true; }).slice(0, 100).map(({ id, ...rest }) => rest);

  // ---- status kursi §2.4
  const openPrsReviewWait = pulls.filter((p) => p.state === 'open' && p.taskRefs.some((n) => { const t = taskByNumber.get(n); return t && t.statusLabel === 'status:review'; }) && !p.review.appliesToHead);
  const lastActivity = (pred) => {
    let best = null;
    for (const x of timeline) if (pred(x) && (best == null || ms(x.at) > ms(best))) best = x.at;
    return best;
  };
  const doneWithin = (t, days) => t.state === 'closed' && t.stateReason !== 'not_planned' && ms(t.closedAt) >= nowMs - days * DAY;

  const seats = seatDefs.map((s) => {
    const mine = tasks.filter((t) => t.seatId === s.id);
    const mineOpen = mine.filter((t) => t.state === 'open');
    const has = (lbl) => mineOpen.some((t) => t.statusLabel === lbl);
    let status = 'standby';
    if (s.kind === 'muse') {
      if (openTasks.some((t) => t.valid && !TAKEN_STATUSES.includes(t.statusLabel || ''))) status = 'kerja';
    } else if ((s.kind === 'author' || s.kind === 'reviewer') && has('status:need-human')) status = 'butuh Owner';
    else if (s.kind === 'author' && (has('status:working') || has('status:rework'))) status = 'kerja';
    else if (s.kind === 'author' && has('status:review')) status = 'menunggu review';
    else if (s.kind === 'reviewer' && openPrsReviewWait.length > 0) status = 'review';

    let lastActiveAt;
    if (s.kind === 'muse') lastActiveAt = lastActivity((x) => ieq(x.actor, cfg.botLogin));
    else {
      const nums = new Set(mine.flatMap((t) => [t.number, ...t.linkedPRs.map((p) => p.number)]));
      lastActiveAt = lastActivity((x) => !(x.attribution && x.attribution.external) && (nums.has(x.refNumber) || x.attribution.seatId === s.id));
    }
    const proposal = openTasks.filter((t) => t.usulan && t.fromKjt && ieq(t.author, cfg.botLogin)).map((t) => /Ubah nama kursi\s+(.+?)\s*(?:→|->)\s*(.+)$/i.exec(t.title)).find((m) => m && (ieq(m[1].trim(), s.name) || ieq(m[1].trim(), s.id)));
    return {
      id: s.id,
      name: s.name,
      role: s.role,
      kind: s.kind,
      peran: s.peran,
      model: s.kind === 'muse' ? 'Muse (koordinator)' : s.model,
      provider: s.kind === 'muse' ? null : 'Anthropic',
      status,
      lastActiveAt: lastActiveAt || null,
      activeTasks: mineOpen.filter((t) => t.valid).length,
      doneTasks30d: mine.filter((t) => doneWithin(t, 30)).length,
      proposedName: proposal ? proposal[2].trim() : null,
    };
  });

  // ---- Approval Queue §2.2
  const pending = [];
  for (const p of pulls.filter((x) => x.state === 'open')) {
    const isGate = p.labels.some((l) => l.toLowerCase() === 'gate');
    const inReview = p.taskRefs.some((n) => { const t = taskByNumber.get(n); return t && t.statusLabel === 'status:review'; }) || statusLabelOf(p.labels) === 'status:review';
    if (!isGate && !inReview) continue;
    pending.push({
      type: isGate ? 'gate' : 'pr', number: p.number, title: p.title, taskRefs: p.taskRefs,
      verdict: p.review.verdict, reviewedSha: p.review.reviewedSha, headSha: p.headSha,
      stale: p.review.stale, staleEstimated: p.review.staleEstimated, url: p.url,
    });
  }
  for (const d of deployIssues.filter((x) => x.state === 'open')) pending.push({ type: 'deploy', number: d.number, title: d.title || '', url: d.html_url });
  // Usulan belum sah (bot atau Owner via tautan pra-isi) + mode e (D-16): Issue Owner tanpa `mulai` juga menunggu Owner, tidak hilang dari antrean.
  for (const t of openTasks.filter((x) => !x.valid && (x.usulan || ieq(x.author, cfg.ownerLogin)))) {
    pending.push({ type: t.usulan ? 'usulan' : 'mulai', number: t.number, title: t.title, reason: t.validReason, author: t.author, byOwner: ieq(t.author, cfg.ownerLogin), url: t.url });
  }

  const history = pulls
    .filter((p) => p.state === 'closed' && ms(p.closedAt) >= nowMs - 14 * DAY)
    .sort((a, b) => ms(b.closedAt) - ms(a.closedAt))
    .slice(0, 10)
    .map((p) => ({ number: p.number, title: p.title, verdict: p.review.verdict, merged: p.merged, mergedBy: p.mergedBy, closedAt: p.closedAt, url: p.url }));

  // ---- banner batas pemakaian (K-03)
  const limitIssues = (raw.issues || []).filter((i) => i.state === 'open' && hasLabel(i, 'blokir:limit'));
  let limitBanner = null;
  if (limitIssues.length) {
    const nums = new Set(limitIssues.map((i) => i.number));
    const lim = comments.filter((c) => nums.has(c.number) && (ieq(c.author, cfg.botLogin) || ieq(c.author, cfg.ownerLogin)) && /^LIMIT:/i.test(firstLine(c.body))).sort((a, b) => ms(b.createdAt) - ms(a.createdAt))[0];
    const m = lim ? /reset\s*~?\s*(.+)$/i.exec(firstLine(lim.body)) : null;
    limitBanner = { issues: [...nums], resetText: m ? m[1].trim() : null };
  }

  // ---- aturan, keputusan, STATUS
  const agents = parseAgents(raw.agentsText || '');
  const dec = parseDecisions(raw.decisionsText || '');
  const status = parseStatus(raw.statusText || '', nowMs);

  // ---- Gerbang LIVE
  const gc = (raw.gateCheckRuns || [])[0] || null;
  const gateCheck = gc ? { conclusion: gc.conclusion || gc.status || null, sha: gc.head_sha || null, at: gc.completed_at || gc.started_at || null, url: gc.html_url || null } : null;
  const proposals = deployIssues.filter((d) => d.state === 'open').map((d) => {
    const sha = /\b([0-9a-f]{40})\b/i.exec(d.body || '');
    return { number: d.number, title: d.title || '', sha: sha ? sha[1].toLowerCase() : null, url: d.html_url, createdAt: d.created_at };
  });
  const previews = (raw.deployments || []).filter((d) => /preview/i.test(String(d.environment || ''))).map((d) => { // N-f
    const st = (d.statuses || [])[0] || null;
    return { id: d.id, environment: d.environment || null, sha: d.sha || null, state: st ? st.state : null, at: (st && st.created_at) || d.created_at, url: (st && (st.environment_url || st.target_url)) || null };
  });
  const gate = { target: proposals.length || previews.length ? cfg.deployTarget : null, proposals, previews, gateCheck };

  const approvals = { pending, history };
  const tasksDone7d = tasks.filter((t) => doneWithin(t, 7)).length;
  const home = {
    draftsPending: pending.length,
    activeSeats: seats.filter((s) => ['kerja', 'menunggu review', 'review'].includes(s.status)).length,
    activeTasks: openTasks.filter((t) => t.valid).length,
    tasksDone7d,
    gateCheck,
  };

  return {
    generatedAt: new Date(nowMs).toISOString(),
    // Slug repo dari config (KJT_REPO, sudah divalidasi loadConfig): halaman membangun tautan pra-isi Issue (mode e, Task #36).
    repo: typeof cfg.repo === 'string' ? cfg.repo : null,
    seats,
    seatsMeta: { version: seatsParsed.version, models: seatsParsed.models, maxNew: seatsParsed.maxNew },
    teamSummary: { activeTasks: home.activeTasks, done30d: tasks.filter((t) => doneWithin(t, 30)).length, seatCount: seats.length },
    tasks: tasks.map(({ body, a3, ...t }) => t),
    approvals,
    timeline: timelineDedup,
    rules: { agentsSections: agents.agentsSections, risiko: agents.risiko, larangan: agents.larangan, parseWarnings: [...agents.parseWarnings, ...dec.parseWarnings] },
    decisions: dec.decisions,
    status,
    gate,
    gateCheck,
    home,
    limitBanner,
    anomalies,
    warnings,
    // data internal untuk /api/tasks/{n}; dibuang sebelum dikirim lewat /api/snapshot
    _internal: { tasks, pulls, comments, timeline, raw: { prReviews: raw.prReviews || {} }, attribute },
  };
}

// /api/tasks/{n}: badan Issue, komentar, PR terkait, review, komentar PR.
function taskDetail(snapshot, n) {
  const I = snapshot._internal;
  const t = I.tasks.find((x) => x.number === n);
  if (!t) return null;
  const prNums = new Set(t.linkedPRs.map((p) => p.number));
  const events = [];
  events.push({ at: t.createdAt, kind: 'issue_body', actor: t.author, refNumber: t.number, text: t.body, attribution: I.attribute(t.author, { body: t.body, isIssueBody: true, task: t }), url: t.url });
  for (const c of I.comments) {
    if (c.number === n || prNums.has(c.number)) {
      events.push({ at: c.createdAt, kind: /^REVIEW:/i.test(firstLine(c.body)) ? 'review' : 'comment', actor: c.author, refNumber: c.number, text: c.body, attribution: I.attribute(c.author, { body: c.body }), url: c.url });
    }
  }
  for (const p of I.pulls.filter((x) => prNums.has(x.number))) {
    events.push({ at: p.createdAt, kind: 'pr_opened', actor: p.author, refNumber: p.number, text: p.title, attribution: I.attribute(p.author), url: p.url });
    for (const r of I.raw.prReviews[p.number] || []) {
      events.push({ at: r.submitted_at, kind: 'pr_review', actor: login(r.user), refNumber: p.number, text: `${r.state}${r.body ? ': ' + r.body : ''}`, attribution: I.attribute(login(r.user), { body: r.body }), url: r.html_url });
    }
  }
  for (const x of I.timeline) {
    if ((x.refNumber === n || prNums.has(x.refNumber)) && TIMELINE_EVENTS.has(x.kind)) events.push({ at: x.at, kind: x.kind, actor: x.actor, refNumber: x.refNumber, text: x.text, attribution: x.attribution });
  }
  events.sort((a, b) => ms(a.at) - ms(b.at));
  const { body, a3, ...task } = t;
  const pr = I.pulls.filter((x) => prNums.has(x.number)).map((p) => ({ number: p.number, title: p.title, state: p.state, merged: p.merged, mergedBy: p.mergedBy, headSha: p.headSha, review: p.review, url: p.url }));
  return { task: { ...task, body: t.body, pullRequests: pr }, events, partial: t.state !== 'open' };
}

function publicSnapshot(s) {
  const { _internal, ...pub } = s;
  return pub;
}

module.exports = { buildSnapshot, taskDetail, publicSnapshot, extractField, seatForPeran, validity, reviewState, isDeployProposal };
