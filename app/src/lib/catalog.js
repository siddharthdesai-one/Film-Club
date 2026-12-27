// Title information (posters, IMDb ratings, episodes) comes from Cinemeta, a free public
// metadata service that needs no account or key and allows requests from any app.
const BASE = 'https://v3-cinemeta.strem.io';
const cache = new Map();

async function getJSON(path) {
  if (cache.has(path)) return cache.get(path);
  const p = (async () => {
    const ses = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('cm:' + path) : null;
    if (ses) return JSON.parse(ses);
    const res = await fetch(BASE + path);
    if (!res.ok) throw new Error(`Catalog error ${res.status}`);
    const json = await res.json();
    try { sessionStorage.setItem('cm:' + path, JSON.stringify(json)); } catch {}
    return json;
  })();
  cache.set(path, p);
  p.catch(() => cache.delete(path));
  return p;
}

const clean = (m) => m && m.poster && m.name;

export async function catalog(type, list = 'top', extra = {}) {
  const parts = Object.entries(extra).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  const path = `/catalog/${type}/${list}${parts.length ? '/' + parts.join('&') : ''}.json`;
  const json = await getJSON(path);
  return (json.metas || []).filter(clean).map((m) => ({ ...m, type: m.type || type }));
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

export async function meta(type, id) {
  const json = await getJSON(`/meta/${type}/${id}.json`);
  return json.meta ? { ...json.meta, type: json.meta.type || type } : null;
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
