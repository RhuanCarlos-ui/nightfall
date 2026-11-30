/* NIGHTFALL — cálculos e análises locais. Funções puras sobre os registros; nada é inventado. */
import { Data } from './db.js';

/* ---------- datas (semana ISO, segunda a domingo) ---------- */
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const today = () => ymd(new Date());
export function isoWeek(s) { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 3); const y = d.getFullYear(); const j = new Date(y, 0, 4); j.setDate(j.getDate() - ((j.getDay() + 6) % 7) + 3); return `${y}-W${pad(1 + Math.round((d - j) / 6048e5))}`; }
export function weekMonday(w) { const [y, n] = w.split('-W').map(Number); const j = new Date(y, 0, 4); j.setDate(j.getDate() - ((j.getDay() + 6) % 7) + (n - 1) * 7); return ymd(j); }
export const weekDays = w => { const m = weekMonday(w); return [0, 1, 2, 3, 4, 5, 6].map(i => addDays(m, i)); };
export const shiftWeek = (w, n) => isoWeek(addDays(weekMonday(w), 7 * n));
export const curWeek = () => isoWeek(today());
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const br = v => v.toFixed(1).replace('.', ',');
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const CATS = { health: 'Saúde', discipline: 'Disciplina', dev: 'Desenvolvimento', pro: 'Desempenho profissional' };

/* ---------- configuração da pontuação ---------- */
export const SCORE_DEFAULTS = { wConsist: 35, wExec: 55, wTrend: 10, threshold: 60, soften: true, sleepTarget: 7 };
export const scoreCfg = () => ({ ...SCORE_DEFAULTS, ...(Data.kv('settings')?.score || {}) });

/* ---------- hábitos ---------- */
export const habits = () => Data.all('habits').sort((a, b) => (a.order ?? 50) - (b.order ?? 50) || (a.createdAt || 0) - (b.createdAt || 0));
export const H = id => Data.get('habits', id);
export function applicable(date) {
  const start = parse(date).getTime(), end = parse(addDays(date, 1)).getTime();
  return habits().filter(h => (h.createdAt || 0) < end && !(h.archivedAt && h.archivedAt <= start));
}
export function itemScore(h, v, cfg = scoreCfg()) {
  if (v == null || v === '') return null;          // sem registro: não entra na conta
  if (v === 'na') return 'na';                      // não se aplica: não entra na conta
  if (h.type === 'hours') { const n = +v, t = +cfg.sleepTarget; return n >= t ? 1 : n >= t - 1 ? .5 : 0; }
  if (h.type === 'scale5') return (+v - 1) / 4;
  if (h.type === 'scale10') return (+v - 1) / 9;
  return v === 'done' ? 1 : v === 'partial' ? .5 : v === 'missed' ? 0 : null;
}

/* ---------- avaliação de um dia ---------- */
export function dayEval(date, cfg = scoreCfg()) {
  const rec = Data.get('days', date), vals = rec?.values || {};
  const cats = { health: [0, 0], discipline: [0, 0], dev: [0, 0], pro: [0, 0] };
  let sum = 0, n = 0, na = 0; const per = {}; const app = applicable(date);
  for (const h of app) {
    const s = itemScore(h, vals[h.id], cfg);
    if (s === 'na') { na++; continue; }
    if (s == null) continue;
    per[h.id] = s; sum += s; n++;
    if (cats[h.cat]) { cats[h.cat][0] += s; cats[h.cat][1]++; }
  }
  const possible = app.length - na;
  return { date, logged: n > 0, score: n ? sum / n : null, cats, answered: n, na, applicable: app.length, coverage: possible ? n / possible : 0, per, vals, note: rec?.note || '', edits: rec?.edits || [] };
}

/* ---------- estatísticas da semana. days = limitar aos N primeiros dias (período equivalente) ---------- */
export function weekStats(w, { days = 7, deep = true } = {}) {
  const cfg = scoreCfg(), t = today();
  const all = weekDays(w), el = all.slice(0, days).filter(d => d <= t);
  const evals = el.map(d => dayEval(d, cfg)), logged = evals.filter(e => e.logged);
  const o = { w, elapsed: el.length, complete: all[6] < t && days === 7, evals, allDays: all, logged: logged.length, days };
  if (!el.length) return o;
  if (logged.length) {
    const sc = logged.map(e => e.score).sort((a, b) => a - b);
    const wts = sc.map((_, i) => i === 0 && cfg.soften && sc.length >= 3 ? .5 : 1);
    o.exec = 100 * sc.reduce((s, v, i) => s + v * wts[i], 0) / wts.reduce((a, b) => a + b, 0);
    o.consistentDays = logged.filter(e => e.score * 100 >= cfg.threshold).length;
    o.consist = 100 * (.5 * logged.length / el.length + .5 * o.consistentDays / el.length);
    const pool = k => { let s = 0, n = 0; logged.forEach(e => { s += e.cats[k][0]; n += e.cats[k][1]; }); return n ? 100 * s / n : null; };
    for (const k of Object.keys(CATS)) o[k] = pool(k);
    o.coverage = 100 * avg(logged.map(e => e.coverage));
  } else o.consistentDays = 0;
  // contagens por hábito (somente respostas registradas)
  const tally = {}; let done = 0, partial = 0, missed = 0;
  for (const e of logged) for (const [id, v] of Object.entries(e.vals)) {
    const h = H(id); if (!h || h.type !== 'status') continue;
    const x = tally[id] = tally[id] || { done: 0, partial: 0, missed: 0, na: 0 };
    if (x[v] != null) x[v]++;
    if (v === 'done') done++; if (v === 'partial') partial++; if (v === 'missed') missed++;
  }
  Object.assign(o, { tally, done, partial, missed });
  const nums = k => evals.map(e => e.vals[k]).filter(v => v != null && v !== '' && v !== 'na').map(Number);
  const sl = nums('sleep_h'), sq = nums('sleep_q'), en = nums('energy');
  o.sleep = sl.length ? avg(sl) : null; o.sleepN = sl.length; o.sleepQ = sq.length ? avg(sq) : null; o.energy = en.length ? avg(en) : null; o.energyN = en.length;
  const wk = evals.filter(e => e.vals.workout != null && e.vals.workout !== '' && e.vals.workout !== 'na');
  o.workouts = wk.length ? wk.filter(e => e.vals.workout === 'done').length : null; o.workoutsP = evals.filter(e => e.vals.workout === 'partial').length;
  const st = evals.filter(e => e.vals.study != null && e.vals.study !== 'na');
  o.study = st.length ? st.filter(e => e.vals.study === 'done' || e.vals.study === 'partial').length : null;
  o.edits = evals.reduce((s, e) => s + e.edits.length, 0);
  if (o.exec != null) {
    const prev = deep ? weekStats(shiftWeek(w, -1), { days: o.elapsed, deep: false }) : null;   // mesmo período da semana anterior
    o.prevExec = prev?.exec ?? null;
    o.trend = o.prevExec == null ? 50 : clamp(50 + (o.exec - o.prevExec), 0, 100);
    const W = (+cfg.wConsist) + (+cfg.wExec) + (+cfg.wTrend) || 1;
    o.score = Math.round((cfg.wConsist * o.consist + cfg.wExec * o.exec + cfg.wTrend * o.trend) / W);
  }
  o.smallSample = logged.length < 3;
  o.review = Data.get('reviews', w); o.ratings = o.review?.ratings || {};
  return o;
}

/* ---------- WEEKLY STATUS: compara com o MESMO período da semana anterior ---------- */
export function weekStatus(w) {
  const cur = weekStats(w); const n = cur.elapsed;
  const prev = weekStats(shiftWeek(w, -1), { days: n, deep: false });
  const WDN = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
  const base = n === 7 ? 'Semana completa vs. semana anterior completa.' : n === 1 ? 'Segunda vs. segunda da semana anterior.' : `Seg–${WDN[n - 1]} vs. os mesmos dias da semana anterior.`;
  if (cur.logged < 2 || prev.logged < 2) return { key: 'insuf', label: 'Dados insuficientes', base, text: `Precisa de pelo menos 2 dias registrados em cada período (agora: ${cur.logged} e ${prev.logged}).` };
  const d = cur.exec - prev.exec;
  const key = d >= 5 ? 'up' : d <= -5 ? 'down' : 'flat';
  return { key, label: { up: 'Em evolução', down: 'Em queda', flat: 'Estável' }[key], delta: d, base, text: `Execução ${Math.round(prev.exec)}% → ${Math.round(cur.exec)}% (${d > 0 ? '+' : ''}${Math.round(d)} pontos).` };
}

/* ---------- indicadores para comparação ---------- */
export const INDICATORS = [
  ['Pontuação de consistência', 'score', 'n', 3], ['Consistência', 'consist', '%', 3], ['Execução dos hábitos', 'exec', '%', 3],
  ['Saúde', 'health', '%', 3], ['Disciplina', 'discipline', '%', 3], ['Desenvolvimento', 'dev', '%', 3], ['Desempenho profissional', 'pro', '%', 3],
  ['Sono médio', 'sleep', 'h', .25], ['Qualidade do sono', 'sleepQ', '/5', .25], ['Energia média', 'energy', '/10', .5],
  ['Treinos', 'workouts', 'x', 1], ['Leitura/estudo', 'study', 'd', 1], ['Dias registrados', 'logged', 'd', 1],
  ['Produtividade (autoavaliação)', 'r:prod', '/10', 1], ['Disciplina (autoavaliação)', 'r:disc', '/10', 1], ['Energia (autoavaliação)', 'r:energy', '/10', 1], ['Comunicação (autoavaliação)', 'r:comm', '/10', 1], ['Sono (autoavaliação)', 'r:sleep', '/10', 1],
];
export const gv = (s, k) => k.startsWith('r:') ? (s.ratings?.[k.slice(2)] ?? null) : (s[k] ?? null);

export function compareWeeks(A, B, equivalent = true) {
  const eb = weekStats(B).elapsed, ea = weekStats(A).elapsed;
  const n = equivalent ? Math.min(ea, eb) : 7;
  const sa = weekStats(A, { days: n }), sb = weekStats(B, { days: n });
  const better = [], worse = [], same = [], none = [], rows = [];
  for (const [label, k, u, th] of INDICATORS) {
    const a = gv(sa, k), b = gv(sb, k);
    const row = { label, k, u, a, b, d: null, cls: '' };
    if (a != null && b != null && !(k === 'logged' && !sa.elapsed)) {
      row.d = b - a;
      if (Math.abs(row.d) >= th) { (row.d > 0 ? better : worse).push(row); row.cls = row.d > 0 ? 'up' : 'down'; } else same.push(row);
    } else none.push(label);
    rows.push(row);
  }
  return { sa, sb, n, rows, better, worse, same, none, partial: n < 7 };
}

export function weeksWithData() {
  const s = new Set([curWeek()]);
  Data.keys('days').forEach(d => s.add(isoWeek(d)));
  Data.keys('reviews').forEach(w => s.add(w));
  return [...s].sort();
}

/* ---------- padrões (apenas com amostra mínima; correlação ≠ causa) ---------- */
export function patterns() {
  const out = [], missing = [], t = today(), cfg = scoreCfg();
  const days = Data.keys('days').filter(d => d <= t).map(d => dayEval(d, cfg)).filter(e => e.logged);
  const num = (e, k) => { const v = e.vals[k]; return v == null || v === '' || v === 'na' ? null : +v; };
  // sono x energia
  const lowS = days.filter(e => num(e, 'sleep_h') != null && num(e, 'sleep_h') < cfg.sleepTarget - 1), okS = days.filter(e => num(e, 'sleep_h') != null && num(e, 'sleep_h') >= cfg.sleepTarget);
  const eLo = lowS.map(e => num(e, 'energy')).filter(v => v != null), eOk = okS.map(e => num(e, 'energy')).filter(v => v != null);
  if (eLo.length >= 3 && eOk.length >= 3) {
    const a = avg(eLo), b = avg(eOk);
    out.push(Math.abs(b - a) >= 1
      ? `Nos dias com menos de ${cfg.sleepTarget - 1}h de sono (${eLo.length} dias), sua energia média foi <b>${br(a)}/10</b>; com ${cfg.sleepTarget}h ou mais (${eOk.length} dias), <b>${br(b)}/10</b>. É uma associação nos seus registros, não prova de causa.`
      : `Energia parecida com pouco sono (${br(a)}) e com sono adequado (${br(b)}).`);
  } else missing.push(`sono × energia: precisa de 3 dias com menos de ${cfg.sleepTarget - 1}h e 3 dias com ${cfg.sleepTarget}h ou mais, ambos com energia registrada (agora ${eLo.length} e ${eOk.length})`);
  // hábitos frequentemente abandonados (últimos 28 dias)
  const recent = days.filter(e => daysBetween(e.date, t) <= 28), ab = {};
  for (const e of recent) for (const [id, v] of Object.entries(e.vals)) { const h = H(id); if (!h || h.type !== 'status' || v === 'na') continue; const x = ab[id] = ab[id] || { h, n: 0, m: 0 }; x.n++; if (v === 'missed') x.m++; }
  const abandoned = Object.values(ab).filter(x => x.n >= 5 && x.m / x.n >= .4).sort((a, b) => b.m / b.n - a.m / a.n).slice(0, 3);
  if (abandoned.length) out.push('Hábitos frequentemente não realizados nos últimos 28 dias: ' + abandoned.map(x => `<b>${escapeHTML(x.h.name)}</b> (${x.m} de ${x.n})`).join(', ') + '.');
  else if (!Object.values(ab).some(x => x.n >= 5)) missing.push('hábitos abandonados: precisa de pelo menos 5 respostas de um mesmo hábito nos últimos 28 dias');
  // dias da semana
  if (days.length >= 14) {
    const g = {}; days.forEach(e => (g[parse(e.date).getDay()] = g[parse(e.date).getDay()] || []).push(e.score));
    const ok = Object.entries(g).filter(([, v]) => v.length >= 3).map(([k, v]) => [+k, avg(v), v.length]).sort((a, b) => a[1] - b[1]);
    const nm = d => ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][d];
    if (ok.length >= 3) { const lo = ok[0], hi = ok.at(-1); out.push(`Dia mais consistente: <b>${nm(hi[0])}</b> (média ${Math.round(hi[1] * 100)}% em ${hi[2]} registros). Mais fraco: <b>${nm(lo[0])}</b> (${Math.round(lo[1] * 100)}% em ${lo[2]}).`); }
    else missing.push('dias da semana: precisa de pelo menos 3 registros em 3 dias da semana diferentes');
  } else missing.push(`dias da semana: precisa de 14 dias registrados (agora ${days.length})`);
  // treino e produtividade nas últimas semanas completas
  const cw = curWeek(), full = []; for (let i = 1; i <= 6; i++) { const s = weekStats(shiftWeek(cw, -i)); if (s.logged) full.unshift(s); }
  const wk = full.filter(s => s.workouts != null).slice(-4);
  if (wk.length >= 3) {
    const h = Math.floor(wk.length / 2), a = avg(wk.slice(0, h).map(s => s.workouts)), b = avg(wk.slice(-h).map(s => s.workouts));
    out.push(`Frequência de treino nas últimas ${wk.length} semanas completas com registro: ${wk.map(s => s.workouts).join(' → ')} — ${b - a >= 1 ? '<b>subindo</b>' : a - b >= 1 ? '<b>caindo</b>' : 'estável'}.`);
  } else missing.push('frequência de treino: precisa de 3 semanas completas com treino registrado');
  const pr = full.filter(s => s.pro != null).slice(-4);
  if (pr.length >= 3) {
    let drops = 0; for (let i = 1; i < pr.length; i++) if (pr[i].pro < pr[i - 1].pro - 3) drops++;
    if (drops >= 2) out.push(`Queda recorrente no desempenho profissional: caiu em ${drops} das últimas ${pr.length - 1} transições de semana (${pr.map(s => Math.round(s.pro) + '%').join(' → ')}).`);
  } else missing.push('queda de produtividade: precisa de 3 semanas completas com hábitos profissionais registrados');
  return { out, missing };
}
export const escapeHTML = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- WEEKLY INTELLIGENCE REPORT ---------- */
export function weeklyReport(w) {
  const s = weekStats(w), st = weekStatus(w), rv = s.review, A = rv?.answers || {};
  const rep = { w, s, st, wins: [], fails: [], best: null, attention: null, rec: null };
  // conquistas e falhas: primeiro o que você escreveu, depois o que os registros mostram
  if (A.p1) rep.wins.push([A.p1, 'Maior conquista (debrief)']);
  if (A.p2) rep.wins.push([A.p2, 'Resultado concreto (debrief)']);
  if (A.r2) rep.fails.push([A.r2, 'Maior falha (debrief)']);
  if (A.r5) rep.fails.push([A.r5, 'Decisão a não repetir (debrief)']);
  const tl = Object.entries(s.tally || {}).map(([id, c]) => ({ h: H(id), ...c, n: c.done + c.partial + c.missed })).filter(x => x.h && x.n >= 3);
  tl.filter(x => (x.done + .5 * x.partial) / x.n >= .8).sort((a, b) => b.done / b.n - a.done / a.n).forEach(x => rep.wins.push([x.h.name, `feito em ${x.done} de ${x.n} dias registrados`]));
  tl.filter(x => x.missed >= 2).sort((a, b) => b.missed / b.n - a.missed / a.n).forEach(x => rep.fails.push([x.h.name, `não realizado em ${x.missed} de ${x.n} dias registrados`]));
  rep.wins = rep.wins.slice(0, 3); rep.fails = rep.fails.slice(0, 3);
  const dims = Object.entries(CATS).map(([k, l]) => [l, s[k], k]).filter(d => d[1] != null);
  if (dims.length >= 2) { dims.sort((a, b) => b[1] - a[1]); rep.best = dims[0]; rep.attention = dims.at(-1); }
  rep.rec = recommendation(s, rep.attention);
  return rep;
}
function recommendation(s, att) {
  const cfg = scoreCfg();
  if (!s.logged) return null;
  if (s.logged / s.elapsed < .6) return `Seu ponto mais fraco nesta semana é o próprio registro: ${s.logged} de ${s.elapsed} dias. Escolha um horário fixo para preencher o Daily Log (ative o lembrete em Configurações) — sem registro não há como medir evolução.`;
  if (!att) return null;
  if (att[2] === 'health' && s.sleep != null && s.sleep < cfg.sleepTarget) return `Saúde é a dimensão mais baixa e o sono médio está em ${br(s.sleep)}h, abaixo da meta de ${cfg.sleepTarget}h. Defina um horário fixo para deitar e mire em pelo menos 5 noites com ${cfg.sleepTarget}h ou mais na próxima semana.`;
  const worst = Object.entries(s.tally || {}).map(([id, c]) => ({ h: H(id), ...c, n: c.done + c.partial + c.missed })).filter(x => x.h && x.h.cat === att[2] && x.n >= 2 && x.missed > 0).sort((a, b) => b.missed / b.n - a.missed / a.n)[0];
  if (worst) return `${att[0]} é a dimensão mais baixa (${Math.round(att[1])}%). O hábito que mais puxou para baixo foi “${worst.h.name}” (não realizado em ${worst.missed} de ${worst.n} dias). Defina quando e onde vai fazê-lo e uma versão mínima que caiba até num dia ruim.`;
  return `${att[0]} é a dimensão mais baixa (${Math.round(att[1])}%). Escolha um único hábito dessa área para priorizar na próxima semana.`;
}

/* ---------- metas ---------- */
export function goalProgress(g) {
  const ind = g.indicator || {}; const last = (g.entries || []).slice().sort((a, b) => a.date < b.date ? -1 : 1).at(-1);
  const base = +ind.baseline, target = +ind.target, cur = last ? +last.value : null;
  let pct = null;
  if (cur != null && isFinite(base) && isFinite(target) && target !== base) pct = clamp(100 * (cur - base) / (target - base), 0, 100);
  const left = daysBetween(today(), g.deadline);
  return { cur, pct, left, last };
}

/* ---------- CSV ---------- */
const csvq = v => { const s = String(v ?? ''); return /["\r\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => '﻿' + rows.map(r => r.map(csvq).join(';')).join('\r\n');
export function fmtValue(id, v) { if (v == null || v === '') return 'vazio'; const h = H(id); if (h?.type === 'hours') return v + 'h'; if (h?.type === 'scale5') return v + '/5'; if (h?.type === 'scale10') return v + '/10'; return { done: 'feito', partial: 'parcial', missed: 'não realizado', na: 'não se aplica' }[v] || v; }
export function csvDaily() {
  const rows = [['data', 'semana', 'area', 'habito', 'valor', 'observacao_do_dia', 'alteracoes_retroativas']];
  for (const d of Data.keys('days')) { const r = Data.get('days', d); for (const [id, v] of Object.entries(r.values || {})) { const h = H(id); rows.push([d, isoWeek(d), CATS[h?.cat] || '', h?.name || id, fmtValue(id, v), r.note || '', (r.edits || []).filter(e => e.h === id).length]); } if (!Object.keys(r.values || {}).length && r.note) rows.push([d, isoWeek(d), '', '', '', r.note, 0]); }
  return csv(rows);
}
export function csvIndicators() {
  const head = ['semana', 'periodo', 'dias_avaliados', 'dias_registrados', 'semana_completa'].concat(INDICATORS.filter(i => i[1] !== 'logged').map(i => i[0]));
  const rows = [head]; const r = v => v == null ? '' : String(Math.round(v * 10) / 10).replace('.', ',');
  for (const w of weeksWithData()) { const s = weekStats(w); if (!s.logged && !s.review) continue; const d = weekDays(w); rows.push([w, `${d[0]} a ${d[6]}`, s.elapsed, s.logged, s.complete ? 'sim' : 'não'].concat(INDICATORS.filter(i => i[1] !== 'logged').map(i => r(gv(s, i[1]))))); }
  return csv(rows);
}
