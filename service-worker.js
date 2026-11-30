/* NIGHTFALL — service worker.
   1) Guarda os arquivos do app para funcionar offline.
   2) Verifica lembretes em segundo plano quando o navegador permite (Periodic Background Sync).
   Não envia nada para a rede além de buscar os próprios arquivos do app. */
const VERSION = 'nightfall-1.1.0';
const SHELL = [
  './', './index.html', './manifest.json', './css/styles.css',
  './js/app.js', './js/db.js', './js/analytics.js',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

/* Rede primeiro (recebe atualizações quando online); sem rede, usa o cache. */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    try {
      // 'no-cache' = sempre confere com o servidor (resposta 304 é barata): evita rodar JS antigo após uma atualização
      const res = await fetch(req, { cache: 'no-cache' });
      if (res.ok) { const c = await caches.open(VERSION); c.put(req, res.clone()); }
      return res;
    } catch {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match('./index.html');
      return new Response('', { status: 504, statusText: 'Offline' });
    }
  })());
});

/* ---------- leitura do banco local (somente leitura + marca de lembrete enviado) ---------- */
function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('nightfall');
    r.onupgradeneeded = () => r.transaction.abort();      // o banco é criado só pelo app
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
const get = (db, store, key) => new Promise((res, rej) => { const q = db.transaction(store).objectStore(store).get(key); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
const putKV = (db, key, val) => new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(val, key); t.oncomplete = res; t.onerror = () => rej(t.error); });
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function isoWeek(d0) { const d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate()); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 3); const y = d.getFullYear(); const j = new Date(y, 0, 4); j.setDate(j.getDate() - ((j.getDay() + 6) % 7) + 3); return `${y}-W${pad(1 + Math.round((d - j) / 6048e5))}`; }

async function checkReminders() {
  let db; try { db = await openDB(); } catch { return; }
  const rm = Object.assign({ dailyOn: false, dailyTime: '21:00', weeklyOn: false, weeklyDay: 0, weeklyTime: '19:00' }, (await get(db, 'kv', 'settings'))?.reminders || {});
  const meta = Object.assign({}, await get(db, 'kv', 'notif') || {});
  const now = new Date(), t = ymd(now), w = isoWeek(now), hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  let changed = false;
  if (rm.dailyOn && hm >= rm.dailyTime && meta.daily !== t) {
    meta.daily = t; changed = true;
    const day = await get(db, 'days', t);
    if (!day || !Object.keys(day.values || {}).length)
      await self.registration.showNotification('NIGHTFALL', { body: 'Daily Log de hoje ainda em branco. Dois minutos.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'nf-diario', data: { route: 'diario' } });
  }
  if (rm.weeklyOn && now.getDay() === +rm.weeklyDay && hm >= rm.weeklyTime && meta.weekly !== w) {
    meta.weekly = w; changed = true;
    const rv = await get(db, 'reviews', w);
    if (!rv || rv.status !== 'done')
      await self.registration.showNotification('NIGHTFALL · Weekly Debrief', { body: 'Hora de olhar a semana com honestidade.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'nf-debrief', data: { route: 'debrief' } });
  }
  if (changed) { meta.updatedAt = Date.now(); await putKV(db, 'notif', meta); }
  db.close();
}
self.addEventListener('periodicsync', e => { if (e.tag === 'nf-reminder') e.waitUntil(checkReminders()); });

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const route = e.notification.data?.route || 'command';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) { c.postMessage({ route }); return c.focus(); }
    return self.clients.openWindow('./#' + route);
  }));
});
