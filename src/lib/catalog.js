// Title information (posters, IMDb ratings, episodes) comes from Cinemeta, a free public
// metadata service that needs no account or key and allows requests from any app.
const BASE = 'https://v3-cinemeta.strem.io';
const ROW_LIMIT = 40; // a row never shows more than this; keeps storage, memory and DOM small
const FRESH_MS = 6 * 3600e3; // older cached lists are shown at once, then quietly refreshed for next time
const STORE_PREFIX = 'fc-cat:';
const mem = new Map();

// ---- the worker (falls back to the main thread if this WebView can't run one) ----
let worker = null;
let workerBroken = false;
let seq = 0;
const waiting = new Map();
function getWorker() {
  if (worker || workerBroken || typeof Worker === 'undefined') return worker;
  try {
    worker = new Worker(new URL('./catalogWorker.js', import.meta.url));
    worker.onmessage = (e) => { const w = waiting.get(e.data.id); if (w) { waiting.delete(e.data.id); w(e.data); } };
    worker.onerror = () => { workerBroken = true; worker = null; waiting.forEach((w) => w({ ok: false, broken: true })); waiting.clear(); };
  } catch { workerBroken = true; worker = null; }
  return worker;
}
const keepFields = (m, type) => ({
  id: m.id, type: m.type || type, name: m.name, poster: m.poster, background: m.background, logo: m.logo,
  imdbRating: m.imdbRating, releaseInfo: m.releaseInfo || m.year, year: m.year,
  description: m.description ? String(m.description).slice(0, 260) : '',
  genres: m.genres || m.genre, moviedb_id: m.moviedb_id, imdb_id: m.imdb_id, runtime: m.runtime,
});
async function fetchDirect(url, kind, type, limit) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Catalog error ${res.status}`);
  const json = await res.json();
  if (kind === 'catalog') return (json.metas || []).filter((m) => m && m.poster && m.name).slice(0, limit).map((m) => keepFields(m, type));
  return json.meta || null;
}
function download(url, kind, type, limit = ROW_LIMIT) {
  const w = getWorker();
  if (!w) return fetchDirect(url, kind, type, limit);
  return new Promise((resolve, reject) => {
    const id = ++seq;
    const t = setTimeout(() => { waiting.delete(id); fetchDirect(url, kind, type, limit).then(resolve, reject); }, 20000);
    waiting.set(id, (r) => {
      clearTimeout(t);
      if (r.ok) resolve(r.data);
      else if (r.broken) fetchDirect(url, kind, type, limit).then(resolve, reject);
      else reject(new Error(r.error));
    });
    w.postMessage({ id, url, kind, type, limit });
  });
}

// ---- lasting cache: cached lists show instantly (even offline); fresh copies are fetched in the background ----
function readStored(path) {
  try { const v = localStorage.getItem(STORE_PREFIX + path); return v ? JSON.parse(v) : null; } catch { return null; }
}
function writeStored(path, data) {
  const put = () => localStorage.setItem(STORE_PREFIX + path, JSON.stringify({ at: Date.now(), data }));
  try { put(); } catch {
    // storage full: drop the oldest cached lists and try once more
    try {
      const keys = Object.keys(localStorage).filter((k) => k.startsWith(STORE_PREFIX));
      keys.map((k) => [k, (readStored(k.slice(STORE_PREFIX.length)) || {}).at || 0]).sort((a, b) => a[1] - b[1]).slice(0, Math.ceil(keys.length / 2)).forEach(([k]) => localStorage.removeItem(k));
      put();
    } catch {}
  }
}

function cached(path, kind, type) {
  if (mem.has(path)) return mem.get(path);
  const stored = readStored(path);
  const fetchFresh = () => download(BASE + path, kind, type).then((data) => { writeStored(path, data); return data; });
  let p;
  if (stored) {
    p = Promise.resolve(stored.data);
    if (Date.now() - stored.at > FRESH_MS) {
      // refresh for next time; the screen keeps what it already shows so nothing jumps or loses focus
      const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
      idle(() => fetchFresh().then((data) => mem.set(path, Promise.resolve(data))).catch(() => {}));
    }
  } else {
    p = fetchFresh();
    p.catch(() => mem.delete(path));
  }
  mem.set(path, p);
  return p;
}

export async function catalog(type, list = 'top', extra = {}) {
  const parts = Object.entries(extra).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  const path = `/catalog/${type}/${list}${parts.length ? '/' + parts.join('&') : ''}.json`;
  if (extra.search) {
    // searches aren't worth keeping, but still download off the main thread
    return download(BASE + path, 'catalog', type);
  }
  return cached(path, 'catalog', type);
}

export async function search(query) {
  if (!query.trim()) return [];
  const [movies, series] = await Promise.all([
    catalog('movie', 'top', { search: query }).catch(() => []),
    catalog('series', 'top', { search: query }).catch(() => []),
  ]);
  // interleave so the best match of each type shows first
  const out = [];
  for (let i = 0; i < Math.max(movies.length, series.length); i++) {
    if (movies[i]) out.push(movies[i]);
    if (series[i]) out.push(series[i]);
  }
  return out;
}

const metaMem = new Map();
export async function meta(type, id) {
  const path = `/meta/${type}/${id}.json`;
  if (!metaMem.has(path)) {
    const p = download(BASE + path, 'meta', type).then((m) => (m ? { ...m, type: m.type || type } : null));
    p.catch(() => metaMem.delete(path));
    metaMem.set(path, p);
    if (metaMem.size > 60) metaMem.delete(metaMem.keys().next().value);
  }
  return metaMem.get(path);
}

export function seasonsOf(m) {
  const map = new Map();
  for (const v of m?.videos || []) {
    if (v.season == null || v.number == null) continue;
    if (!map.has(v.season)) map.set(v.season, []);
    map.get(v.season).push(v);
  }
  for (const eps of map.values()) eps.sort((a, b) => a.number - b.number);
  return [...map.entries()].sort((a, b) => (a[0] === 0 ? 1 : b[0] === 0 ? -1 : a[0] - b[0]));
}

export function nextEpisode(m, season, episode) {
  const seasons = seasonsOf(m).filter(([s]) => s > 0);
  for (let i = 0; i < seasons.length; i++) {
    const [s, eps] = seasons[i];
    if (s !== season) continue;
    const idx = eps.findIndex((v) => v.number === episode);
    if (idx >= 0 && idx < eps.length - 1) return { season: s, episode: eps[idx + 1].number, video: eps[idx + 1] };
    if (seasons[i + 1]) return { season: seasons[i + 1][0], episode: seasons[i + 1][1][0].number, video: seasons[i + 1][1][0] };
  }
  return null;
}

export function bigPoster(url) {
  return url ? url.replace('/poster/small/', '/poster/medium/') : url;
}
export function bigBackground(url) {
  return url ? url.replace('/background/medium/', '/background/large/') : url;
}

export const GENRES = ['Action', 'Comedy', 'Thriller', 'Sci-Fi', 'Drama', 'Horror', 'Romance', 'Crime', 'Animation', 'Family', 'Documentary', 'Fantasy', 'Mystery', 'Adventure'];
export const KIDS_GENRES = ['Animation', 'Family'];
