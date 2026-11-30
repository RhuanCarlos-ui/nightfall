/* NIGHTFALL — camada de dados.
   Tudo fica no IndexedDB deste aparelho. Nenhuma rede, nenhum servidor.
   A interface nunca acessa o IndexedDB diretamente: usa apenas o objeto Data. */

export const APP_VERSION = '1.1.0';
export const SCHEMA_VERSION = 2;          // formato dos registros (1 = PROTOCOL 01)
const DB_NAME = 'nightfall';
const DB_VERSION = 1;                     // versão estrutural do IndexedDB

// store -> keyPath (null = chave externa)
export const STORES = { days: 'date', reviews: 'week', habits: 'id', goals: 'id', commitments: 'week', kv: null };

/* Migrações ESTRUTURAIS (object stores/índices). Índice = versão alvo do IndexedDB.
   Para uma versão futura: incremente DB_VERSION e adicione a função correspondente. */
const STRUCTURE_MIGRATIONS = {
  1(db) {
    for (const [name, key] of Object.entries(STORES))
      if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, key ? { keyPath: key } : undefined);
  },
};

/* Migrações de DADOS. Índice = schema de origem; cada função leva os registros para o schema seguinte.
   Executadas na abertura do app e também em backups antigos importados. */
export const DATA_MIGRATIONS = {
  // 2: async (data) => { ... }  // exemplo para a futura versão 3
};

export const DEFAULT_HABITS = [
  ['sleep_h', 'health', 'Horas de sono', 'hours'],
  ['sleep_q', 'health', 'Qualidade do sono', 'scale5'],
  ['energy', 'health', 'Energia', 'scale10'],
  ['workout', 'health', 'Treino realizado'],
  ['diet', 'health', 'Alimentação equilibrada'],
  ['water', 'health', 'Hidratação'],
  ['priorities', 'discipline', 'Cumpri minhas prioridades?'],
  ['focus', 'discipline', 'Controlei minhas distrações?'],
  ['routine', 'discipline', 'Mantive minha organização?'],
  ['nowill', 'discipline', 'Fiz o que precisava mesmo sem vontade?'],
  ['study', 'dev', 'Li ou estudei?'],
  ['learn', 'dev', 'Aprendi algo novo?'],
  ['comm', 'dev', 'Trabalhei minha comunicação?'],
  ['faith', 'dev', 'Dediquei tempo à reflexão e à fé?'],
  ['mkt', 'pro', 'Executei atividades de marketing?'],
  ['lowticket', 'pro', 'Avancei na operação de low ticket?'],
  ['metrics', 'pro', 'Analisei métricas?'],
  ['ml', 'pro', 'Trabalhei na operação do Mercado Livre?'],
].map(([id, cat, name, type], i) => ({ id, cat, name, type: type || 'status', order: i, createdAt: 0 }));

/* ---------- IndexedDB básico ---------- */
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = e => { for (let v = e.oldVersion + 1; v <= DB_VERSION; v++) STRUCTURE_MIGRATIONS[v]?.(r.result, r.transaction); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('Outra aba do NIGHTFALL está aberta com uma versão antiga. Feche-a e recarregue.'));
  });
}
const done = t => new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('Transação abortada')); });
function readStore(db, name) {
  return new Promise((res, rej) => {
    const out = new Map();
    const c = db.transaction(name).objectStore(name).openCursor();
    c.onsuccess = () => { const cur = c.result; if (cur) { out.set(cur.key, cur.value); cur.continue(); } else res(out); };
    c.onerror = () => rej(c.error);
  });
}

/* ---------- Data: cache em memória espelhando o IndexedDB; toda escrita vai ao disco ----------
   Regras de integridade:
   1. update(): lê o registro ATUAL do disco e grava na MESMA transação (atômico). Toques rápidos
      ou duas abas abertas nunca sobrescrevem a alteração uma da outra.
   2. A tela é atualizada na hora (otimista); se a gravação falhar, o estado do disco é restaurado.
   3. Outras abas/janelas do app são avisadas por BroadcastChannel e recarregam o registro alterado. */
const clone = v => v == null ? v : structuredClone(v);
/* patch = { 'note': '...', 'answers.p1': '...', 'priorities.0': '...', 'ratings.prod': 8 | null(remove) } */
function setPath(o, path, val) {
  const ks = path.split('.'); let x = o;
  for (let i = 0; i < ks.length - 1; i++) { if (x[ks[i]] == null || typeof x[ks[i]] !== 'object') x[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {}; x = x[ks[i]]; }
  const last = ks.at(-1);
  if (val === null) { if (Array.isArray(x)) x[last] = ''; else delete x[last]; } else x[last] = val;
}
export function applyPatch(rec, patch, defaults) { const o = rec ? clone(rec) : clone(defaults || {}); for (const [k, v] of Object.entries(patch || {})) setPath(o, k, v); return o; }
const JOURNAL = 'nightfall-journal';
export const Data = {
  db: null, cache: {}, pending: 0, error: null, listeners: new Set(), remoteListeners: new Set(), channel: null,
  onChange(fn) { this.listeners.add(fn); },
  onRemote(fn) { this.remoteListeners.add(fn); },
  emit() { this.listeners.forEach(f => f(this)); },

  async init() {
    this.db = await openDB();
    this.db.onversionchange = () => { this.flushDrafts(); this.db.close(); location.reload(); };
    for (const s of Object.keys(STORES)) this.cache[s] = await readStore(this.db, s);
    const meta = this.kv('meta');
    if (!meta) {                                   // primeira execução: configuração inicial (não são dados pessoais)
      await this.putMany([...DEFAULT_HABITS.map(h => ['habits', { ...h }]), ['kv', { schema: SCHEMA_VERSION, createdAt: Date.now(), appVersion: APP_VERSION }, 'meta']]);
    } else if ((meta.schema || 1) < SCHEMA_VERSION) {
      for (let v = meta.schema || 1; v < SCHEMA_VERSION; v++) await DATA_MIGRATIONS[v]?.(this);
      await this.update('kv', 'meta', m => ({ ...m, schema: SCHEMA_VERSION, migratedAt: Date.now() }));
    }
    if (meta && meta.appVersion !== APP_VERSION) await this.update('kv', 'meta', m => ({ ...m, appVersion: APP_VERSION, updatedFrom: m.appVersion || '1.0.0' }));
    this.recovered = await this.recoverJournal();
    if ('BroadcastChannel' in self) {
      this.channel = new BroadcastChannel('nightfall-data');
      this.channel.onmessage = e => this.reloadKeys(e.data || []);
    }
  },

  get(s, k) { return this.cache[s].get(k); },
  all(s) { return [...this.cache[s].values()]; },
  keys(s) { return [...this.cache[s].keys()].sort(); },
  kv(k) { return this.cache.kv.get(k); },
  setKV(k, v) { return this.put('kv', v, { key: k }); },
  keyOf(store, value, key) { return STORES[store] ? value[STORES[store]] : key; },

  async tx(stores, work) {
    this.pending++; this.emit();
    try { const t = this.db.transaction(stores, 'readwrite'); const r = work(t); await done(t); this.error = null; return r; }
    catch (e) { this.error = e; console.error('Falha ao salvar', e); throw e; }
    finally { this.pending--; this.emit(); }
  },
  broadcast(list) { try { this.channel?.postMessage(list); } catch { } },

  /** Alteração atômica: fn(registroAtual|undefined) => novoRegistro. fn deve ser pura (pode rodar 2 vezes). */
  async update(store, key, fn) {
    const before = this.cache[store].get(key);
    const opt = fn(clone(before)); if (!opt) return;
    opt.updatedAt = Date.now();
    this.cache[store].set(key, opt); this.emit();             // tela atualiza na hora
    let final = opt;
    try {
      await this.tx([store], t => {
        const os = t.objectStore(store), g = os.get(key);
        g.onsuccess = () => {
          const v = fn(clone(g.result)); if (!v) return;
          v.updatedAt = Date.now(); final = v;
          STORES[store] ? os.put(v) : os.put(v, key);
        };
      });
    } catch (e) { before === undefined ? this.cache[store].delete(key) : this.cache[store].set(key, before); this.emit(); throw e; }
    // reaplica rascunhos locais ainda não gravados sobre o valor confirmado
    const d = this.drafts.get(store + '|' + key);
    this.cache[store].set(key, d ? applyPatch(final, d.patch, d.defaults) : final);
    this.broadcast([[store, key]]); this.emit();
    return final;
  },

  /** grava um registro inteiro (substitui o anterior com a mesma chave) */
  async put(store, value, { key, keepTime = false } = {}) { return this.putMany([[store, value, key]], { keepTime }); },
  /** várias gravações em uma transação: ou todas entram, ou nenhuma */
  async putMany(list, { keepTime = false } = {}) {
    if (!list.length) return;
    const stores = [...new Set(list.map(x => x[0]))];
    const prepared = list.map(([s, v, k]) => { const val = clone(v); if (!keepTime || !val.updatedAt) val.updatedAt = Date.now(); return [s, val, this.keyOf(s, val, k)]; });
    await this.tx(stores, t => { for (const [s, v, k] of prepared) STORES[s] ? t.objectStore(s).put(v) : t.objectStore(s).put(v, k); });
    for (const [s, v, k] of prepared) this.cache[s].set(k, v);
    this.broadcast(prepared.map(([s, , k]) => [s, k])); this.emit();
  },

  /** Recarrega do disco registros alterados por outra aba/janela. */
  async reloadKeys(list) {
    const changed = [];
    for (const [s, k] of list) {
      if (!this.cache[s]) continue;
      const v = await new Promise(res => { const q = this.db.transaction(s).objectStore(s).get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); });
      if (v === undefined) continue;
      const d = this.drafts.get(s + '|' + k);
      this.cache[s].set(k, d ? applyPatch(v, d.patch, d.defaults) : v);
      changed.push([s, k]);
    }
    if (changed.length) { this.emit(); this.remoteListeners.forEach(f => f(changed)); }
  },

  /** Rascunho de texto (patch por campo): aplica na tela já, registra num diário síncrono (localStorage)
      a cada tecla e grava no IndexedDB após uma pausa curta. Se o app for fechado antes da gravação,
      o diário é aplicado na próxima abertura — nenhum texto digitado se perde. */
  drafts: new Map(), inflight: new Map(),
  draft(store, key, patch, defaults, delay = 300) {
    const id = store + '|' + key;
    const d = this.drafts.get(id) || { store, key, patch: {}, defaults };
    Object.assign(d.patch, patch); d.defaults = d.defaults || defaults;
    this.cache[store].set(key, applyPatch(this.cache[store].get(key), patch, d.defaults));
    clearTimeout(d.t); d.t = setTimeout(() => this.commitDraft(id), delay);
    this.drafts.set(id, d); this.journalSave(); this.emit();
  },
  journalSave() {
    try {
      const list = [...this.inflight.values(), ...this.drafts.values()].map(({ store, key, patch, defaults }) => ({ store, key, patch, defaults }));
      if (list.length) localStorage.setItem(JOURNAL, JSON.stringify(list)); else localStorage.removeItem(JOURNAL);
    } catch { }
  },
  async recoverJournal() {
    let list = [];
    try { list = JSON.parse(localStorage.getItem(JOURNAL) || '[]'); } catch { }
    for (const j of list) if (this.cache[j.store] && j.key != null) await this.update(j.store, j.key, cur => applyPatch(cur, j.patch, j.defaults)).catch(() => { });
    try { localStorage.removeItem(JOURNAL); } catch { }
    return list.length;
  },
  async commitDraft(id) {
    const d = this.drafts.get(id); if (!d) return;
    clearTimeout(d.t); this.drafts.delete(id);
    const tok = {}; d.tok = tok; this.inflight.set(id, d); this.journalSave();
    try { await this.update(d.store, d.key, cur => applyPatch(cur, d.patch, d.defaults)); if (this.inflight.get(id)?.tok === tok) this.inflight.delete(id); }
    catch { }                                   // fica no diário e será reaplicado na próxima abertura
    this.journalSave();
  },
  flushDrafts() { return Promise.all([...this.drafts.keys()].map(id => this.commitDraft(id))); },
  busy() { return this.pending > 0 || this.drafts.size > 0; },

  counts() { return Object.fromEntries(Object.keys(STORES).map(s => [s, this.cache[s].size])); },
};

/* ================= BACKUP ================= */
export function exportBackup() {
  const data = {};
  for (const s of Object.keys(STORES)) {
    if (s === 'kv') data.kv = Object.fromEntries([...Data.cache.kv].filter(([k]) => k !== 'notif'));
    else data[s] = Data.all(s);
  }
  return JSON.stringify({ app: 'NIGHTFALL', schema: SCHEMA_VERSION, appVersion: APP_VERSION, exportedAt: new Date().toISOString(), data }, null, 1);
}

const RX = { days: /^\d{4}-\d{2}-\d{2}$/, reviews: /^\d{4}-W\d{2}$/, commitments: /^\d{4}-W\d{2}$/, habits: /^[\w-]{1,40}$/, goals: /^[\w-]{1,40}$/ };
const KV_ALLOWED = ['settings', 'code', 'meta'];

/** Lê, valida e converte um backup (NIGHTFALL ou PROTOCOL 01). Não grava nada. */
export function parseBackup(text) {
  let j;
  try { j = JSON.parse(text); } catch { return { ok: false, error: 'O arquivo não é um JSON válido.' }; }
  if (!j || typeof j !== 'object') return { ok: false, error: 'Conteúdo vazio ou inválido.' };
  let data, source;
  if (j.app === 'NIGHTFALL' && j.data && typeof j.data === 'object') {
    if ((j.schema || 0) > SCHEMA_VERSION) return { ok: false, error: `Backup criado por uma versão mais nova do NIGHTFALL (schema ${j.schema}). Atualize o app antes de importar.` };
    data = j.data; source = `NIGHTFALL ${j.appVersion || ''} · schema ${j.schema}`;
  } else if (j.app === 'PROTOCOL 01' && j.records && typeof j.records === 'object') {
    data = fromProtocol01(j.records); source = 'PROTOCOL 01 (convertido para o formato NIGHTFALL)';
  } else return { ok: false, error: 'Este arquivo não é um backup do NIGHTFALL.' };

  const plan = { source, exportedAt: j.exportedAt || null, items: [], invalid: 0, summary: {} };
  for (const s of Object.keys(STORES)) {
    const sum = plan.summary[s] = { novo: 0, atualizar: 0, manter: 0 };
    if (s === 'kv') {
      for (const [k, v] of Object.entries(data.kv || {})) {
        if (!KV_ALLOWED.includes(k) || k === 'meta') continue;
        if (!v || typeof v !== 'object') { plan.invalid++; continue; }
        classify(plan, sum, s, v, k, Data.kv(k));
      }
      continue;
    }
    const list = Array.isArray(data[s]) ? data[s] : [];
    const seen = new Set();
    for (const v of list) {
      const key = v && v[STORES[s]];
      if (!v || typeof v !== 'object' || !RX[s].test(String(key)) || seen.has(key)) { plan.invalid++; continue; }
      seen.add(key);
      classify(plan, sum, s, v, undefined, Data.get(s, key));
    }
  }
  return { ok: true, plan };
}
function classify(plan, sum, store, v, key, cur) {
  if (!cur) { sum.novo++; plan.items.push([store, v, key]); }
  else if ((v.updatedAt || 0) > (cur.updatedAt || 0)) {
    let val = v;
    if (store === 'days') {                     // histórico de alterações nunca se perde numa restauração
      const seen = new Set(); val = { ...v, edits: [...(cur.edits || []), ...(v.edits || [])].filter(e => { const id = e.at + '|' + e.h; if (seen.has(id)) return false; seen.add(id); return true; }).sort((a, b) => a.at - b.at) };
    }
    sum.atualizar++; plan.items.push([store, val, key]);
  } else sum.manter++;
}
export async function applyBackup(plan) { await Data.putMany(plan.items, { keepTime: true }); }

/* ---- conversão de backups do PROTOCOL 01 (schema 1) ---- */
const P01_MAP = { q1: 'p1', q3: 'p2', q2: 'p3', q4: 'p4', q6: 'h1', q8: 'h2', q9: 'h3', q10: 'h5', q11: 'i2', q12: 'i3', q13: 'i4', q16: 'r1', q5: 'r2', q17: 'r3', q18: 'r4', q19: 'r5', q23: 'n2', q22: 'n3', q24: 'n4', q25: 'n5' };
const P01_TEXT = { q7: 'Consegui manter uma rotina saudável?', q14: 'Fui disciplinado mesmo quando não estava motivado?', q15: 'Minhas atitudes foram coerentes com meus valores?', q20: 'O que preciso mudar imediatamente?' };
export function fromProtocol01(rec) {
  const out = { days: [], reviews: [], habits: [], goals: [], commitments: [], kv: {} };
  for (const [k, v] of Object.entries(rec)) {
    if (!v || typeof v !== 'object') continue;
    if (k.startsWith('day:')) out.days.push({ date: v.date || k.slice(4), values: { ...(v.values || {}) }, note: '', edits: v.edits || [], createdAt: v.createdAt || 0, updatedAt: v.updatedAt || 0 });
    else if (k.startsWith('review:')) {
      const answers = {}, legacy = [];
      for (const [q, a] of Object.entries(v.answers || {})) { if (!a) continue; if (P01_MAP[q]) answers[P01_MAP[q]] = a; else legacy.push({ q: P01_TEXT[q] || q, a }); }
      const ratings = { ...(v.ratings || {}) };
      if (ratings.values) { legacy.push({ q: 'Coerência com valores (nota)', a: String(ratings.values) }); delete ratings.values; }
      out.reviews.push({ week: v.week || k.slice(7), answers, ratings, priorities: v.priorities || ['', '', ''], legacy, status: v.status || 'draft', completedAt: v.completedAt, createdAt: v.createdAt || 0, updatedAt: v.updatedAt || 0 });
    } else if (k.startsWith('commit:')) out.commitments.push({ week: k.slice(7), text: v.text || '', updatedAt: v.updatedAt || 0 });
    else if (k === 'habits') {
      for (const h of v.list || []) {
        const def = DEFAULT_HABITS.find(d => d.id === h.id);
        out.habits.push(def ? { ...def, archivedAt: h.archivedAt, updatedAt: v.updatedAt || 0 } : { id: h.id, cat: h.cat, name: h.name, type: 'status', custom: true, order: 100, createdAt: h.createdAt || 0, archivedAt: h.archivedAt, updatedAt: v.updatedAt || 0 });
      }
    } else if (k === 'protocol') {
      out.kv.code = { vision: v.vision || '', principles: v.principles || '', goalsYear: v.goalsYear || '', goals90: v.goals90 || '', skills: v.build ? 'Hábitos que eu queria construir (PROTOCOL 01):\n' + v.build : '', quit: v.quit || '', reflections: '', updatedAt: v.updatedAt || 0 };
    } else if (k === 'settings') {
      const { dailyOn, dailyTime, weeklyOn, weeklyDay, weeklyTime } = v;
      out.kv.settings = { reminders: { dailyOn, dailyTime, weeklyOn, weeklyDay, weeklyTime }, updatedAt: v.updatedAt || 0 };
    }
  }
  return out;
}

/* ---- armazenamento do navegador ---- */
export async function storageInfo() {
  const info = { persisted: null, usage: null, quota: null };
  try { info.persisted = await navigator.storage?.persisted?.(); } catch { }
  try { const e = await navigator.storage?.estimate?.(); if (e) { info.usage = e.usage; info.quota = e.quota; } } catch { }
  return info;
}
export async function requestPersistence() { try { return await navigator.storage?.persist?.(); } catch { return false; } }
