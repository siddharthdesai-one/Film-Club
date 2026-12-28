// Data files sit beside index.html; resolve them from this script (in assets/) so deeper page addresses still work.
const dataUrl = (name) => { if (import.meta.env.DEV) return './' + name; try { return new URL(['..', name].join('/'), import.meta.url).href; } catch { return './' + name; } };
// Turns FMHY's site list + Film Club's direct players into ranked, playable sources for a title,
// checks which ones answer on this device's network, and keeps the FMHY list up to date.
import { DIRECT_PLAYERS, SERVERS, siteTemplateFor, fillTemplate } from '../data/registry.js';
import { parseFmhyVideo, FMHY_SOURCE_URL } from './fmhyParser.js';
import { getState, setDevice, setReach, modeOf } from './store.js';
import { platformId } from './platform.js';

const PLATFORM_ID = platformId();

const REFRESH_MS = 12 * 60 * 60 * 1000; // re-read fmhy.net/video twice a day
const REACH_TTL = 26 * 60 * 60 * 1000; // the idle daily check refreshes these

let bundled = null;
let seed = { hosts: {} };
let loading = null;
const listeners = new Set();

export function onSourcesChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export async function loadSources() {
  if (loading) return loading;
  loading = (async () => {
    try { bundled = await (await fetch(dataUrl('sources.json'))).json(); } catch { bundled = { sites: [], updatedAt: null }; }
    try { seed = await (await fetch(dataUrl('reachability.json'))).json(); } catch {}
    refreshFromFmhy(false);
    return current();
  })();
  return loading;
}

function current() {
  const cached = getState().device.fmhyCache;
  if (cached && (!bundled?.updatedAt || cached.updatedAt > bundled.updatedAt)) return cached;
  return bundled || { sites: [] };
}

export function currentSites() { return current().sites || []; }

export function sourcesInfo() {
  const c = current();
  return { updatedAt: c.updatedAt, count: c.sites?.length || 0, from: c === bundled ? 'bundled' : 'live', seedNetwork: seed.network, seedAt: seed.checkedAt };
}

/** Download fmhy.net/video's latest list (its Markdown source on GitHub) and use it if it parses. */
export async function refreshFromFmhy(force = true) {
  const cached = getState().device.fmhyCache;
  if (!force && cached && Date.now() - new Date(cached.fetchedAt).getTime() < REFRESH_MS) return false;
  try {
    const res = await fetch(FMHY_SOURCE_URL, { cache: 'no-store' });
    if (!res.ok) return false;
    const parsed = parseFmhyVideo(await res.text());
    if (parsed.sites.length < 20) return false;
    setDevice('fmhyCache', { ...parsed, updatedAt: parsed.parsedAt, fetchedAt: new Date().toISOString() });
    listeners.forEach((l) => l());
    return true;
  } catch {
    return false;
  }
}

// ---------- reachability ----------
const inflight = new Map();

/** Does this origin answer from here? (Blocked domains in India time out or fail TLS.) */
export function probe(origin, { force = false } = {}) {
  const host = new URL(origin).hostname;
  const known = getState().device.reach[host];
  if (!force && known && Date.now() - known.at < REACH_TTL) return Promise.resolve(known.ok);
  if (inflight.has(host)) return inflight.get(host);
  const p = (async () => {
    let ok = false;
    try {
      if (window.filmclub?.probe) ok = await window.filmclub.probe(origin);
      else {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 6000);
        await fetch(origin + '/', { mode: 'no-cors', cache: 'no-store', signal: ctrl.signal });
        clearTimeout(t);
        ok = true;
      }
    } catch { ok = false; }
    setReach(host, ok);
    inflight.delete(host);
    return ok;
  })();
  inflight.set(host, p);
  return p;
}

export function reachState(host) {
  const known = getState().device.reach[host];
  if (known && Date.now() - known.at < REACH_TTL) return known.ok ? 'ok' : 'blocked';
  if (seed.hosts && host in seed.hosts) return seed.hosts[host] ? 'seed-ok' : 'seed-blocked';
  return 'unknown';
}

// ---------- building the source list for one title ----------
function vars(meta, ep, settings, startAt) {
  return {
    tmdb: meta.moviedb_id, imdb: meta.imdb_id || meta.id, s: ep?.season, e: ep?.episode,
    t: startAt ? Math.floor(startAt) : '', lang: settings.subtitleLang || 'en',
  };
}

/**
 * Returns websites (groups), each with servers that can open this title.
 * Direct players come first as one group; FMHY sites follow in FMHY's own order.
 */
export function sourceGroups(meta, ep, settings, startAt = 0) {
  const isTv = meta.type === 'series';
  const v = vars(meta, ep, settings, startAt);
  const groups = [];

  const directServers = [];
  for (const p of DIRECT_PLAYERS) {
    const tpl = isTv ? p.tv : p.movie;
    if (!tpl) continue;
    if (tpl.includes('{tmdb}') && !v.tmdb) continue;
    p.servers.forEach((base, i) => {
      const host = new URL(base).hostname;
      directServers.push({
        key: `direct:${p.id}:${host}`, kind: 'direct', siteId: p.id, siteName: p.name,
        label: p.servers.length > 1 ? `${p.name} · Server ${i + 1}` : p.name,
        origin: new URL(base).origin, host, url: fillTemplate(base, tpl, v),
        subtitles: p.subtitles, quality: p.quality, star: 0, deep: true, progressEvents: !!p.progressEvents,
        mode: p.mode || 'embed', priority: p.priority ?? 50, mirror: i, enabledByDefault: p.enabled !== false,
        format: p.format, codecs: p.codecs,
      });
    });
  }
  groups.push({ id: 'direct', name: 'Film Club direct players', kind: 'direct', note: 'Plays inside Film Club with the cleanest controls', servers: directServers });

  for (const site of current().sites || []) {
    const servers = site.servers.map((srv, i) => {
      const tpl = siteTemplateFor(site, srv.host);
      const path = tpl && (isTv ? tpl.tv : tpl.movie);
      const deep = !!(path && v.tmdb);
      let url = srv.url;
      if (deep) { try { url = fillTemplate(new URL(srv.url).origin, path, v); } catch {} }
      return {
        key: `site:${site.id}:${srv.host}`, kind: 'site', siteId: site.id, siteName: site.name,
        label: `Server ${i + 1} · ${srv.host}`, origin: (() => { try { return new URL(srv.url).origin; } catch { return srv.url; } })(),
        host: srv.host, url, deep, estimated: tpl?.estimated, episodeLevel: tpl?.episodeLevel !== false,
        subtitles: site.features.subtitles, quality: site.features.quality, star: site.star, popupFree: site.features.popupFree,
      };
    });
    groups.push({ id: site.id, name: site.name, kind: 'site', section: site.section, star: site.star, features: site.features, servers });
  }
  return groups;
}

export const REST_AFTER_FAILS = 3; // a server that fails this many times in a row rests...
export const REST_MS = 6 * 3600e3; // ...for this long (it stays in the list, just at the back)

export function isResting(key) {
  const st = getState().device.sourceStats[key];
  return !!(st && (st.streak || 0) >= REST_AFTER_FAILS && Date.now() - (st.last || 0) < REST_MS);
}

/** Is this player switched on (Settings > Servers), and where did the person put it in the order? */
export function serverPref(siteId) {
  const def = SERVERS.find((x) => x.id === siteId);
  const p = getState().device.serverPrefs?.[siteId] || {};
  return { enabled: p.enabled ?? (def ? def.enabled !== false : true), order: p.order ?? null };
}

/**
 * Start from the configured order (servers.json, or the person's own order from Settings), then move
 * servers up or down by what this TV has seen: success rate, how fast they start, how much they buffer,
 * whether they answer on this network. Direct video links (app player) beat embeds for the same title.
 */
function score(c, settings) {
  const stats = getState().device.sourceStats[c.key] || { ok: 0, fail: 0 };
  const pref = serverPref(c.siteId);
  let s = c.kind === 'direct' ? 100 : c.deep ? 55 + c.star * 10 : 0;
  if (c.kind === 'direct') s += pref.order != null ? 400 - pref.order * 40 : 200 - (c.priority || 50) * 8;
  if (c.mode === 'app') s += 30;
  if (c.mirror) s -= c.mirror * 2;
  if (c.kind === 'direct' && getState().device.lastGood?.[c.siteId] === c.key) s += 12; // the server of this player that worked last time
  if (stats.remoteOk === false) s -= 300; // couldn't be used with a remote on this TV: last
  // what this platform found the server's player can do: Film Club controls, skipping and subtitles rank higher
  // (small amounts, so a server that plays reliably still beats one that can skip but often fails)
  const md = c.kind === 'direct' ? modeOf(PLATFORM_ID, c.siteId) : null;
  if (md) {
    if (md.mode === 'b') s += 10;
    if (md.seek === true) s += 8; else if (md.seek === false) s -= 10;
    if (md.subs > 0) s += 6;
  }
  if (settings.subtitles && c.subtitles) s += 15;
  if (c.quality === '4K' && settings.preferQuality === '4K') s += 6;
  // what this device measured: fast-starting, smooth players rise; slow or buffering ones sink
  if (stats.startup != null) s += 12 - Math.min(stats.startup, 30) * 1.2;
  if (stats.buffering != null) s -= Math.min(stats.buffering, 60) * 1.5;
  if (c.popupFree) s += 5;
  if (c.estimated) s -= 8;
  if (c.kind === 'site' && c.isTv && !c.episodeLevel) s -= 20;
  s += Math.min(stats.ok, 5) * 8 - Math.min(stats.fail, 5) * 18;
  if (stats.lastOk === false && Date.now() - (stats.last || 0) < 3 * 3600e3) s -= 25;
  if (isResting(c.key)) s -= 600;
  const r = reachState(c.host);
  if (r === 'blocked') s -= 1000;
  else if (r === 'seed-blocked') s -= 40;
  else if (r === 'ok') s += 10;
  else if (r === 'seed-ok') s += 5;
  return s;
}

/**
 * Video players that play the title inside Film Club's player, best first. Full FMHY websites are left out:
 * they would put a whole website (menus, search, home page) inside the player instead of the video.
 */
export function rankedCandidates(groups, settings, isTv) {
  const all = groups.flatMap((g) => g.servers.map((s) => ({ ...s, isTv })));
  return all
    .filter((c) => c.kind === 'direct' && serverPref(c.siteId).enabled && playableHere(c))
    .map((c) => ({ ...c, score: score(c, settings) }))
    .sort((a, b) => b.score - a.score);
}

/** Can this device decode HEVC (H.265)? Windows only can with the HEVC extension and a supporting graphics card. */
let hevc = null;
export function hevcSupported() {
  if (hevc != null) return hevc;
  try {
    const t = 'video/mp4; codecs="hvc1.1.6.L93.B0"';
    hevc = !!(window.MediaSource?.isTypeSupported?.(t) || document.createElement('video').canPlayType(t));
  } catch { hevc = false; }
  return hevc;
}

/** App-player links: only use formats this device can decode (checked before playback starts). */
export function playableHere(c) {
  if (c.mode !== 'app') return true;
  // DASH needs a player library Film Club doesn't include; HEVC/H.265 isn't installed on every Windows PC
  if (c.format === 'dash' || /\.mpd(\?|$)/i.test(c.url)) return false;
  if (/hvc1|hev1/i.test(c.codecs || '') && !hevcSupported()) return false;
  const v = document.createElement('video');
  const isHls = c.format === 'hls' || /\.m3u8(\?|$)/i.test(c.url);
  const type = isHls ? 'application/vnd.apple.mpegurl' : c.format === 'webm' ? 'video/webm' : 'video/mp4';
  const full = c.codecs ? `${type}; codecs="${c.codecs}"` : type;
  if (window.MediaSource?.isTypeSupported && !isHls && c.codecs) return window.MediaSource.isTypeSupported(full);
  return v.canPlayType(full) !== '';
}

/**
 * A lightweight availability check of the best few (one small request each, never the video itself).
 * Servers that answer keep their order; ones that don't move to the back (not removed: a check can be wrong).
 */
export async function pickPlayable(candidates, max = 6) {
  const top = candidates.slice(0, max);
  const results = await Promise.all(top.map((c) => probe(c.origin)));
  const good = top.filter((_, i) => results[i]);
  const bad = top.filter((_, i) => !results[i]);
  return good.concat(candidates.slice(max), bad);
}

/** Settings > Servers > Test: does the server answer from here, and how fast? */
export async function testServer(origin) {
  const t0 = performance.now();
  const ok = await probe(origin, { force: true });
  return { ok, ms: Math.round(performance.now() - t0) };
}
