// Local, per-device storage: profiles and everything each profile owns
// (My List, Continue Watching, ratings, settings). Nothing leaves the device.
import { useSyncExternalStore } from 'react';

const KEY = 'filmclub:v1';
const listeners = new Set();

export const AVATARS = [
  { bg: 'linear-gradient(135deg,#e50914,#7a0610)', face: '😎' },
  { bg: 'linear-gradient(135deg,#1f80e0,#0b3c7a)', face: '🙂' },
  { bg: 'linear-gradient(135deg,#f5b50a,#a45b00)', face: '😺' },
  { bg: 'linear-gradient(135deg,#21b573,#0b5e3a)', face: '🐼' },
  { bg: 'linear-gradient(135deg,#9b51e0,#4b1b7a)', face: '👾' },
  { bg: 'linear-gradient(135deg,#f2617a,#8a1d3a)', face: '🦊' },
  { bg: 'linear-gradient(135deg,#2ec4d6,#0d5b66)', face: '🐧' },
  { bg: 'linear-gradient(135deg,#6b7280,#262a31)', face: '🎬' },
];

export const DEFAULT_SETTINGS = {
  subtitles: true,          // prefer sources that offer subtitles
  subtitleLang: 'en',
  autoPick: true,           // choose the source automatically
  autoNext: true,           // play the next episode automatically
  preferQuality: '4K',
  strictPopups: false,      // browser only: sandbox players (stops pop-ups, but some players refuse to load)
  appControls: true,        // put Film Club's controls on a server's video when its own can be hidden (mode B)
  subSize: 'medium',        // subtitles Film Club draws: small | medium | large | xl
  subBg: 'shadow',          // none | shadow | box
  subPos: 'bottom',         // bottom | raised
  subOffset: 0,             // seconds, in 0.25 s steps (positive = later)
};

function blank() {
  return { profiles: [], current: null, data: {}, device: { tvMode: null, sourceStats: {}, fmhyCache: null, reach: {}, serverPrefs: {}, lastGood: {}, playModes: {} } };
}

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const b = blank(); const v = JSON.parse(raw); return { ...b, ...v, device: { ...b.device, ...(v.device || {}) } }; }
  } catch {}
  return blank();
}

// Writing everything to storage is the slow part, so it happens once things go quiet (and when the app
// is put away), never on every change while someone is moving around.
let saveTimer = null;
function flush() {
  clearTimeout(saveTimer); saveTimer = null;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
}
function save() {
  if (!saveTimer) saveTimer = setTimeout(flush, 600);
  listeners.forEach((l) => l());
}
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
}

// Copy before changing so React sees new objects. The big FMHY list is replaced, never edited, so it isn't copied.
// (JSON copy instead of structuredClone: older Android TV WebViews don't have structuredClone.)
function cloneState(s) {
  const big = s.device.fmhyCache;
  const copy = JSON.parse(JSON.stringify({ ...s, device: { ...s.device, fmhyCache: null } }));
  copy.device.fmhyCache = big;
  return copy;
}

export function update(fn) {
  const draft = cloneState(state);
  state = fn(draft) || draft;
  save();
}

export function getState() { return state; }

export function useStore(selector) {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => selector(state),
  );
}

// ---------- profiles ----------
export function createProfile({ name, avatar = 0, kids = false }) {
  const id = Math.random().toString(36).slice(2, 10);
  update((s) => {
    s.profiles.push({ id, name: name.trim() || 'Viewer', avatar, kids });
    s.data[id] = { myList: [], progress: {}, ratings: {}, settings: { ...DEFAULT_SETTINGS } };
  });
  return id;
}

export function editProfile(id, patch) {
  update((s) => { const p = s.profiles.find((x) => x.id === id); if (p) Object.assign(p, patch); });
}

export function deleteProfile(id) {
  update((s) => {
    s.profiles = s.profiles.filter((p) => p.id !== id);
    delete s.data[id];
    if (s.current === id) s.current = null;
  });
}

export function selectProfile(id) { update((s) => { s.current = id; }); }

export function currentProfile(s = state) { return s.profiles.find((p) => p.id === s.current) || null; }

function pdata(s) {
  if (!s.current) return null;
  if (!s.data[s.current]) s.data[s.current] = { myList: [], progress: {}, ratings: {}, settings: { ...DEFAULT_SETTINGS } };
  const d = s.data[s.current];
  d.settings = { ...DEFAULT_SETTINGS, ...d.settings };
  return d;
}

export function useProfileData() {
  return useStore((s) => (s.current ? s.data[s.current] : null));
}

export function useSettings() {
  const d = useStore((s) => (s.current ? s.data[s.current] : null));
  return { ...DEFAULT_SETTINGS, ...(d?.settings || {}) };
}

export function setSetting(key, value) { update((s) => { const d = pdata(s); if (d) d.settings[key] = value; }); }

// ---------- My List ----------
export function slim(meta) {
  return {
    id: meta.id, type: meta.type, name: meta.name, poster: meta.poster, background: meta.background,
    logo: meta.logo, imdbRating: meta.imdbRating, releaseInfo: meta.releaseInfo || meta.year,
    moviedb_id: meta.moviedb_id, genres: meta.genres || meta.genre, runtime: meta.runtime,
  };
}

export function toggleMyList(meta) {
  update((s) => {
    const d = pdata(s); if (!d) return;
    const i = d.myList.findIndex((m) => m.id === meta.id);
    if (i >= 0) d.myList.splice(i, 1); else d.myList.unshift(slim(meta));
  });
}

export function rate(id, value) {
  update((s) => { const d = pdata(s); if (d) { if (d.ratings[id] === value) delete d.ratings[id]; else d.ratings[id] = value; } });
}

// ---------- Continue Watching ----------
// progress[titleId] = { meta, season, episode, position, duration, estimated, updatedAt, finished }
export function saveProgress(meta, info) {
  update((s) => {
    const d = pdata(s); if (!d) return;
    const prev = d.progress[meta.id] || {};
    const entry = { ...prev, ...info, meta: slim(meta), updatedAt: Date.now() };
    if (entry.duration && entry.position / entry.duration > 0.93) entry.finished = true;
    else if (info.position != null) entry.finished = false;
    d.progress[meta.id] = entry;
    const epKey = info.season != null ? `${info.season}:${info.episode}` : null;
    if (epKey) {
      entry.episodes = entry.episodes || {};
      entry.episodes[epKey] = { position: entry.position, duration: entry.duration, finished: entry.finished };
    }
  });
}

export function removeProgress(id) { update((s) => { const d = pdata(s); if (d) delete d.progress[id]; }); }

// ---------- device-wide source memory (shared by profiles on this device) ----------
export function recordSourceResult(key, ok, siteId) {
  update((s) => {
    const st = s.device.sourceStats[key] || { ok: 0, fail: 0, last: 0 };
    if (ok) { st.ok += 1; st.streak = 0; } else { st.fail += 1; st.streak = (st.streak || 0) + 1; }
    st.last = Date.now();
    st.lastOk = ok;
    s.device.sourceStats[key] = st;
    if (ok && siteId) s.device.lastGood[siteId] = key; // remember which server of this player worked last
  });
}

/** Settings > Servers: on/off and order for each player (by id). */
export function setServerPref(id, patch) {
  update((s) => { s.device.serverPrefs[id] = { ...(s.device.serverPrefs[id] || {}), ...patch }; });
}
export function setServerOrder(ids) {
  update((s) => { ids.forEach((id, i) => { s.device.serverPrefs[id] = { ...(s.device.serverPrefs[id] || {}), order: i }; }); });
}
export function resetServerPrefs() { update((s) => { s.device.serverPrefs = {}; }); }

/** Search: the last few searches of this profile. */
export function addRecentSearch(q) {
  const t = q.trim();
  if (t.length < 2) return;
  update((s) => {
    const d = pdata(s); if (!d) return;
    d.recentSearches = [t, ...(d.recentSearches || []).filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 8);
  });
}
export function clearRecentSearches() { update((s) => { const d = pdata(s); if (d) d.recentSearches = []; }); }

/** How a player actually did on this device: seconds until the video started, and seconds spent buffering. */
export function recordPlayback(key, { startup, buffering }) {
  update((s) => {
    const st = s.device.sourceStats[key] || { ok: 0, fail: 0, last: 0 };
    const ema = (old, v) => (old == null ? v : old * 0.6 + v * 0.4);
    if (startup != null) st.startup = Math.round(ema(st.startup, startup) * 10) / 10;
    if (buffering != null) st.buffering = Math.round(ema(st.buffering, buffering) * 10) / 10;
    st.last = Date.now();
    s.device.sourceStats[key] = st;
  });
}

export function setReach(host, ok) {
  update((s) => { s.device.reach[host] = { ok, at: Date.now() }; });
}

export function setDevice(key, value) { update((s) => { s.device[key] = value; }); }

/**
 * Which player mode a server ended up in on this platform, and what its video supported. Kept per server AND
 * per platform (the same server can work differently in the TV app and the desktop app).
 */
export function recordMode(platform, siteId, info) {
  update((s) => {
    const all = s.device.playModes || (s.device.playModes = {});
    const mine = all[platform] || (all[platform] = {});
    mine[siteId] = { ...(mine[siteId] || {}), ...info, at: Date.now() };
  });
}
export function modeOf(platform, siteId) { return getState().device.playModes?.[platform]?.[siteId] || null; }
