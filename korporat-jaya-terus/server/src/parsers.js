'use strict';
// Parser file repo (KJT-LIVE-DESIGN §3.4, §2.1, §2.2 Home: STATUS).
// Semua fungsi murni: input teks, output objek. Teks tidak di-render sebagai HTML di sini.

const RISK_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

function toLines(text) {
  return String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
}

// Pisah baris tabel markdown per sel. Pipa di dalam `kode` atau yang di-escape (\|) tidak memisah sel.
function splitRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const cells = [];
  let cur = '';
  let inCode = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && s[i + 1] === '|') { cur += '|'; i++; continue; }
    if (ch === '`') inCode = !inCode;
    if (ch === '|' && !inCode) { cells.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

function isTableLine(line) { return /^\s*\|/.test(line); }
function isSeparatorRow(line) { return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line); }
function isListLine(line) { return /^\s*[-*]\s+/.test(line); }
function stripMd(s) { return String(s).replace(/\*\*/g, '').replace(/`/g, '').trim(); }

// Potong per judul "## <n>." (bukan per paragraf).
function splitSections(text) {
  const lines = toLines(text);
  const sections = [];
  let cur = null;
  for (const line of lines) {
    const m = /^##\s+(\d+)\.(?!\d)\s*(.*?)\s*$/.exec(line); // N-g: "## 3.1" bukan bagian baru
    if (!m && cur && /^##\s+\d+\.\d/.test(line)) { cur.lines.push(line); continue; }
    if (m) {
      cur = { no: Number(m[1]), title: m[2], lines: [] };
      sections.push(cur);
      continue;
    }
    if (/^##\s/.test(line) || /^#\s/.test(line)) { cur = null; continue; }
    if (cur) cur.lines.push(line);
  }
  return sections.map((s) => ({ no: s.no, title: s.title, lines: s.lines, text: trimBlank(s.lines).join('\n') }));
}

function trimBlank(lines) {
  let a = 0;
  let b = lines.length;
  while (a < b && lines[a].trim() === '') a++;
  while (b > a && lines[b - 1].trim() === '') b--;
  return lines.slice(a, b);
}

// Gabung semua baris tabel dalam satu bagian walaupun dipisah baris kosong. Baris |---| diabaikan.
function collectTable(lines) {
  const rows = lines.filter((l) => isTableLine(l) && !isSeparatorRow(l)).map(splitRow);
  if (rows.length === 0) return { header: [], rows: [] };
  return { header: rows[0], rows: rows.slice(1) };
}

// Gabung semua butir daftar dalam satu bagian walaupun dipisah baris kosong.
function collectList(lines) {
  const items = [];
  const stray = [];
  for (const l of lines) {
    if (/^[-*]\s+/.test(l) || /^ ?[-*]\s+/.test(l)) items.push(l.replace(/^\s*[-*]\s+/, '').trim());
    else if (isListLine(l) && items.length) items[items.length - 1] += ' · ' + l.replace(/^\s*[-*]\s+/, '').trim(); // N-g: butir bersarang digabung ke induknya
    else if (/^\s{2,}\S/.test(l) && items.length) items[items.length - 1] += ' ' + l.trim();
    else if (l.trim() !== '' && !isTableLine(l)) stray.push(l.trim());
  }
  return { items, stray };
}

function parseAgents(text) {
  const parseWarnings = [];
  const sections = splitSections(text);
  if (sections.length === 0) parseWarnings.push('AGENTS.md: tidak ada judul "## <n>." yang dikenali');

  const nums = sections.map((s) => s.no);
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] !== nums[i - 1] + 1) parseWarnings.push(`AGENTS.md: urutan bagian tidak berurutan (${nums[i - 1]} → ${nums[i]})`);
  }

  // §4 Risiko
  let risiko = [];
  const s4 = sections.find((s) => s.no === 4);
  if (!s4) {
    parseWarnings.push('AGENTS.md: bagian §4 (Risiko) tidak ditemukan');
  } else {
    const t = collectTable(s4.lines);
    const h = t.header.map((c) => stripMd(c).toLowerCase());
    const iLevel = h.indexOf('risiko') >= 0 ? h.indexOf('risiko') : 0;
    const iContoh = h.indexOf('contoh') >= 0 ? h.indexOf('contoh') : 1;
    const iSyarat = h.indexOf('syarat') >= 0 ? h.indexOf('syarat') : 2;
    risiko = t.rows.map((r) => ({
      level: stripMd(r[iLevel] || '').toUpperCase(),
      contoh: r[iContoh] || '',
      syarat: r[iSyarat] || '',
    }));
    const levels = risiko.map((r) => r.level);
    const ok = levels.length === RISK_LEVELS.length && RISK_LEVELS.every((lv) => levels.filter((x) => x === lv).length === 1);
    if (!ok) parseWarnings.push(`AGENTS.md §4: tabel risiko menghasilkan ${levels.length} baris [${levels.join(', ')}], diharapkan tepat ${RISK_LEVELS.join(', ')}`);
    for (const r of t.rows) {
      if (r.length !== t.header.length) parseWarnings.push(`AGENTS.md §4: jumlah sel baris "${stripMd(r[0] || '')}" (${r.length}) beda dengan header (${t.header.length})`);
    }
  }

  // §8 Larangan
  let larangan = [];
  const s8 = sections.find((s) => s.no === 8);
  if (!s8) {
    parseWarnings.push('AGENTS.md: bagian §8 (Larangan) tidak ditemukan');
  } else {
    const l = collectList(s8.lines);
    larangan = l.items;
    if (larangan.length === 0) parseWarnings.push('AGENTS.md §8: tidak ada butir larangan yang terbaca');
    if (l.stray.length) parseWarnings.push(`AGENTS.md §8: ${l.stray.length} baris bukan butir daftar, ditampilkan sebagai teks mentah`);
  }

  return {
    agentsSections: sections.map((s) => ({ no: s.no, title: s.title, text: s.text })),
    risiko,
    larangan,
    parseWarnings,
  };
}

function parseDecisions(text) {
  const parseWarnings = [];
  const t = collectTable(toLines(text));
  const h = t.header.map((c) => stripMd(c).toLowerCase());
  const idx = (name, def) => (h.indexOf(name) >= 0 ? h.indexOf(name) : def);
  const iId = idx('id', 0);
  const iTgl = idx('tanggal', 1);
  const iKep = idx('keputusan', 2);
  const iOleh = h.findIndex((x) => x.startsWith('diputuskan')) >= 0 ? h.findIndex((x) => x.startsWith('diputuskan')) : 3;
  const decisions = [];
  const seen = new Set();
  for (const r of t.rows) {
    const id = stripMd(r[iId] || '');
    if (r.length !== t.header.length) parseWarnings.push(`DECISIONS.md: baris "${id}" punya ${r.length} sel, header ${t.header.length}`);
    if (!/^D-\d+$/.test(id)) parseWarnings.push(`DECISIONS.md: ID tidak dikenal "${id}"`);
    if (seen.has(id)) parseWarnings.push(`DECISIONS.md: ID ganda "${id}"`);
    seen.add(id);
    decisions.push({ id, tanggal: r[iTgl] || '', keputusan: r[iKep] || '', oleh: r[iOleh] || '' });
  }
  if (decisions.length === 0) parseWarnings.push('DECISIONS.md: tabel keputusan kosong atau tidak terbaca');
  return { decisions, parseWarnings };
}

// STATUS.md: cari baris "Diperbarui: YYYY-MM-DD[ HH:MM]". Tanpa jam dianggap 23:59 WIB (UTC+7) agar tidak terlalu cepat usang.
function parseStatus(text, nowMs) {
  const lines = toLines(text);
  const updatedLine = lines.find((l) => /^\s*Diperbarui\s*:/i.test(l)) || null;
  let updatedAt = null;
  if (updatedLine) {
    const m = /(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(updatedLine);
    if (m) {
      const hh = m[2] != null ? m[2] : '23';
      const mm = m[3] != null ? m[3] : '59';
      const ms = Date.parse(`${m[1]}T${hh}:${mm}:00+07:00`);
      if (!Number.isNaN(ms)) updatedAt = new Date(ms).toISOString();
    }
  }
  const stale = updatedAt == null ? true : nowMs - Date.parse(updatedAt) > 48 * 3600 * 1000;
  return { text: String(text == null ? '' : text), updatedLine: updatedLine ? updatedLine.trim() : null, updatedAt, stale };
}

const SEAT_KINDS = ['muse', 'author', 'reviewer'];

function parseSeats(text) {
  const warnings = [];
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { ok: false, seats: [], models: [], maxNew: 0, warnings: ['seats.json bukan JSON yang sah'] };
  }
  const models = Array.isArray(data.models) ? data.models.filter((m) => typeof m === 'string') : [];
  const maxNew = Number.isInteger(data.maxNew) ? data.maxNew : 0;
  const seats = [];
  const ids = new Set();
  for (const s of Array.isArray(data.seats) ? data.seats : []) {
    if (!s || typeof s.id !== 'string' || !/^[a-z0-9-]{1,32}$/.test(s.id)) { warnings.push('seats.json: kursi dengan id tidak sah dilewati'); continue; }
    if (ids.has(s.id)) { warnings.push(`seats.json: id ganda ${s.id}`); continue; }
    if (!SEAT_KINDS.includes(s.kind)) { warnings.push(`seats.json: kind tidak dikenal di ${s.id}`); continue; }
    if (s.model != null && !models.includes(s.model)) warnings.push(`seats.json: model kursi ${s.id} tidak ada di daftar models`);
    ids.add(s.id);
    seats.push({
      id: s.id,
      name: String(s.name || s.id),
      role: String(s.role || ''),
      kind: s.kind,
      peran: Array.isArray(s.peran) ? s.peran.map(String) : [],
      model: s.model == null ? null : String(s.model),
    });
  }
  if (!seats.some((s) => s.kind === 'muse')) warnings.push('seats.json: tidak ada kursi kind "muse"');
  if (!seats.some((s) => s.kind === 'reviewer')) warnings.push('seats.json: tidak ada kursi kind "reviewer"');
  return { ok: true, version: data.version, seats, models, maxNew, warnings };
}

module.exports = { parseAgents, parseDecisions, parseStatus, parseSeats, splitRow, splitSections, RISK_LEVELS };
