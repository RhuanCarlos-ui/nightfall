/* NIGHTFALL — interface. Lê e grava somente através de Data (db.js) e calcula através de analytics.js. */
import { Data, APP_VERSION, SCHEMA_VERSION, exportBackup, parseBackup, applyBackup, storageInfo, requestPersistence } from './db.js';
import * as A from './analytics.js';
const { ymd, parse, addDays, today, isoWeek, weekDays, shiftWeek, curWeek, daysBetween, CATS, H, habits, applicable, dayEval, weekStats, weekStatus, gv, escapeHTML: esc } = A;

/* ================= utilidades de interface ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => v == null ? null : (Math.round(v * 10) / 10).toLocaleString('pt-BR');
const pct = v => v == null ? '—' : Math.round(v) + '%';
const fWD = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const fLong = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const fFull = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fDT = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dS = s => { const d = parse(s); return `${d.getDate()} ${MES[d.getMonth()]}`; };
const wNum = w => +w.split('-W')[1];
const wRange = w => { const d = weekDays(w); return `${dS(d[0])} – ${dS(d[6])}`; };
const wLabel = w => `Semana ${wNum(w)}`;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
let toastT;
function toast(m) { $('#layer .toast')?.remove(); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = m; $('#layer').append(t); clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 3200); }
function modal(html) { closeModal(); const v = document.createElement('div'); v.className = 'veil'; v.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; v.addEventListener('click', e => { if (e.target === v) closeModal(); }); $('#layer').append(v); $('button,input,textarea', v)?.focus(); return v; }
function closeModal() { $('#layer .veil')?.remove(); }
function ask(title, text, ok = 'Confirmar') {
  return new Promise(res => {
    const v = modal(`<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p><div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-r="0">Cancelar</button><button class="btn pri" data-r="1">${esc(ok)}</button></div>`);
    v.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) { closeModal(); res(b.dataset.r === '1'); } });
  });
}
async function saveFile(name, text, mime) {
  const b = new Blob([text], { type: mime }); const a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Arquivo gerado: ' + name);
}
const settings = () => Data.kv('settings') || {};
const reminders = () => ({ dailyOn: false, dailyTime: '21:00', weeklyOn: false, weeklyDay: 0, weeklyTime: '19:00', ...(settings().reminders || {}) });
function saveSettings(patch) { return Data.update('kv', 'settings', s => { s = s || {}; for (const [k, v] of Object.entries(patch)) s[k] = { ...(s[k] || {}), ...v }; return s; }); }

/* ================= navegação ================= */
const ROUTES = { command: rCommand, diario: rDaily, debrief: rDebrief, inteligencia: rIntel, evolucao: rEvolution, codigo: rCode, configuracoes: rSettings };
const ui = { route: 'command', day: null, revW: null, repW: null, cmpA: null, cmpB: null, equiv: true, range: 8, newGoal: false };
function go(r, { scroll = true, hash = true } = {}) {
  if (!ROUTES[r]) r = 'command';
  ui.route = r;
  $$('[data-go]').forEach(b => b.setAttribute('aria-current', b.dataset.go === r ? 'page' : 'false'));
  if (hash && location.hash !== '#' + r) history.replaceState(null, '', '#' + r);
  render(); if (scroll) window.scrollTo(0, 0);
}
function render() {
  const m = $('#main'); const y = window.scrollY;
  m.innerHTML = `<div class="view">${ROUTES[ui.route]()}</div>`;
  drawCharts();
  return y;
}
function rerender() { const y = window.scrollY; render(); $('#main .view')?.style.setProperty('animation', 'none'); window.scrollTo(0, y); }
function setSave() {
  const t = Data.error ? 'Erro ao salvar' : Data.busy() ? 'Salvando…' : 'Salvo neste aparelho';
  for (const el of [$('#savest'), $('#sideSave')]) { if (!el) continue; el.textContent = t; el.classList.toggle('err', !!Data.error); }
}

/* ================= 01 COMMAND CENTER ================= */
function ring(v) {
  const r = 80, c = 2 * Math.PI * r, f = v == null ? 0 : clamp(v, 0, 100) / 100;
  return `<div class="ring"><svg viewBox="0 0 184 184"><circle cx="92" cy="92" r="${r}" stroke="#1d2126" stroke-width="10" fill="none"/><circle class="v" cx="92" cy="92" r="${r}" stroke="var(--gold)" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="${c * f} ${c}"/></svg><div class="val"><b>${v == null ? '—' : v}</b><span>consistência · 0–100</span></div></div>`;
}
const meter = (l, v, extra = '', main = false) => `<div class="meter${main ? ' main' : ''}"><div class="mh"><span>${l}</span><span>${v == null ? 'sem registros' : Math.round(v) + '%'}${extra}</span></div><div class="bar"><i style="width:${v == null ? 0 : clamp(v, 0, 100)}%"></i></div></div>`;
function greeting() { const h = new Date().getHours(); return h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
function latestPriorities() {
  for (const w of Data.keys('reviews').reverse()) { if (w > curWeek()) continue; const p = (Data.get('reviews', w).priorities || []).filter(x => x && x.trim()); if (p.length) return { w, p }; }
  return null;
}
function rCommand() {
  const w = curWeek(), t = today(), s = weekStats(w), st = weekStatus(w), td = dayEval(t);
  const rep = A.weeklyReport(w); const dow = new Date().getDay();
  const alerts = [];
  if (!td.logged) alerts.push(`<div class="alert"><p><b>Hoje ainda não foi registrado.</b> Cerca de dois minutos.</p><button class="btn pri" data-act="goToday">Abrir Daily Log</button></div>`);
  const rv = Data.get('reviews', w), lw = shiftWeek(w, -1), lrv = Data.get('reviews', lw);
  if ((dow === 0 || dow === 6) && rv?.status !== 'done') alerts.push(`<div class="alert"><p><b>Weekly Debrief pendente.</b> ${rv ? 'Você já começou — continue de onde parou.' : 'Responda o que fizer sentido e conclua depois, se precisar.'}</p><button class="btn" data-act="openRev" data-w="${w}">Abrir debrief</button></div>`);
  const meta = Data.kv('meta') || {}, nDays = Data.cache.days.size, sinceBk = meta.lastBackup ? daysBetween(ymd(new Date(meta.lastBackup)), t) : null;
  if (nDays >= 7 && (sinceBk == null || sinceBk >= 14)) alerts.push(`<div class="alert"><p><b>${sinceBk == null ? 'Você ainda não tem backup.' : `Último backup há ${sinceBk} dias.`}</b> Seus dados existem só neste aparelho.</p><button class="btn" data-go="configuracoes" data-sec="backup">Fazer backup</button></div>`);
  if (dow >= 1 && dow <= 2 && lrv?.status !== 'done' && weekStats(lw).logged) alerts.push(`<div class="alert"><p><b>O debrief da semana passada não foi concluído.</b></p><button class="btn" data-act="openRev" data-w="${lw}">Revisar ${wLabel(lw)}</button></div>`);
  const strip = s.allDays.map(d => { const e = d <= t ? dayEval(d) : null; const sc = e?.logged ? Math.round(e.score * 100) : null;
    return `<div class="${d > t ? 'fut' : ''}${d === t ? ' today' : ''}" style="${sc != null ? `background:rgba(184,154,94,${.06 + sc / 100 * .32});border-color:transparent` : ''}" title="${esc(fLong.format(parse(d)))}"><span>${esc(fWD.format(parse(d)).replace('.', ''))}</span><b>${sc == null ? (d > t ? '' : '—') : sc}</b></div>`; }).join('');
  const goals = Data.all('goals').filter(g => g.status === 'active').sort((a, b) => a.deadline < b.deadline ? -1 : 1);
  const pri = latestPriorities(), cm = Data.get('commitments', w);
  const li = a => a.length ? `<ul class="list">${a.map(([x, y]) => `<li>${esc(x)}<small>${esc(y)}</small></li>`).join('')}</ul>` : '';
  return `
  <div class="cc-head"><div><p class="eyebrow">01 · COMMAND CENTER</p><h1>${greeting()}.</h1><p class="muted" style="margin:0">${esc(cap(fFull.format(new Date())))} · ${wLabel(w)}, dia ${s.elapsed} de 7</p></div></div>
  ${alerts.join('')}
  <div class="card"><div class="hero">
    <div>${ring(s.score)}
      <div class="status"><span class="lbl">WEEKLY STATUS</span><span class="st-badge st-${st.key}">${st.label}</span><span class="small faint">${esc(st.text)}<br>${esc(st.base)}</span></div></div>
    <div>
      ${meter('Consistência', s.consist, s.logged ? ` · ${s.logged}/${s.elapsed} dias` : '', true)}
      ${meter('Saúde', s.health)}${meter('Disciplina', s.discipline)}${meter('Desenvolvimento pessoal', s.dev)}${meter('Desempenho profissional', s.pro)}
      ${s.smallSample && s.logged ? `<p class="small" style="color:var(--steel)">Amostra pequena: ${plural(s.logged, 'dia registrado', 'dias registrados')}. Os números ainda oscilam muito.</p>` : ''}
      <p class="small faint" style="margin:0">Mede a execução registrada dos seus hábitos — não o seu valor como pessoa. Leia junto com o debrief.</p>
    </div></div>
    <div class="strip" aria-label="Execução por dia">${strip}</div>
    ${!s.logged ? '<p class="empty" style="margin-top:12px">Nenhum dia registrado nesta semana. A pontuação aparece após o primeiro registro — nada é estimado.</p>' : ''}
  </div>
  <div class="card"><div class="row" style="margin-bottom:6px"><h2 style="margin:0;flex:1">Progresso das metas</h2><button class="btn sm ghost" data-go="evolucao">Evolution</button></div>
    ${goals.length ? goals.slice(0, 4).map(g => { const p = A.goalProgress(g); return `<div class="goalmini"><div class="mh"><span>${esc(g.title)}</span><span class="muted">${p.pct == null ? 'sem medição' : Math.round(p.pct) + '%'} · ${p.left >= 0 ? `${p.left}d restantes` : `vencida há ${-p.left}d`}</span></div><div class="meter main" style="margin:0"><div class="bar"><i style="width:${p.pct || 0}%"></i></div></div></div>`; }).join('') : '<p class="empty">Nenhuma meta ativa. Crie metas de 30, 60 ou 90 dias no módulo Evolution.</p>'}
  </div>
  <div class="grid2">
    <div class="card"><h2>Principais conquistas</h2>${li(rep.wins) || '<p class="empty">Ainda sem conquistas registradas nesta semana: aparecem a partir do debrief ou de hábitos cumpridos em 80% dos dias (mínimo de 3 registros).</p>'}</div>
    <div class="card"><h2>Principais dificuldades</h2>${li(rep.fails) || '<p class="empty">Sem dificuldades registradas: aparecem a partir do debrief ou de hábitos não realizados 2 vezes ou mais.</p>'}</div>
  </div>
  <div class="card"><h2>Próxima prioridade</h2>
    ${pri ? `<ul class="list">${pri.p.map((x, i) => `<li>${i + 1}. ${esc(x)}</li>`).join('')}</ul><p class="small faint" style="margin:8px 0 0">Definidas no Weekly Debrief da ${wLabel(pri.w)}.</p>` : '<p class="empty">Defina três prioridades em NEXT MISSION, no Weekly Debrief.</p>'}
    ${cm?.text ? `<div class="note" style="margin-top:12px"><b>Compromisso da semana:</b> ${esc(cm.text)}</div>` : ''}
  </div>`;
}

/* ================= 02 DAILY LOG ================= */
const ST = { done: 'Feito', partial: 'Parcial', missed: 'Não', na: 'N/A' };
function rDaily() {
  const d = ui.day || today(), t = today(), e = dayEval(d), rec = Data.get('days', d), closed = d < t;
  const hs = applicable(d).filter(h => !h.archivedAt || rec?.values?.[h.id] != null);
  const ctl = h => {
    const v = rec?.values?.[h.id];
    if (h.type === 'hours') return `<div class="step"><button class="btn" data-act="hrs" data-id="${h.id}" data-n="-0.5" aria-label="Menos meia hora">−</button><input type="number" inputmode="decimal" step="0.5" min="0" max="24" value="${v ?? ''}" placeholder="horas" data-hours="${h.id}" aria-label="${esc(h.name)}"><button class="btn" data-act="hrs" data-id="${h.id}" data-n="0.5" aria-label="Mais meia hora">+</button><span class="rule">meta ${A.scoreCfg().sleepTarget}h</span></div>`;
    if (h.type === 'scale5' || h.type === 'scale10') { const n = h.type === 'scale5' ? 5 : 10; return `<div class="seg s${n}" role="group" aria-label="${esc(h.name)}">${Array.from({ length: n }, (_, i) => i + 1).map(k => `<button data-act="set" data-id="${h.id}" data-v="${k}" aria-pressed="${+v === k}">${k}</button>`).join('')}</div>`; }
    return `<div class="seg" role="group" aria-label="${esc(h.name)}">${Object.entries(ST).map(([k, l]) => `<button class="${k[0]}" data-act="set" data-id="${h.id}" data-v="${k}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>`;
  };
  const edits = rec?.edits || [];
  return `
  <p class="eyebrow">02 · DAILY LOG</p>
  <div class="daybar"><button class="iconbtn" data-act="day" data-n="-1" aria-label="Dia anterior">‹</button>
   <div class="lbl"><b>${d === t ? 'Hoje' : esc(cap(fLong.format(parse(d))))}</b><span>${d === t ? esc(cap(fLong.format(parse(d)))) : wLabel(isoWeek(d))}</span></div>
   <button class="iconbtn" data-act="day" data-n="1" aria-label="Próximo dia" ${d >= t ? 'disabled' : ''}>›</button></div>
  <div class="row" style="justify-content:center;margin-bottom:8px">${d !== t ? '<button class="btn sm ghost" data-act="dayToday">Voltar para hoje</button>' : ''}<button class="btn sm ghost" data-act="openPicker">Escolher data</button><input type="date" id="dayPicker" data-act="pickDay" max="${t}" value="${d}" class="vh" aria-label="Escolher data" tabindex="-1"></div>
  <div class="prog"><span>${e.answered + e.na} de ${hs.length} respondidos</span><span>Execução do dia: ${e.score == null ? '—' : Math.round(e.score * 100) + '%'}</span></div>
  ${closed ? '<div class="note">Dia encerrado: correções são permitidas e ficam no histórico do dia. Itens deixados em branco contam como “sem registro”, não como falha.</div>' : ''}
  ${Object.keys(CATS).map(c => [c, hs.filter(h => h.cat === c)]).filter(([, l]) => l.length).map(([c, l]) => `<section class="card cat"><h2>${CATS[c]}<span>${(() => { const x = e.cats[c]; return x[1] ? Math.round(100 * x[0] / x[1]) + '%' : ''; })()}</span></h2>
   ${l.map(h => `<div class="hab"><div class="nm">${esc(h.name)}${h.custom ? '<small>personalizado</small>' : ''}${h.archivedAt ? '<small>arquivado</small>' : ''}</div>${ctl(h)}</div>`).join('')}</section>`).join('')}
  <section class="card"><label class="f" style="margin:0"><span style="color:var(--ink);font-weight:650;font-size:16px">Observações do dia</span><textarea data-note rows="3" maxlength="2000" placeholder="Contexto, imprevistos, o que funcionou.">${esc(rec?.note || '')}</textarea></label></section>
  ${edits.length ? `<details class="blk"><summary><b>Histórico de alterações</b><span>${edits.length}</span></summary><div class="in"><ul class="list">${edits.slice().reverse().map(x => `<li>${esc(H(x.h)?.name || x.h)}: ${esc(A.fmtValue(x.h, x.from))} → ${esc(A.fmtValue(x.h, x.to))}<small>${fDT.format(new Date(x.at))}</small></li>`).join('')}</ul></div></details>` : ''}
  <p class="small faint">Para criar, renomear ou arquivar hábitos: <a href="#configuracoes" data-go="configuracoes" data-sec="habitos">Configurações → Hábitos</a>.</p>`;
}
function setVal(id, v) {
  const d = ui.day || today(), closed = d < today(), at = Date.now();
  const p = Data.update('days', d, rec => {
    rec = rec || { date: d, values: {}, note: '', edits: [], createdAt: at };
    rec.values = rec.values || {}; rec.edits = rec.edits || [];
    const old = rec.values[id];
    if (String(old ?? '') === String(v ?? '')) return null;            // nada mudou
    if (v == null || v === '') delete rec.values[id]; else rec.values[id] = v;
    if (closed && old != null) { rec.edits.push({ at, h: id, from: old, to: v ?? null }); if (rec.edits.length > 300) rec.edits = rec.edits.slice(-300); }
    return rec;
  });
  rerender();
  p.catch(() => { toast('Não foi possível salvar. Tente de novo.'); rerender(); });
}

/* ================= 03 WEEKLY DEBRIEF ================= */
const BLOCKS = [
  { id: 'perf', t: 'PERFORMANCE', q: [['p1', 'Qual foi minha maior conquista?'], ['p2', 'Qual resultado concreto consegui?'], ['p3', 'Onde fui produtivo?'], ['p4', 'Onde desperdicei tempo?'], ['p5', 'O que poderia ter feito melhor?']], r: [['prod', 'Produtividade da semana']] },
  { id: 'health', t: 'HEALTH', q: [['h1', 'Como foi meu sono?'], ['h2', 'Como foi minha frequência de treino?'], ['h3', 'Como estava minha energia?'], ['h4', 'Cuidei da minha alimentação?'], ['h5', 'Qual hábito prejudicou minha saúde?']], r: [['sleep', 'Sono'], ['energy', 'Energia']] },
  { id: 'intel', t: 'INTELLIGENCE', q: [['i1', 'O que aprendi?'], ['i2', 'Ampliei meu repertório?'], ['i3', 'Melhorei minha comunicação?'], ['i4', 'Como lidei com situações difíceis?'], ['i5', 'Desenvolvi alguma habilidade?']], r: [['comm', 'Comunicação']] },
  { id: 'honest', t: 'HONEST REVIEW', q: [['r1', 'Onde estou me enganando?'], ['r2', 'Qual foi minha maior falha?'], ['r3', 'Que comportamento estou repetindo?'], ['r4', 'O que estou evitando enfrentar?'], ['r5', 'Qual decisão ruim não posso repetir?']], r: [['disc', 'Disciplina da semana']] },
  { id: 'next', t: 'NEXT MISSION', q: [['n1', 'Quais são minhas três prioridades?'], ['n2', 'O que preciso abandonar?'], ['n3', 'Qual hábito preciso melhorar?'], ['n4', 'Qual será meu maior desafio?'], ['n5', 'Como vou medir meu progresso?']], r: [] },
];
const hasA = (rv, id) => !!rv && (id === 'n1' ? (rv.priorities || []).some(x => x && x.trim()) : !!String(rv.answers?.[id] || '').trim());
const countA = rv => BLOCKS.reduce((s, b) => s + b.q.filter(q => hasA(rv, q[0])).length, 0);
function blockFacts(id, s) {
  if (!s.logged) return '';
  const f = { perf: `Execução ${pct(s.exec)} · desempenho profissional ${pct(s.pro)}`, health: `Sono médio ${s.sleep == null ? '—' : r1(s.sleep) + 'h'} · treinos ${s.workouts ?? '—'} · energia média ${s.energy == null ? '—' : r1(s.energy) + '/10'}`, intel: `Desenvolvimento ${pct(s.dev)} · leitura/estudo em ${s.study ?? '—'} dia(s)`, honest: `Disciplina ${pct(s.discipline)} · ${plural(s.missed, 'hábito não realizado', 'hábitos não realizados')}` }[id];
  return f ? `<p class="small" style="color:var(--steel);margin:0 0 6px">Seus registros: ${f}</p>` : '';
}
function rDebrief() {
  const w = ui.revW || curWeek(), rv = Data.get('reviews', w) || {}, s = weekStats(w), n = countA(rv), R = rv.ratings || {}, P = rv.priorities || ['', '', ''];
  const others = Data.keys('reviews').filter(x => x !== w).reverse();
  const rate = (k, l) => `<div class="ratel">${l} <span class="faint">· 1 a 10, opcional</span></div><div class="seg s10" data-rate="${k}">${Array.from({ length: 10 }, (_, i) => i + 1).map(v => `<button data-act="rate" data-k="${k}" data-v="${v}" aria-pressed="${R[k] === v}">${v}</button>`).join('')}</div>`;
  return `
  <p class="eyebrow">03 · WEEKLY DEBRIEF</p>
  <div class="weekbar"><button class="iconbtn" data-act="revW" data-n="-1" aria-label="Semana anterior">‹</button><div class="lbl">${wLabel(w)}<small>${wRange(w)}${w === curWeek() ? ' · em andamento' : ''}</small></div><button class="iconbtn" data-act="revW" data-n="1" aria-label="Próxima semana" ${w >= curWeek() ? 'disabled' : ''}>›</button></div>
  <div class="row" style="margin-bottom:12px"><span class="pill ${rv.status === 'done' ? 'gold' : ''}" id="revStatus">${rv.status === 'done' ? 'Concluído' : n ? 'Rascunho salvo' : 'Não iniciado'}</span><span class="small muted" id="revCount">${n} de 25 respondidas</span><span class="spacer"></span>
   ${rv.status === 'done' ? '<button class="btn sm" data-act="revReopen">Reabrir</button>' : `<button class="btn sm pri" data-act="revDone" ${n ? '' : 'disabled'}>Concluir debrief</button>`}</div>
  <p class="sub">Responda o que fizer sentido. O rascunho é salvo enquanto você escreve; dá para concluir depois.</p>
  ${BLOCKS.map((b, i) => `<details class="blk" ${i === 0 || b.q.some(q => hasA(rv, q[0])) ? 'open' : ''}><summary><b>${b.t}</b><span data-bc="${b.id}">${b.q.filter(q => hasA(rv, q[0])).length}/5</span></summary><div class="in">
    ${blockFacts(b.id, s)}
    ${b.q.map(([id, t]) => `<div class="q"><div class="qt">${t}</div>${id === 'n1' ? [0, 1, 2].map(k => `<input type="text" data-pri="${k}" value="${esc(P[k] || '')}" placeholder="Prioridade ${k + 1}" maxlength="200" style="margin-bottom:6px">`).join('') : `<textarea data-q="${id}" rows="3">${esc(rv.answers?.[id] || '')}</textarea>`}</div>`).join('')}
    ${b.r.map(([k, l]) => rate(k, l)).join('')}
  </div></details>`).join('')}
  ${rv.legacy?.length ? `<details class="blk"><summary><b>RESPOSTAS DA VERSÃO ANTERIOR</b><span>${rv.legacy.length}</span></summary><div class="in"><p class="small faint">Perguntas do PROTOCOL 01 sem equivalente no NIGHTFALL. Mantidas sem alteração.</p><ul class="list">${rv.legacy.map(x => `<li>${esc(x.a)}<small>${esc(x.q)}</small></li>`).join('')}</ul></div></details>` : ''}
  <div class="card"><h2>Histórico de debriefs</h2>${others.length ? `<ul class="list">${others.map(x => { const r = Data.get('reviews', x); return `<li class="row"><span style="flex:1">${wLabel(x)} <small style="display:inline">· ${wRange(x)} · ${countA(r)}/25</small></span><span class="pill ${r.status === 'done' ? 'gold' : ''}">${r.status === 'done' ? 'Concluído' : 'Rascunho'}</span><button class="btn sm" data-act="openRev" data-w="${x}">Abrir</button></li>`; }).join('')}</ul>` : '<p class="empty">Nenhum outro debrief ainda.</p>'}</div>`;
}
function editReview(patch) {
  const w = ui.revW || curWeek();
  Data.draft('reviews', w, patch, { week: w, answers: {}, ratings: {}, priorities: ['', '', ''], status: 'draft', createdAt: Date.now() });
  const rv = Data.get('reviews', w), n = countA(rv);
  $('#revCount') && ($('#revCount').textContent = `${n} de 25 respondidas`);
  if (rv.status !== 'done' && $('#revStatus')) $('#revStatus').textContent = n ? 'Rascunho salvo' : 'Não iniciado';
  const b = $('[data-act=revDone]'); if (b) b.disabled = !n;
  BLOCKS.forEach(bl => { const el = $(`[data-bc="${bl.id}"]`); if (el) el.textContent = bl.q.filter(q => hasA(rv, q[0])).length + '/5'; });
}

/* ================= 04 INTELLIGENCE CENTER ================= */
const fv = (v, u) => v == null ? '—' : u === '%' ? Math.round(v) + '%' : u === 'h' ? r1(v) + 'h' : u === '/5' ? r1(v) + '/5' : u === '/10' ? r1(v) + '/10' : u === 'd' ? plural(v, 'dia', 'dias') : String(Math.round(v * 10) / 10);
const fd = (d, u) => d == null ? '—' : (d > 0 ? '+' : '') + (u === 'h' || u === '/5' || u === '/10' ? r1(d) : Math.round(d));
function weekOptions(sel) { const s = new Set(A.weeksWithData()); s.add(sel); return [...s].sort().reverse().map(w => `<option value="${w}" ${w === sel ? 'selected' : ''}>S${wNum(w)} · ${wRange(w)}${w.slice(0, 4) !== String(new Date().getFullYear()) ? ' ' + w.slice(0, 4) : ''}${w === curWeek() ? ' · atual' : ''}</option>`).join(''); }
function rIntel() {
  const W = ui.repW || curWeek(), rep = A.weeklyReport(W), s = rep.s;
  const B = ui.cmpB || curWeek(), Aw = ui.cmpA || shiftWeek(B, -1), c = A.compareWeeks(Aw, B, ui.equiv);
  const pat = A.patterns();
  const li = a => a.length ? `<ul class="list">${a.map(([x, y]) => `<li>${esc(x)}<small>${esc(y)}</small></li>`).join('')}</ul>` : '';
  const ln = a => a.length ? `<ul class="list">${a.map(r => `<li>${r.label}<small>${fv(r.a, r.u)} → ${fv(r.b, r.u)}</small></li>`).join('')}</ul>` : '<p class="empty">Nenhum indicador.</p>';
  const summary = s.logged ? `${plural(s.logged, 'dia registrado', 'dias registrados')} de ${s.elapsed}${s.complete ? '' : ' (semana em andamento)'}. Execução ${pct(s.exec)}, consistência ${pct(s.consist)}. Sono médio ${s.sleep == null ? 'sem registro' : r1(s.sleep) + 'h'}, ${s.workouts == null ? 'treino sem registro' : plural(s.workouts, 'treino', 'treinos')}, energia média ${s.energy == null ? 'sem registro' : r1(s.energy) + '/10'}. Status: ${rep.st.label.toLowerCase()}${rep.st.key !== 'insuf' ? ' (' + rep.st.text.replace(/\.$/, '') + ')' : ''}.` : '';
  return `
  <p class="eyebrow">04 · INTELLIGENCE CENTER</p><h1>Análise dos seus registros</h1>
  <p class="sub">Calculado neste aparelho, só com o que você registrou. Correlação não é causa.</p>
  <section class="card rep">
   <div class="row" style="align-items:flex-end;margin-bottom:6px"><div style="flex:1 1 220px"><h2 style="margin:0">WEEKLY INTELLIGENCE REPORT</h2></div>
    <label class="f" style="margin:0;flex:1 1 240px"><span class="small">Semana</span><select data-sel="repW">${weekOptions(W)}</select></label></div>
   ${!s.complete && s.elapsed ? `<div class="warn" style="margin-top:10px"><b>Semana incompleta</b> (${s.elapsed} de 7 dias). O relatório muda até domingo.</div>` : ''}
   ${!s.logged ? '<p class="empty" style="margin-top:10px">Sem registros nesta semana. O relatório precisa de pelo menos um dia no Daily Log.</p>' : `
   <h3>1 · Resumo da semana</h3><p>${esc(summary)}${s.smallSample ? ' <span style="color:var(--steel)">Amostra pequena.</span>' : ''}</p>
   <div class="two"><div><h3>2 · Três conquistas</h3>${li(rep.wins) || '<p class="empty">Nenhuma conquista identificável ainda (debrief em branco e nenhum hábito ≥ 80% com 3+ registros).</p>'}${rep.wins.length && rep.wins.length < 3 ? `<p class="small faint">Só ${rep.wins.length} com base nos dados — nada foi inventado para completar.</p>` : ''}</div>
   <div><h3>3 · Três falhas</h3>${li(rep.fails) || '<p class="empty">Nenhuma falha identificável ainda.</p>'}${rep.fails.length && rep.fails.length < 3 ? `<p class="small faint">Só ${rep.fails.length} com base nos dados.</p>` : ''}</div></div>
   <div class="two"><div><h3>4 · Melhor indicador</h3><p>${rep.best ? `<b>${rep.best[0]}</b> — ${Math.round(rep.best[1])}%` : '<span class="faint">Precisa de pelo menos duas dimensões com registro.</span>'}</p></div>
   <div><h3>5 · Indicador que exige atenção</h3><p>${rep.attention ? `<b>${rep.attention[0]}</b> — ${Math.round(rep.attention[1])}%` : '<span class="faint">Precisa de pelo menos duas dimensões com registro.</span>'}</p></div></div>
   <h3>6 · Padrões identificados</h3>${pat.out.length ? `<ul class="list">${pat.out.map(x => `<li>${x}</li>`).join('')}</ul>` : '<p class="empty">Ainda não há dados suficientes para padrões (veja abaixo o que falta).</p>'}
   <h3>7 · Recomendação prática</h3>${rep.rec ? `<div class="recbox">${esc(rep.rec)}<p class="small faint" style="margin:6px 0 0">Gerada por regra local a partir dos seus registros.</p></div>` : '<p class="empty">Sem base suficiente para uma recomendação.</p>'}`}
  </section>
  <section class="card"><h2>Indicadores da ${wLabel(W)}</h2><div class="kv">
   <div><b>${s.sleep == null ? '—' : r1(s.sleep) + 'h'}</b><span>sono médio${s.sleepN ? ` · ${s.sleepN} noites` : ''}</span></div>
   <div><b>${s.workouts ?? '—'}</b><span>treinos${s.workoutsP ? ` · +${s.workoutsP} parcial` : ''}</span></div>
   <div><b>${pct(s.consist)}</b><span>consistência</span></div>
   <div><b>${s.energy == null ? '—' : r1(s.energy)}</b><span>energia média /10</span></div>
   <div><b>${pct(s.pro)}</b><span>produtividade (hábitos prof.)${s.ratings.prod ? ` · nota ${s.ratings.prod}` : ''}</span></div>
   <div><b>${pct(s.discipline)}</b><span>disciplina${s.ratings.disc ? ` · nota ${s.ratings.disc}` : ''}</span></div>
  </div></section>
  <section class="card"><h2>Comparação entre semanas</h2>
   <div class="fgrid"><label class="f"><span>Semana base</span><select data-sel="cmpA">${weekOptions(Aw)}</select></label><label class="f"><span>Comparar com</span><select data-sel="cmpB">${weekOptions(B)}</select></label></div>
   <label class="switch"><input type="checkbox" data-sel="equiv" ${ui.equiv ? 'checked' : ''}> Comparar períodos equivalentes (mesmos dias da semana)</label>
   ${c.partial ? `<div class="warn"><b>Comparando os ${c.n} primeiros dias</b> de cada semana, porque ${[Aw, B].includes(curWeek()) ? 'a semana atual ainda está incompleta' : 'uma das semanas está incompleta'}.</div>` : (!ui.equiv && [Aw, B].includes(curWeek()) ? '<div class="warn"><b>Atenção:</b> a semana atual está incompleta; contagens como treinos e dias registrados ainda vão subir.</div>' : '')}
   <div class="scroll"><table class="cmp"><thead><tr><th>Indicador</th><th>${wLabel(Aw)}</th><th>${wLabel(B)}</th><th>Δ</th></tr></thead><tbody>
    ${c.rows.map(r => `<tr><td>${r.label}</td><td>${fv(r.a, r.u)}</td><td>${fv(r.b, r.u)}</td><td class="${r.cls}">${r.d == null ? '—' : r.cls ? fd(r.d, r.u) : '='}</td></tr>`).join('')}</tbody></table></div>
   ${c.none.length ? `<p class="small faint" style="margin-top:10px">Sem dados em uma das semanas: ${c.none.join(', ')}.</p>` : ''}
  </section>
  <div class="grid2"><div class="card"><h2>Melhoraram</h2>${ln(c.better)}</div><div class="card"><h2>Pioraram</h2>${ln(c.worse)}</div></div>
  <div class="card"><h2>Estagnados</h2>${ln(c.same)}</div>
  ${pat.missing.length ? `<details class="blk"><summary><b>O QUE FALTA PARA MAIS ANÁLISES</b><span>${pat.missing.length}</span></summary><div class="in"><ul class="list">${pat.missing.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></details>` : ''}`;
}

/* ================= 05 EVOLUTION TRACKER ================= */
const charts = [];
function chartCard(title, series, o = {}) {
  const n = ui.range, end = curWeek(), ws = []; for (let i = n - 1; i >= 0; i--) ws.push(shiftWeek(end, -i));
  const st = ws.map(w => weekStats(w));
  const ch = { id: 'c' + charts.length, o, labels: ws.map(wNum), partialLast: !st.at(-1).complete, series: series.map(([k, c, l, mul]) => ({ c, l, vals: st.map(s => { const v = gv(s, k); return v == null ? null : v * (mul || 1); }) })) };
  const any = ch.series.some(s => s.vals.some(v => v != null));
  if (any) charts.push(ch);
  return `<div class="card"><h3>${title}</h3>${any ? `<div class="fig" id="${ch.id}" role="img" aria-label="${esc(title)}"></div>${series.length > 1 ? `<div class="legend">${series.map(([, c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')}</div>` : ''}` : `<p class="empty">Sem registros nas últimas ${n} semanas.</p>`}</div>`;
}
let ro = null;
function drawCharts() {
  ro?.disconnect(); if (!charts.length) return;
  const list = charts.splice(0);
  ro = new ResizeObserver(es => es.forEach(en => { const c = list.find(x => x.id === en.target.id); c && drawChart(en.target, c); }));
  list.forEach(c => { const el = document.getElementById(c.id); if (el) ro.observe(el); });
}
function drawChart(el, c) {
  const W = el.clientWidth, Hh = el.clientHeight; if (!W) return;
  const pl = 30, pr = 16, pt = 10, pb = 22, iw = W - pl - pr, ih = Hh - pt - pb, n = c.labels.length, max = c.o.max || 100;
  const x = i => pl + (c.o.bars ? (i + .5) * iw / n : n === 1 ? iw / 2 : i * iw / (n - 1)), y = v => pt + ih - (clamp(v, 0, max) / max) * ih;
  let s = '';
  [0, .5, 1].forEach(f => { const v = max * f; s += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#23272d"/><text x="${pl - 6}" y="${y(v) + 4}" fill="#68707a" font-size="11" text-anchor="end">${Math.round(v)}</text>`; });
  const step = n <= 4 ? 1 : W < 420 ? Math.ceil(n / 4) : 2;
  c.labels.forEach((l, i) => { if ((n - 1 - i) % step === 0) s += `<text x="${x(i)}" y="${Hh - 5}" fill="#68707a" font-size="11" text-anchor="${i === n - 1 && !c.o.bars && n > 1 ? 'end' : 'middle'}">S${l}${i === n - 1 && c.partialLast ? '*' : ''}</text>`; });
  for (const se of c.series) {
    if (c.o.bars) { const bw = Math.max(4, iw / n * .55); se.vals.forEach((v, i) => { if (v != null) s += `<rect x="${x(i) - bw / 2}" y="${y(v)}" width="${bw}" height="${Math.max(1, pt + ih - y(v))}" rx="3" fill="${se.c}" ${i === n - 1 && c.partialLast ? 'fill-opacity=".45"' : ''}><title>S${c.labels[i]}: ${v}</title></rect>`; }); continue; }
    let d = '', pen = false;
    se.vals.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; });
    s += `<path d="${d}" fill="none" stroke="${se.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    se.vals.forEach((v, i) => { if (v == null) return; const last = i === n - 1 && c.partialLast; s += `<circle cx="${x(i)}" cy="${y(v)}" r="3.4" fill="${last ? '#07080a' : se.c}" stroke="${se.c}" stroke-width="1.6"><title>S${c.labels[i]}: ${Math.round(v * 10) / 10}${last ? ' (semana incompleta)' : ''}</title></circle>`; });
  }
  el.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}">${s}</svg>`;
}
function goalCard(g) {
  const p = A.goalProgress(g), ind = g.indicator || {}, u = ind.unit ? ' ' + esc(ind.unit) : '';
  const entries = (g.entries || []).slice().sort((a, b) => a.date < b.date ? 1 : -1);
  const active = g.status === 'active';
  return `<section class="card goal" data-goal="${g.id}">
   <div class="top"><h2>${esc(g.title)}</h2><span class="pill gold">${g.cycle} dias</span><span class="pill ${g.status === 'done' ? 'gold' : g.status === 'archived' ? '' : 'steel'}">${{ active: 'Ativa', done: 'Concluída', archived: 'Arquivada' }[g.status]}</span></div>
   <p class="small muted" style="margin:6px 0 0">${esc(ind.name || 'Indicador')}: início ${esc(ind.baseline)}${u} → meta ${esc(ind.target)}${u}${p.cur != null ? ` · atual <b style="color:var(--ink)">${esc(p.cur)}${u}</b>` : ''}</p>
   <div class="bar"><i style="width:${p.pct || 0}%"></i></div>
   <div class="meta"><span>${p.pct == null ? 'Sem progresso registrado' : Math.round(p.pct) + '% do caminho'}</span><span>${dS(g.start)} → ${dS(g.deadline)} · ${g.status === 'done' ? 'concluída em ' + fDT.format(new Date(g.completedAt)).slice(0, 8) : p.left >= 0 ? `${p.left} dia(s) restantes` : `prazo vencido há ${-p.left} dia(s)`}</span></div>
   ${active ? `<form data-form="progress"><input type="date" name="date" value="${today()}" max="${today()}" aria-label="Data" required><input type="number" step="any" name="value" placeholder="Valor${u}" aria-label="Valor" required inputmode="decimal"><input type="text" name="note" placeholder="Observação (opcional)" maxlength="200" class="full"><button class="btn pri full" type="submit">Registrar progresso</button></form>` : ''}
   <details style="margin-top:10px"><summary class="small muted" style="cursor:pointer;min-height:36px;display:flex;align-items:center">Histórico (${entries.length}) e ajustes</summary>
    ${entries.length ? `<ul class="list" style="margin:6px 0 12px">${entries.map(e => `<li>${esc(e.value)}${u}<small>${dS(e.date)}${e.note ? ' · ' + esc(e.note) : ''}</small></li>`).join('')}</ul>` : '<p class="empty" style="margin:6px 0 12px">Nenhuma medição ainda.</p>'}
    ${active ? `<form data-form="adjust" class="fgrid" style="display:grid"><label class="f"><span>Prazo</span><input type="date" name="deadline" value="${g.deadline}" required></label><label class="f"><span>Meta</span><input type="number" step="any" name="target" value="${esc(ind.target)}" required></label><div class="row full"><button class="btn sm" type="submit">Salvar ajustes</button><span class="spacer"></span><button class="btn sm" type="button" data-act="goalDone" data-id="${g.id}">Marcar como concluída</button><button class="btn sm ghost" type="button" data-act="goalArchive" data-id="${g.id}">Arquivar</button></div></form>` : `<button class="btn sm" data-act="goalReopen" data-id="${g.id}">Reativar</button>`}
   </details></section>`;
}
function rEvolution() {
  const goals = Data.all('goals'), act = goals.filter(g => g.status === 'active').sort((a, b) => a.deadline < b.deadline ? -1 : 1), hist = goals.filter(g => g.status !== 'active').sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const cw = weekStats(curWeek());
  return `
  <p class="eyebrow">05 · EVOLUTION TRACKER</p><h1>Metas e evolução</h1>
  <p class="sub">Ciclos de 30, 60 e 90 dias com um indicador mensurável.</p>
  <div class="row" style="margin-bottom:14px"><h2 style="margin:0;flex:1">Metas ativas</h2><button class="btn ${ui.newGoal ? '' : 'pri'}" data-act="newGoal">${ui.newGoal ? 'Fechar' : 'Nova meta'}</button></div>
  ${ui.newGoal ? `<section class="card"><form data-form="goal" class="fgrid">
    <label class="f full"><span>Objetivo</span><input type="text" name="title" maxlength="120" required placeholder="Ex.: Faturar R$ 20 mil no low ticket"></label>
    <label class="f"><span>Ciclo</span><select name="cycle"><option value="30">30 dias</option><option value="60">60 dias</option><option value="90" selected>90 dias</option></select></label>
    <label class="f"><span>Início</span><input type="date" name="start" value="${today()}" required></label>
    <label class="f"><span>Prazo</span><input type="date" name="deadline" value="${addDays(today(), 90)}" required></label>
    <label class="f"><span>Indicador</span><input type="text" name="ind" maxlength="60" required placeholder="Ex.: Faturamento mensal"></label>
    <label class="f"><span>Unidade (opcional)</span><input type="text" name="unit" maxlength="15" placeholder="Ex.: R$, kg, livros"></label>
    <label class="f"><span>Valor inicial</span><input type="number" step="any" name="baseline" required inputmode="decimal"></label>
    <label class="f"><span>Valor da meta</span><input type="number" step="any" name="target" required inputmode="decimal"></label>
    <div class="full row"><button class="btn pri" type="submit">Criar meta</button><span class="small faint">Metas de redução (ex.: peso) funcionam: basta a meta ser menor que o valor inicial.</span></div>
  </form></section>` : ''}
  ${act.length ? act.map(goalCard).join('') : '<div class="card"><p class="empty">Nenhuma meta ativa.</p></div>'}
  ${hist.length ? `<details class="blk"><summary><b>HISTÓRICO DE METAS</b><span>${hist.length}</span></summary><div class="in">${hist.map(goalCard).join('')}</div></details>` : ''}
  <div class="row" style="margin:26px 0 12px"><h2 style="margin:0;flex:1">Gráficos</h2><div class="segctl" role="group" aria-label="Período">${[4, 8, 12].map(n => `<button data-act="range" data-n="${n}" aria-pressed="${ui.range === n}">${n} sem.</button>`).join('')}</div></div>
  ${!cw.complete ? `<div class="warn">A semana atual (S${wNum(curWeek())}*) está <b>incompleta</b>: ${cw.elapsed} de 7 dias. O último ponto aparece vazado e as barras, mais claras.</div>` : ''}
  <div class="charts">
   ${chartCard('Pontuação de consistência', [['score', 'var(--gold)']])}
   ${chartCard('Consistência dos registros', [['consist', 'var(--gold)']])}
   ${chartCard('Dimensões', [['health', 'var(--gold)', 'Saúde'], ['discipline', 'var(--steel)', 'Disciplina'], ['dev', '#e6ebf0', 'Desenvolvimento'], ['pro', '#68707a', 'Profissional']])}
   ${chartCard('Produtividade', [['pro', 'var(--steel)', 'Hábitos profissionais %'], ['r:prod', 'var(--gold)', 'Autoavaliação ×10', 10]])}
   ${chartCard('Sono médio (h)', [['sleep', 'var(--steel)']], { max: 10 })}
   ${chartCard('Energia média (/10)', [['energy', 'var(--gold)']], { max: 10 })}
   ${chartCard('Treinos por semana', [['workouts', 'var(--steel)']], { bars: true, max: 7 })}
   ${chartCard('Disciplina', [['discipline', 'var(--steel)', 'Hábitos de disciplina %'], ['r:disc', 'var(--gold)', 'Autoavaliação ×10', 10]])}
  </div>`;
}

/* ================= 06 PERSONAL CODE ================= */
const CODE = [['vision', 'Minha visão de futuro'], ['principles', 'Meus princípios'], ['goalsYear', 'Objetivos anuais'], ['goals90', 'Objetivos de 90 dias'], ['skills', 'Habilidades que quero desenvolver'], ['quit', 'Comportamentos que quero abandonar'], ['reflections', 'Reflexões pessoais']];
function rCode() {
  const c = Data.kv('code') || {}, w = curWeek(), cm = Data.get('commitments', w) || {};
  const hist = Data.keys('commitments').filter(x => x !== w).reverse().map(x => Data.get('commitments', x)).filter(x => x?.text);
  return `
  <p class="eyebrow">06 · PERSONAL CODE</p><h1>Meu código</h1><p class="sub">Seus princípios e objetivos. Salvo automaticamente.</p>
  <section class="card"><h2>Compromisso da semana</h2><p class="small muted">${wLabel(w)} · ${wRange(w)}</p>
   <textarea data-commit rows="2" maxlength="500" placeholder="Uma frase ou decisão para levar nos próximos dias.">${esc(cm.text || '')}</textarea>
   ${hist.length ? `<details style="margin-top:10px"><summary class="small muted" style="cursor:pointer;min-height:36px;display:flex;align-items:center">Compromissos anteriores (${hist.length})</summary><ul class="list">${hist.map(h => `<li>${esc(h.text)}<small>${wLabel(h.week)} · ${wRange(h.week)}</small></li>`).join('')}</ul></details>` : ''}</section>
  <div class="grid2">${CODE.map(([k, l]) => `<section class="card"${k === 'reflections' ? ' style="grid-column:1/-1"' : ''}><label class="f" style="margin:0"><span style="color:var(--ink);font-weight:650;font-size:16px">${l}</span><textarea data-code="${k}" rows="${k === 'reflections' ? 7 : 5}">${esc(c[k] || '')}</textarea></label></section>`).join('')}</div>
  ${c.updatedAt ? `<p class="small faint">Última edição: ${fDT.format(new Date(c.updatedAt))}</p>` : ''}`;
}

/* ================= CONFIGURAÇÕES ================= */
let swReg = null, bgSync = '', installEvt = null, store = null;
const WD = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const notifOK = () => 'Notification' in window;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const mb = b => b == null ? '—' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
function notifStatus() {
  const l = [];
  if (!notifOK()) l.push('Este navegador não oferece notificações.' + (isIOS() && !standalone() ? ' No iPhone, só com o app adicionado à Tela de Início (iOS 16.4+).' : ''));
  else l.push(`Permissão: <b>${{ granted: 'concedida', denied: 'bloqueada — libere nas configurações do navegador', default: 'não solicitada' }[Notification.permission]}</b>.`);
  l.push(`Service worker: <b>${swReg ? 'ativo' : 'inativo'}</b> · Verificação em segundo plano: <b>${bgSync === 'ok' ? 'registrada (o navegador decide quando roda)' : 'indisponível neste navegador'}</b>.`);
  return l.join('<br>');
}
function rSettings() {
  const sc = A.scoreCfg(), rm = reminders(), cnt = Data.counts(), meta = Data.kv('meta') || {};
  const W = (+sc.wConsist) + (+sc.wExec) + (+sc.wTrend) || 1;
  const wrow = (k, l) => `<div class="wrow"><label for="w-${k}">${l}</label><input id="w-${k}" type="range" min="0" max="100" step="5" value="${sc[k]}" data-score="${k}"><output>${Math.round(100 * sc[k] / W)}%</output></div>`;
  return `
  <p class="eyebrow">CONFIGURAÇÕES</p><h1>Configurações</h1>
  <nav class="cfgnav">${[['backup', 'Backup'], ['csv', 'CSV'], ['habitos', 'Hábitos'], ['pontuacao', 'Pontuação'], ['lembretes', 'Lembretes'], ['armazenamento', 'Armazenamento'], ['instalacao', 'Instalação']].map(([id, l]) => `<a href="#configuracoes" data-sec="${id}">${l}</a>`).join('')}</nav>

  <section class="card" id="sec-backup"><h2>Central de backup</h2>
   <p class="small muted">Seus dados existem apenas neste aparelho. Para transferir para outro aparelho ou se proteger de perda (limpeza do navegador, troca de celular), exporte o backup e guarde o arquivo.</p>
   <div class="row"><button class="btn pri" data-act="exportJSON">Exportar backup (JSON)</button>
   <label class="btn">Importar backup<input type="file" accept="application/json,.json" data-act="importJSON" class="hidden"></label></div>
   <p class="small faint" style="margin:10px 0 0">A importação valida o arquivo, mostra um resumo e só restaura depois da sua confirmação. Nada é apagado: registros iguais não se duplicam e, havendo conflito, fica a versão editada mais recentemente. Backups do PROTOCOL 01 também são aceitos.${meta.lastBackup ? ` Último backup exportado: ${fDT.format(new Date(meta.lastBackup))}.` : ' Nenhum backup exportado ainda.'}</p></section>

  <section class="card" id="sec-csv"><h2>Exportar CSV</h2><p class="small muted">Para abrir no Excel ou Google Planilhas (separador “;”).</p>
   <div class="row"><button class="btn" data-act="csvDaily">Registros diários</button><button class="btn" data-act="csvInd">Indicadores semanais</button></div></section>

  <section class="card" id="sec-habitos"><h2>Hábitos</h2>
   <p class="small muted">Arquivar remove o hábito dos próximos dias e mantém o histórico. Hábitos nunca são apagados. Os 18 hábitos originais podem ser arquivados; os personalizados também podem ser renomeados.</p>
   ${Object.entries(CATS).map(([c, l]) => `<h3 style="margin-top:14px">${l}</h3>${habits().filter(h => h.cat === c).map(h => `<div class="habrow">${h.custom ? `<input type="text" value="${esc(h.name)}" data-rename="${h.id}" maxlength="80" aria-label="Nome do hábito">` : `<span style="flex:1 1 200px">${esc(h.name)}</span>`}${h.archivedAt ? '<span class="pill">arquivado</span>' : ''}<button class="btn sm" data-act="${h.archivedAt ? 'unarch' : 'arch'}" data-id="${h.id}">${h.archivedAt ? 'Reativar' : 'Arquivar'}</button></div>`).join('')}`).join('')}
   <form data-form="habit" class="row" style="margin-top:16px;align-items:flex-end"><label class="f" style="flex:2 1 220px;margin:0"><span>Novo hábito</span><input type="text" name="name" maxlength="80" required placeholder="Ex.: Meditei 10 minutos?"></label>
   <label class="f" style="flex:1 1 170px;margin:0"><span>Dimensão</span><select name="cat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label><button class="btn pri" type="submit">Adicionar</button></form></section>

  <section class="card" id="sec-pontuacao"><h2>Pontuação</h2>
   <div class="formula"><p>A <b>pontuação de consistência (0–100)</b> mede a execução registrada dos seus hábitos. Não mede o seu valor.</p>
   <p><b>Cada hábito:</b> feito = 1 · parcial = 0,5 · não realizado = 0. <b>N/A</b> e itens <b>sem registro</b> ficam fora da conta — ausência de registro não é falha. Horas de sono: na meta = 1, até 1h abaixo = 0,5, menos = 0. Escalas (qualidade do sono 1–5, energia 1–10) valem proporcionalmente.</p>
   <p><b>Execução da semana:</b> média dos dias registrados${sc.soften ? '; o pior dia pesa metade (a partir de 3 dias)' : ''}. <b>Consistência:</b> 50% pela frequência de registro + 50% pelos dias com execução ≥ ${sc.threshold}%. <b>Evolução:</b> 50 = igual ao mesmo período da semana anterior; cada ponto de execução a mais ou a menos soma ou subtrai 1.</p>
   <p><b>Pontuação</b> = ${Math.round(100 * sc.wConsist / W)}% consistência + ${Math.round(100 * sc.wExec / W)}% execução + ${Math.round(100 * sc.wTrend / W)}% evolução. Com menos de 3 dias registrados, o app avisa que a amostra é pequena.</p></div>
   <h3 style="margin-top:14px">Pesos</h3>${wrow('wConsist', 'Consistência')}${wrow('wExec', 'Execução')}${wrow('wTrend', 'Evolução')}
   <div class="fgrid" style="margin-top:10px"><label class="f"><span>Dia consistente a partir de (%)</span><input type="number" min="30" max="100" step="5" value="${sc.threshold}" data-score="threshold"></label>
   <label class="f"><span>Meta de sono (horas)</span><input type="number" min="5" max="10" step="0.5" value="${sc.sleepTarget}" data-score="sleepTarget"></label></div>
   <label class="switch"><input type="checkbox" data-score="soften" ${sc.soften ? 'checked' : ''}> Pior dia da semana pesa metade</label>
   <button class="btn sm" data-act="scoreReset">Restaurar padrão</button></section>

  <section class="card" id="sec-lembretes"><h2>Lembretes</h2>
   <p class="small muted">Servem só para lembrar você de registrar o dia e fazer o debrief. Nenhum dado sai do aparelho.</p>
   <div class="warn">${notifStatus()}</div>
   <div class="row" style="margin-bottom:10px">${notifOK() && Notification.permission !== 'granted' ? '<button class="btn pri" data-act="askPerm">Permitir notificações</button>' : ''}${notifOK() && Notification.permission === 'granted' ? '<button class="btn" data-act="testNotif">Enviar notificação de teste</button>' : ''}</div>
   <label class="switch"><input type="checkbox" data-rem="dailyOn" ${rm.dailyOn ? 'checked' : ''}> Lembrete diário do Daily Log</label>
   <label class="f"><span>Horário</span><input type="time" data-rem="dailyTime" value="${rm.dailyTime}"></label>
   <label class="switch"><input type="checkbox" data-rem="weeklyOn" ${rm.weeklyOn ? 'checked' : ''}> Lembrete do Weekly Debrief</label>
   <div class="fgrid"><label class="f"><span>Dia</span><select data-rem="weeklyDay">${WD.map((d, i) => `<option value="${i}" ${+rm.weeklyDay === i ? 'selected' : ''}>${d}</option>`).join('')}</select></label><label class="f"><span>Horário</span><input type="time" data-rem="weeklyTime" value="${rm.weeklyTime}"></label></div>
   <p class="small muted"><b>Limitações reais:</b> a notificação sai no horário quando o app está aberto ou foi usado há pouco. Com o app fechado, navegadores não garantem lembretes agendados sem um servidor de push — e o NIGHTFALL não usa servidor. No Chrome/Edge com o app instalado, há uma verificação periódica em segundo plano, mas o navegador decide quando ela roda. No iPhone, notificações exigem o app na Tela de Início. Para um lembrete garantido, use o calendário do aparelho:</p>
   <button class="btn" data-act="ics">Baixar lembretes para o calendário (.ics)</button></section>

  <section class="card" id="sec-armazenamento"><h2>Armazenamento</h2>
   <div class="warn">Local: <b>IndexedDB deste navegador, neste aparelho</b>. Não há servidor, login nem sincronização. Os dados permanecem ao fechar, atualizar ou reiniciar — mas são apagados se você limpar os dados do site/navegador ou desinstalar o navegador.<br>
   Armazenamento persistente: <b id="stPersist">verificando…</b> · Uso: <b id="stUsage">—</b></div>
   <p class="small muted">${plural(cnt.days, 'dia', 'dias')} · ${plural(cnt.reviews, 'debrief', 'debriefs')} · ${plural(cnt.goals, 'meta', 'metas')} · ${plural(cnt.habits, 'hábito', 'hábitos')} · ${plural(cnt.commitments, 'compromisso', 'compromissos')}</p>
   <button class="btn sm" data-act="persist">Pedir armazenamento persistente</button></section>

  <section class="card" id="sec-instalacao"><h2>Instalação</h2>
   <p class="small muted">App instalado: <b style="color:var(--ink)">${standalone() ? 'sim' : 'não'}</b>. Funciona offline após o primeiro carregamento${swReg ? '' : ' (service worker inativo nesta página)'}.</p>
   ${installEvt ? '<button class="btn pri" data-act="install">Instalar NIGHTFALL</button>' : standalone() ? '' : `<p class="small muted">${isIOS() ? 'No iPhone/iPad: abra no Safari → Compartilhar → “Adicionar à Tela de Início”.' : 'Chrome/Edge: ícone de instalar na barra de endereço ou menu → “Instalar NIGHTFALL”. Android: menu ⋮ → “Instalar app”.'} A instalação exige HTTPS ou localhost.</p>`}
   <p class="small faint" style="margin:12px 0 0">NIGHTFALL ${APP_VERSION} · esquema de dados ${SCHEMA_VERSION} · banco local criado em ${meta.createdAt ? fDT.format(new Date(meta.createdAt)) : '—'}</p></section>`;
}
function fillStorage() {
  storageInfo().then(i => { const p = $('#stPersist'), u = $('#stUsage'); if (p) p.textContent = i.persisted == null ? 'não suportado' : i.persisted ? 'sim (o navegador não apaga por falta de espaço)' : 'não concedido'; if (u) u.textContent = i.usage == null ? '—' : `${mb(i.usage)} de ${mb(i.quota)}`; });
}

/* ---------- lembretes ---------- */
async function notify(title, body, route) {
  try {
    if (swReg) { await swReg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'nf-' + route, data: { route } }); return true; }
    const n = new Notification(title, { body, icon: 'icons/icon-192.png', tag: 'nf-' + route }); n.onclick = () => { window.focus(); go(route); }; return true;
  } catch (e) { console.warn(e); return false; }
}
function checkReminders() {
  if (!notifOK() || Notification.permission !== 'granted') return;
  const rm = reminders(), now = new Date(), t = today(), hm = `${A.pad(now.getHours())}:${A.pad(now.getMinutes())}`, w = curWeek();
  const meta = { ...(Data.kv('notif') || {}) }; let ch = false;
  if (rm.dailyOn && hm >= rm.dailyTime && meta.daily !== t) { meta.daily = t; ch = true; if (!dayEval(t).logged) notify('NIGHTFALL', 'Daily Log de hoje ainda em branco. Dois minutos.', 'diario'); }
  if (rm.weeklyOn && now.getDay() === +rm.weeklyDay && hm >= rm.weeklyTime && meta.weekly !== w) { meta.weekly = w; ch = true; if (Data.get('reviews', w)?.status !== 'done') notify('NIGHTFALL · Weekly Debrief', 'Hora de olhar a semana com honestidade.', 'debrief'); }
  if (ch) Data.update('kv', 'notif', m => ({ ...(m || {}), daily: meta.daily, weekly: meta.weekly })).catch(() => { });
}
async function syncBg() {
  bgSync = '';
  if (!swReg || !('periodicSync' in swReg)) { bgSync = 'no'; return; }
  try {
    const p = await navigator.permissions.query({ name: 'periodic-background-sync' });
    if (p.state !== 'granted') { bgSync = 'no'; return; }
    const rm = reminders();
    if (rm.dailyOn || rm.weeklyOn) await swReg.periodicSync.register('nf-reminder', { minInterval: 60 * 60 * 1000 }); else await swReg.periodicSync.unregister('nf-reminder');
    bgSync = 'ok';
  } catch { bgSync = 'no'; }
}
function icsFile() {
  const rm = reminders(), stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const dt = (d, t) => d.replace(/-/g, '') + 'T' + t.replace(':', '') + '00';
  let next = today(); while (parse(next).getDay() !== +rm.weeklyDay) next = addDays(next, 1);
  const url = location.href.split('#')[0];
  const ev = (uid, start, rule, sum, desc) => ['BEGIN:VEVENT', `UID:${uid}@nightfall.local`, `DTSTAMP:${stamp}`, `DTSTART:${start}`, 'DURATION:PT10M', `RRULE:${rule}`, `SUMMARY:${sum}`, `DESCRIPTION:${desc}`, url.startsWith('http') ? `URL:${url}` : '', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', `DESCRIPTION:${sum}`, 'END:VALARM', 'END:VEVENT'].filter(Boolean);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NIGHTFALL//PT-BR', 'CALSCALE:GREGORIAN',
    ...ev('nf-daily', dt(today(), rm.dailyTime), 'FREQ=DAILY', 'NIGHTFALL — Daily Log', 'Abra o NIGHTFALL e registre o dia.'),
    ...ev('nf-weekly', dt(next, rm.weeklyTime), 'FREQ=WEEKLY;BYDAY=' + ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][+rm.weeklyDay], 'NIGHTFALL — Weekly Debrief', 'Abra o NIGHTFALL e faça o debrief da semana.'),
    'END:VCALENDAR'].join('\r\n');
}

/* ---------- importação com resumo ---------- */
const STORE_LABEL = { days: 'Dias registrados', reviews: 'Debriefs', habits: 'Hábitos', goals: 'Metas', commitments: 'Compromissos', kv: 'Código pessoal e configurações' };
function showImport(text) {
  const r = parseBackup(text);
  if (!r.ok) { modal(`<h2>Arquivo não importado</h2><p class="muted">${esc(r.error)}</p><div class="row" style="justify-content:flex-end"><button class="btn" data-act="closeModal">Fechar</button></div>`); return; }
  const p = r.plan, total = p.items.length;
  const v = modal(`<h2>Resumo do backup</h2><p class="small muted">Origem: ${esc(p.source)}${p.exportedAt ? ` · exportado em ${esc(fDT.format(new Date(p.exportedAt)))}` : ''}</p>
   <div class="scroll"><table class="cmp"><thead><tr><th>Conteúdo</th><th>Novos</th><th>Atualizar</th><th>Manter local</th></tr></thead><tbody>
   ${Object.entries(p.summary).map(([s, x]) => `<tr><td>${STORE_LABEL[s]}</td><td>${x.novo}</td><td>${x.atualizar}</td><td>${x.manter}</td></tr>`).join('')}</tbody></table></div>
   <p class="small muted" style="margin-top:10px">“Atualizar” = o backup tem uma versão mais recente. “Manter local” = o que já está neste aparelho é igual ou mais recente e não será tocado. Nenhum registro será apagado.${p.invalid ? ` ${p.invalid} item(ns) inválido(s) serão ignorados.` : ''}</p>
   <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-r="0">Cancelar</button><button class="btn pri" data-r="1" ${total ? '' : 'disabled'}>${total ? `Restaurar ${total} registro(s)` : 'Nada a restaurar'}</button></div>`);
  v.addEventListener('click', async e => {
    const b = e.target.closest('[data-r]'); if (!b) return;
    if (b.dataset.r === '0') { closeModal(); toast('Importação cancelada. Nada foi alterado.'); return; }
    b.disabled = true;
    try { await applyBackup(p); closeModal(); toast(`Backup restaurado: ${total} registro(s).`); rerender(); }
    catch { closeModal(); toast('Falha ao restaurar. Nenhum dado foi alterado.'); }
  });
}

/* ================= eventos ================= */
const deb = {}; const later = (k, fn, ms = 500) => { clearTimeout(deb[k]); deb[k] = setTimeout(fn, ms); };
document.addEventListener('click', async ev => {
  const g = ev.target.closest('[data-go]');
  if (g) { ev.preventDefault(); go(g.dataset.go); if (g.dataset.sec) setTimeout(() => $('#sec-' + g.dataset.sec)?.scrollIntoView({ behavior: 'smooth' }), 50); return; }
  const sec = ev.target.closest('[data-sec]'); if (sec) { ev.preventDefault(); $('#sec-' + sec.dataset.sec)?.scrollIntoView({ behavior: 'smooth' }); return; }
  const el = ev.target.closest('[data-act]'); if (!el || el.tagName === 'INPUT') return;
  const a = el.dataset.act, id = el.dataset.id;
  switch (a) {
    case 'closeModal': closeModal(); break;
    case 'reload': await Data.flushDrafts(); location.reload(); break;
    case 'goToday': ui.day = today(); go('diario'); break;
    case 'openRev': ui.revW = el.dataset.w; go('debrief'); break;
    case 'day': { const d = addDays(ui.day || today(), +el.dataset.n); if (d <= today()) { ui.day = d; rerender(); } break; }
    case 'dayToday': ui.day = today(); rerender(); break;
    case 'openPicker': { const i = $('#dayPicker'); try { i.showPicker(); } catch { i.classList.remove('vh'); i.style.maxWidth = '180px'; i.focus(); } break; }
    case 'set': { const h = H(id), cur = Data.get('days', ui.day || today())?.values?.[id]; let v = el.dataset.v; if (h.type !== 'status') v = +v; setVal(id, String(cur) === String(v) ? null : v); break; }
    case 'hrs': { const cur = Data.get('days', ui.day || today())?.values?.[id]; setVal(id, cur == null || cur === '' ? A.scoreCfg().sleepTarget : clamp(+cur + +el.dataset.n, 0, 24)); break; }
    case 'revW': { const w = shiftWeek(ui.revW || curWeek(), +el.dataset.n); if (w <= curWeek()) { ui.revW = w; rerender(); } break; }
    case 'rate': { const k = el.dataset.k, v = +el.dataset.v, old = Data.get('reviews', ui.revW || curWeek())?.ratings?.[k]; editReview({ ['ratings.' + k]: old === v ? null : v }); const cur = Data.get('reviews', ui.revW || curWeek()).ratings?.[k]; $$(`[data-rate="${k}"] button`).forEach(b => b.setAttribute('aria-pressed', String(cur === +b.dataset.v))); break; }
    case 'revDone': case 'revReopen': { await Data.flushDrafts(); const w = ui.revW || curWeek(), at = Date.now(); await Data.update('reviews', w, rv => ({ ...(rv || { week: w, answers: {}, ratings: {}, priorities: ['', '', ''] }), status: a === 'revDone' ? 'done' : 'draft', ...(a === 'revDone' ? { completedAt: at } : {}) })); toast(a === 'revDone' ? 'Debrief concluído e salvo.' : 'Debrief reaberto para edição.'); rerender(); break; }
    case 'range': ui.range = +el.dataset.n; rerender(); break;
    case 'newGoal': ui.newGoal = !ui.newGoal; rerender(); break;
    case 'goalDone': case 'goalArchive': case 'goalReopen': {
      const g = Data.get('goals', id), at = Date.now();
      if (a === 'goalDone' && !(await ask('Concluir meta?', `“${g.title}” vai para o histórico como concluída.`, 'Concluir'))) break;
      if (a === 'goalArchive' && !(await ask('Arquivar meta?', `“${g.title}” sai das metas ativas e fica no histórico. Nada é apagado.`, 'Arquivar'))) break;
      await Data.update('goals', id, x => ({ ...x, status: a === 'goalDone' ? 'done' : a === 'goalArchive' ? 'archived' : 'active', ...(a === 'goalDone' ? { completedAt: at } : {}) })); rerender(); break;
    }
    case 'arch': case 'unarch': { const when = parse(addDays(today(), 1)).getTime(); await Data.update('habits', id, h => { if (a === 'arch') h.archivedAt = when; else delete h.archivedAt; return h; }); toast(a === 'arch' ? 'Arquivado a partir de amanhã. Histórico mantido.' : 'Hábito reativado.'); rerender(); break; }
    case 'scoreReset': await saveSettings({ score: { ...A.SCORE_DEFAULTS } }); rerender(); toast('Pontuação restaurada ao padrão.'); break;
    case 'exportJSON': { await Data.flushDrafts(); await saveFile(`nightfall-backup-${today()}.json`, exportBackup(), 'application/json'); const at = Date.now(); await Data.update('kv', 'meta', m => ({ ...(m || {}), lastBackup: at })); break; }
    case 'csvDaily': saveFile(`nightfall-registros-${today()}.csv`, A.csvDaily(), 'text/csv;charset=utf-8'); break;
    case 'csvInd': saveFile(`nightfall-indicadores-${today()}.csv`, A.csvIndicators(), 'text/csv;charset=utf-8'); break;
    case 'ics': saveFile('nightfall-lembretes.ics', icsFile(), 'text/calendar'); break;
    case 'askPerm': { if (!notifOK()) break; try { const p = await Notification.requestPermission(); toast(p === 'granted' ? 'Notificações permitidas.' : 'Permissão não concedida.'); await syncBg(); } catch { toast('O navegador recusou o pedido.'); } rerender(); break; }
    case 'testNotif': { const ok = await notify('NIGHTFALL', 'Notificação de teste: funcionando.', 'command'); toast(ok ? 'Notificação enviada.' : 'O navegador não exibiu a notificação.'); break; }
    case 'persist': { const ok = await requestPersistence(); toast(ok ? 'Armazenamento persistente concedido.' : 'O navegador não concedeu (é comum até o app ser instalado ou mais usado).'); fillStorage(); break; }
    case 'install': { if (!installEvt) break; installEvt.prompt(); const r = await installEvt.userChoice; installEvt = null; toast(r.outcome === 'accepted' ? 'NIGHTFALL instalado.' : 'Instalação cancelada.'); rerender(); break; }
  }
});
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.dataset.q) editReview({ ['answers.' + t.dataset.q]: t.value });
  else if (t.dataset.pri != null) editReview({ ['priorities.' + t.dataset.pri]: t.value });
  else if (t.dataset.code) Data.draft('kv', 'code', { [t.dataset.code]: t.value }, {});
  else if (t.hasAttribute('data-commit')) { const w = curWeek(); Data.draft('commitments', w, { text: t.value }, { week: w, createdAt: Date.now() }); }
  else if (t.hasAttribute('data-note')) { const d = ui.day || today(); Data.draft('days', d, { note: t.value }, { date: d, values: {}, edits: [], createdAt: Date.now() }); }
  else if (t.dataset.score && t.type === 'range') { const out = t.parentElement.querySelector('output'); if (out) out.textContent = t.value; }
});
document.addEventListener('change', async ev => {
  const t = ev.target;
  if (t.dataset.hours) { setVal(t.dataset.hours, t.value === '' ? null : clamp(+t.value, 0, 24)); return; }
  if (t.dataset.act === 'pickDay' && t.value) { ui.day = t.value > today() ? today() : t.value; rerender(); return; }
  if (t.dataset.sel) { if (t.dataset.sel === 'equiv') ui.equiv = t.checked; else ui[t.dataset.sel] = t.value; rerender(); return; }
  if (t.dataset.rem) { const v = t.type === 'checkbox' ? t.checked : t.dataset.rem === 'weeklyDay' ? +t.value : t.value; await saveSettings({ reminders: { [t.dataset.rem]: v } }); await syncBg(); if (t.type === 'checkbox' && t.checked && notifOK() && Notification.permission === 'default') toast('Toque em “Permitir notificações” para ativar.'); return; }
  if (t.dataset.score) { let v = t.type === 'checkbox' ? t.checked : +t.value; if (t.dataset.score === 'threshold') v = clamp(v, 30, 100); if (t.dataset.score === 'sleepTarget') v = clamp(v, 5, 10); await saveSettings({ score: { [t.dataset.score]: v } }); rerender(); return; }
  if (t.dataset.rename) { const name = t.value.trim(); if (!name) { t.value = H(t.dataset.rename).name; return; } await Data.update('habits', t.dataset.rename, h => ({ ...h, name })); toast('Hábito renomeado.'); return; }
  if (t.dataset.act === 'importJSON' && t.files?.[0]) { const f = t.files[0]; t.value = ''; if (f.size > 20e6) { toast('Arquivo grande demais para um backup do NIGHTFALL.'); return; } showImport(await f.text()); return; }
  if (t.form?.dataset.form === 'goal' && (t.name === 'cycle' || t.name === 'start')) { const f = t.form; if (f.start.value) f.deadline.value = addDays(f.start.value, +f.cycle.value); }
});
document.addEventListener('submit', async ev => {
  const f = ev.target, kind = f.dataset.form; if (!kind) return; ev.preventDefault();
  const v = Object.fromEntries(new FormData(f));
  if (kind === 'habit') {
    const name = String(v.name || '').trim(); if (!name) return;
    await Data.put('habits', { id: 'c' + Date.now().toString(36), cat: v.cat, name, type: 'status', custom: true, order: 100 + habits().length, createdAt: parse(today()).getTime() });
    toast('Hábito adicionado a partir de hoje.'); rerender();
  } else if (kind === 'goal') {
    if (+v.target === +v.baseline) { toast('A meta precisa ser diferente do valor inicial.'); return; }
    if (v.deadline <= v.start) { toast('O prazo precisa ser depois do início.'); return; }
    await Data.put('goals', { id: 'g' + Date.now().toString(36), title: v.title.trim(), cycle: +v.cycle, start: v.start, deadline: v.deadline, indicator: { name: v.ind.trim(), unit: v.unit.trim(), baseline: +v.baseline, target: +v.target }, entries: [], status: 'active', createdAt: Date.now() });
    ui.newGoal = false; toast('Meta criada.'); rerender();
  } else if (kind === 'progress') {
    const id = f.closest('[data-goal]').dataset.goal, e = { date: v.date, value: +v.value, note: (v.note || '').trim(), at: Date.now() };
    if (!isFinite(e.value)) { toast('Informe um número válido.'); return; }
    await Data.update('goals', id, g => ({ ...g, entries: [...(g.entries || []), e] })); toast('Progresso registrado.'); rerender();
  } else if (kind === 'adjust') {
    const id = f.closest('[data-goal]').dataset.goal, g0 = Data.get('goals', id), at = Date.now();
    if (+v.target === +g0.indicator.baseline) { toast('A meta precisa ser diferente do valor inicial.'); return; }
    if (v.deadline <= g0.start) { toast('O prazo precisa ser depois do início.'); return; }
    await Data.update('goals', id, g => ({ ...g, history: [...(g.history || []), { at, deadline: g.deadline, target: g.indicator.target }], deadline: v.deadline, indicator: { ...g.indicator, target: +v.target } })); toast('Ajustes salvos (valores anteriores ficam no histórico da meta).'); rerender();
  }
});
const TYPING = 'input[type=text],input[type=number],input[type=date],input[type=time],input:not([type]),textarea,select';
document.addEventListener('focusin', e => { if (e.target.matches?.(TYPING)) document.body.classList.add('typing'); });
document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement?.matches?.(TYPING)) document.body.classList.remove('typing'); }, 100));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#layer .veil')) closeModal(); });
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (ROUTES[h] && h !== ui.route) go(h, { hash: false }); });
document.addEventListener('visibilitychange', () => { if (document.hidden) Data.flushDrafts(); else { checkReminders(); if (ui.route === 'command') rerender(); } });
window.addEventListener('pagehide', () => Data.flushDrafts());
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (ui.route === 'configuracoes') rerender(); });
window.addEventListener('appinstalled', () => { installEvt = null; toast('NIGHTFALL instalado.'); });

/* ================= início ================= */
(async () => {
  try { await Data.init(); }
  catch (e) {
    $('#main').innerHTML = `<div class="loading"><div><h2>Não foi possível abrir o banco local</h2><p class="muted">${esc(e.message || e)}</p><p class="small faint">Se estiver em navegação privada, alguns navegadores bloqueiam o IndexedDB. Abra em uma janela normal.</p></div></div>`;
    return;
  }
  Data.onChange(setSave); setSave();
  // alterações feitas em outra aba/janela do app: atualiza a tela sem atrapalhar quem está digitando
  let remotePending = false;
  const editing = () => { const a = document.activeElement; return a && a.closest('main') && a.matches('input:not([type=checkbox]):not([type=range]),textarea,select'); };
  Data.onRemote(() => { if (editing()) remotePending = true; else rerender(); });
  document.addEventListener('focusout', () => setTimeout(() => { if (remotePending && !editing()) { remotePending = false; rerender(); } }, 150));
  // proteção extra contra limpeza automática do navegador
  requestPersistence();
  const h = location.hash.slice(1); go(ROUTES[h] ? h : 'command', { hash: !!ROUTES[h] });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    try {
      let hadController = !!navigator.serviceWorker.controller;
      swReg = await navigator.serviceWorker.register('service-worker.js', { updateViaCache: 'none' });
      // nova versão assumiu o controle: oferece recarregar (rascunhos estão protegidos pelo diário)
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController) { hadController = true; return; }   // 1ª instalação: nada a avisar
        if ($('#upd')) return;
        const v = document.createElement('div'); v.className = 'toast'; v.id = 'upd';
        v.innerHTML = 'Nova versão do NIGHTFALL disponível. <button class="btn sm pri" style="margin-left:8px" data-act="reload">Atualizar</button>';
        $('#layer').append(v);
      });
      setInterval(() => swReg.update().catch(() => { }), 60 * 60 * 1000);
      navigator.serviceWorker.addEventListener('message', e => { if (e.data?.route) go(e.data.route); });
      await syncBg();
    } catch (e) { console.warn('Service worker não registrado:', e); }
  }
  checkReminders(); setInterval(checkReminders, 30000);
  new MutationObserver(() => { if ($('#stPersist') && $('#stPersist').textContent === 'verificando…') fillStorage(); }).observe($('#main'), { childList: true });
  if (ui.route === 'configuracoes') fillStorage();
  window.__nf = { Data, A };   // acesso para testes no console
})();
