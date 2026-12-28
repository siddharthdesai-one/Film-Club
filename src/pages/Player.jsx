import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { meta as loadMeta, nextEpisode, seasonsOf } from '../lib/catalog.js';
import { getState, saveProgress, recordSourceResult, recordPlayback, recordMode, modeOf, useSettings } from '../lib/store.js';
import { sourceGroups, rankedCandidates, pickPlayable } from '../lib/sources.js';
import { pushBack, pushKeyHandler, goBack } from '../lib/spatialNav.js';
import { isElectron, tvModeEnabled, platformId } from '../lib/platform.js';
import { cleanCueText, parseSubtitles } from '../lib/subtitles.js';
import { IconLeft } from '../components/Icons.jsx';
import AppPlayer from '../player/AppPlayer.jsx';
import Controls from '../player/Controls.jsx';
import { useSubs } from '../player/subs.jsx';
import { useKeepAwake } from '../player/desktop.js';

/*
 * One player at a time, and one mode per video (the first that works):
 *  A. Film Club player: a direct video/HLS link plays in Film Club's own <video> with Film Club's controls.
 *  B. Film Club controls on the site's video: only the server's player page is available, but the bridge
 *     inside it can drive its video and hide its controls with the player's own settings. Film Club's controls
 *     then work that same video (no second copy is loaded) and Film Club draws the one subtitle layer.
 *  C. Site player: the server's player can't be driven or its controls can't be hidden. It fills the screen
 *     with its own controls and Film Club draws nothing over it; remote keys go straight into it.
 * B starts as C and switches only once the bridge confirms the site's controls are hidden, so two sets of
 * controls never show. The old player (page, video, audio, network) is torn down before the next starts,
 * and nothing is ever loaded in the background.
 */
const LOAD_LIMIT = 12000; // the server's page itself didn't load
const START_LIMIT = 8000; // loaded, but the video didn't start
const BUFFER_LIMIT = 12; // seconds of buffering in a row before moving to the next server
const SUCCESS_AFTER = 120000;
const HIDE_AFTER = 4000;

const search = typeof location !== 'undefined' ? location.search : '';
const DEMO = /[?&]demo\b/.test(search);
const TEST = DEMO ? (/[?&]testembeds\b/.test(search) ? 'embeds' : /[?&]testswitch\b/.test(search) ? 'switch' : /[?&]testapp\b/.test(search) ? 'app' : /[?&]testsite\b/.test(search) ? 'site' : null) : null;
const PLATFORM = platformId();
const SAMPLE = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4';

// Can Film Club read what an embedded player is doing? (The desktop and TV apps put a small bridge script in it.)
const bridgePresent = () => isElectron || !!window.__fcBridgeReady || (TEST && TEST !== 'app');

function testQueue() {
  const base = new URL('test/', location.href.split('#')[0]).href;
  const mk = (id, label, url, mode) => ({
    key: `test:${id}`, kind: 'direct', siteId: `test-${id}`, siteName: label, label, url, mode,
    host: new URL(url).hostname, origin: new URL(url).origin, quality: '720p', test: true,
  });
  if (TEST === 'app') return [{ ...mk('app', 'Sample video', base + 'sample.webm', 'app'), subs: [{ url: base + 'sample.en.vtt', lang: 'en', label: 'English' }] }, mk('app2', 'Sample video (backup)', SAMPLE, 'app')];
  // a site player Film Club can take over (B), one it can't (C), and a live stream (B, no rewind)
  if (TEST === 'site') return [mk('b', 'Test site player', base + 'site.html', 'embed'), mk('c', 'Test custom player', base + 'site.html?custom', 'embed'), mk('live', 'Test live stream', base + 'ok.html?live', 'embed')];
  if (TEST === 'switch') return Array.from({ length: 12 }, (_, i) => mk(`s${i + 1}`, `Test server ${i + 1}`, `${base}ok.html?n=${i + 1}`, 'embed'));
  return [mk('fail', 'Test server 1 (broken)', base + 'fail.html', 'embed'), mk('ok', 'Test server 2', base + 'ok.html', 'embed')];
}

function minutes(runtime) {
  const n = parseInt(runtime, 10);
  return Number.isFinite(n) ? n * 60 : null;
}

// Some players also report playback themselves; read time and duration from whatever shape they use.
function readPlayerMessage(raw) {
  let d = raw;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return null; } }
  if (!d || typeof d !== 'object' || d.__fc) return null;
  const inner = d.data && typeof d.data === 'object' ? d.data : d;
  const ev = String(inner.event || d.event || d.type || '').toLowerCase();
  const pick = (...keys) => { for (const k of keys) { const v = Number(inner[k] ?? d[k]); if (Number.isFinite(v) && v >= 0) return v; } return null; };
  const time = pick('currentTime', 'current_time', 'time', 'position', 'timestamp');
  const duration = pick('duration', 'totalDuration', 'total');
  if (time == null && !/end|complete|finish/.test(ev)) return null;
  return { time, duration, ended: /ended|complete|finish/.test(ev) };
}

export default function Player() {
  const { type, id } = useParams();
  const loc = useLocation();
  const nav = useNavigate();
  const settings = useSettings();
  const q = new URLSearchParams(loc.search);
  const season = q.has('s') ? Number(q.get('s')) : null;
  const episode = q.has('e') ? Number(q.get('e')) : null;
  const chosen = q.get('src');
  const ep = season != null ? { season, episode } : null;
  const tv = tvModeEnabled();

  const [m, setM] = useState(null);
  const [queue, setQueue] = useState([]);
  const [current, setCurrent] = useState(null);
  const [phase, setPhase] = useState('finding'); // finding | loading | playing | failed
  const [failNote, setFailNote] = useState('');
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && navigator.onLine === false);
  const [attempt, setAttempt] = useState(0);
  // embeds: 'c' = the site's own player, 'b' = Film Club's controls on the site's video
  const [embedMode, setEmbedMode] = useState('c');
  const [bst, setBst] = useState(null); // what the site's video is doing (mode B)
  const [bcaps, setBcaps] = useState(null); // what it supports
  const [cueTick, setCueTick] = useState(0);
  const [framePlaying, setFramePlaying] = useState(false);

  const frame = useRef(null);
  const tried = useRef(new Set());
  const timers = useRef({});
  const startedAt = useRef(0);
  const watchStart = useRef(0);
  const bufSecs = useRef(0);
  const lastState = useRef(null);
  const lastReport = useRef({ time: null, duration: null, at: 0 });
  const successSent = useRef(false);
  const touched = useRef(false);
  const hello = useRef(false);
  const pendingSeek = useRef(null);
  const curRef = useRef(null);
  const queueRef = useRef([]);
  const endedOnce = useRef(false);
  const alive = useRef(true);
  const takeoverAsked = useRef(false);
  const embedRef = useRef('c');
  const bcues = useRef({}); // subtitle lines sent by the bridge, per track
  const suspended = useRef(null); // TV: the player was released while the app was in the background
  useEffect(() => () => { alive.current = false; }, []);

  // where to resume
  const startAt = useMemo(() => {
    const prog = getState().data[getState().current]?.progress?.[id];
    if (!prog || prog.finished) return 0;
    if (ep && (prog.season !== ep.season || prog.episode !== ep.episode)) {
      const e = prog.episodes?.[`${ep.season}:${ep.episode}`];
      return e && !e.finished ? Math.max(0, (e.position || 0) - 5) : 0;
    }
    return Math.max(0, (prog.position || 0) - 5);
  }, [id, season, episode]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let live = true;
    loadMeta(type, id).then((r) => live && setM(r)).catch(() => { if (live) { setFailNote('Couldn’t load this title. Check your connection.'); setPhase('failed'); } });
    return () => { live = false; };
  }, [type, id]);

  // the subtitle language as it was when this title started: picking subtitles in the player must never
  // rebuild the server list (that would restart the video)
  const langAtStart = useMemo(() => settings.subtitleLang, [type, id, season, episode]); // eslint-disable-line react-hooks/exhaustive-deps
  const groups = useMemo(() => (m ? sourceGroups(m, ep, { ...settings, subtitleLang: langAtStart }, startAt) : []), [m, season, episode, langAtStart, startAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearTimers = () => { Object.values(timers.current).forEach(clearTimeout); timers.current = {}; };
  const position = () => lastReport.current.time ?? (startedAt.current ? startAt + (Date.now() - watchStart.current) / 1000 : startAt);

  // the same server's link, but starting at a given second (for carrying the position over when switching)
  const urlAt = (cand, at) => {
    if (cand.test || !m || !at || Math.abs(at - startAt) < 5) return cand.url;
    const s = sourceGroups(m, ep, settings, at).find((g) => g.id === 'direct')?.servers.find((x) => x.key === cand.key);
    return s?.url || cand.url;
  };

  const noteSmoothness = () => {
    if (curRef.current && startedAt.current) recordPlayback(curRef.current.key, { buffering: bufSecs.current });
  };

  // Stop and remove the current player completely (page, video, audio, network) before anything else starts.
  const destroy = () => {
    clearTimers();
    noteSmoothness();
    try { if (frame.current) frame.current.src = 'about:blank'; } catch {}
    curRef.current = null;
    setCurrent(null);
  };

  const start = (cand, at = null) => {
    destroy();
    tried.current.add(cand.key);
    startedAt.current = 0; bufSecs.current = 0; lastState.current = null; touched.current = false; hello.current = false;
    successSent.current = false; endedOnce.current = false;
    takeoverAsked.current = false; bcues.current = {};
    setEmbedMode('c'); embedRef.current = 'c'; setBst(null); setBcaps(null); setFramePlaying(false);
    lastReport.current = { time: null, duration: null, at: 0 };
    pendingSeek.current = at && at > 5 ? at : null;
    setPhase('loading');
    // a short gap so the old player is gone (unmounted, decoder released) before the new one is created
    timers.current.mount = setTimeout(() => {
      if (!alive.current) return;
      const c = { ...cand, url: cand.mode === 'app' ? cand.url : urlAt(cand, at), at: at ?? startAt };
      curRef.current = c;
      watchStart.current = Date.now();
      setCurrent(c);
      if (c.mode !== 'app') timers.current.load = setTimeout(() => fail(c, 'didn’t load'), LOAD_LIMIT);
    }, 80);
  };

  // A server failed: note it, close it, then try the next one not yet tried in this attempt (never loops).
  const fail = (cand, why, at = null) => {
    if (!cand || curRef.current?.key !== cand.key) return;
    recordSourceResult(cand.key, false, cand.siteId);
    if (!startedAt.current && why !== 'buffers too much') recordPlayback(cand.key, { startup: 30 });
    // "Pick the best player for me" off in Settings: no automatic switching, the person chooses
    const nextOne = settings.autoPick !== false ? queueRef.current.find((c) => !tried.current.has(c.key)) : null;
    if (nextOne) { start(nextOne, at ?? (startedAt.current ? position() : null)); return; }
    destroy();
    setFailNote(`${cand.label} ${why}.`);
    setPhase('failed');
  };

  // pick the order and start the best server
  const begin = useCallback(async () => {
    tried.current = new Set();
    setFailNote('');
    setPhase('finding');
    if (TEST) {
      let tq = testQueue();
      const pick = tq.find((c) => c.key === chosen);
      if (pick) tq = [pick, ...tq.filter((c) => c !== pick)];
      queueRef.current = tq; setQueue(tq); start(tq[0], startAt || null); return;
    }
    const ranked = rankedCandidates(groups, settings, m.type === 'series');
    let ordered = await pickPlayable(ranked);
    if (!alive.current) return;
    if (chosen) {
      const pick = ordered.find((c) => c.key === chosen) || groups.flatMap((g) => g.servers).find((c) => c.key === chosen);
      if (pick) ordered = [pick, ...ordered.filter((c) => c.key !== chosen)];
    }
    // for the same title, a direct video link (app player) goes before embeds
    ordered = [...ordered.filter((c) => c.mode === 'app'), ...ordered.filter((c) => c.mode !== 'app')];
    queueRef.current = ordered;
    setQueue(ordered);
    if (ordered[0]) start(ordered[0], startAt || null);
    else { setFailNote('No servers are switched on or reachable on this network.'); setPhase('failed'); }
  }, [groups, settings, m, chosen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!m) return undefined;
    begin();
    return () => destroy();
  }, [m, groups, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  // progress saving
  const persist = useCallback(() => {
    const cur = curRef.current;
    if (!m || !cur || !startedAt.current && lastReport.current.time == null && Date.now() - watchStart.current < 20000) return;
    const r = lastReport.current;
    let pos; let duration; let estimated = false;
    if (r.time != null) { pos = r.time; duration = r.duration || null; } else {
      pos = startAt + (Date.now() - watchStart.current) / 1000;
      duration = ep ? (minutes(m.runtime) || 45 * 60) : (minutes(m.runtime) || 110 * 60);
      estimated = true;
    }
    if (pos < 15) return;
    saveProgress(m, { season: ep?.season ?? null, episode: ep?.episode ?? null, position: pos, duration, estimated, source: cur.key });
  }, [m, startAt, season, episode]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setInterval(() => {
      if (phase !== 'playing') return;
      persist();
      const cur = curRef.current;
      if (cur && !successSent.current && Date.now() - watchStart.current > SUCCESS_AFTER) { successSent.current = true; recordSourceResult(cur.key, true, cur.siteId); }
    }, 10000);
    return () => { clearInterval(t); persist(); };
  }, [persist, phase]);

  const next = m && ep ? nextEpisode(m, ep.season, ep.episode) : null;
  const goNext = useCallback(() => {
    if (!next) return;
    persist();
    nav(`/watch/${type}/${id}?s=${next.season}&e=${next.episode}`, { replace: true });
  }, [next, persist, nav, type, id]);

  // Back always leaves to the title's details page
  const exit = useCallback(() => {
    persist();
    destroy();
    if ((window.history.state?.idx || 0) > 0) nav(-1);
    else nav(`/browse?title=${type}:${id}`, { replace: true });
  }, [persist, nav, type, id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- what the playback reports (app player events, or the bridge inside an embed) ----------
  const onStarted = () => {
    if (startedAt.current) return;
    const cur = curRef.current;
    startedAt.current = Date.now();
    clearTimeout(timers.current.start);
    setPhase('playing');
    if (cur) recordPlayback(cur.key, { startup: (Date.now() - watchStart.current) / 1000 });
  };
  const onTime = (t, d) => {
    if (t > 0) lastReport.current = { time: t, duration: d || lastReport.current.duration, at: Date.now() };
    const cur = curRef.current;
    if (cur && !successSent.current && t > (cur.at || 0) + 30) { successSent.current = true; recordSourceResult(cur.key, true, cur.siteId); }
  };
  const onEnded = () => {
    if (endedOnce.current) return;
    endedOnce.current = true;
    persist();
    if (settings.autoNext && next) goNext();
  };

  // is this message from the current player's page (or a frame inside it)? Others are ignored.
  const fromCurrent = (src) => {
    const top = frame.current?.contentWindow;
    if (!top || !src) return false;
    let w = src;
    for (let i = 0; i < 6 && w; i++) { if (w === top) return true; try { if (w === w.parent) break; w = w.parent; } catch { return false; } }
    return false;
  };
  const cmd = (a, extra = {}) => { try { frame.current?.contentWindow?.postMessage({ __fc: 'cmd', a, ...extra }, '*'); } catch {} };

  // messages from inside an embedded player
  useEffect(() => {
    const onMsg = (e) => {
      const d = e.data;
      const cur = curRef.current;
      if (!cur || cur.mode === 'app') return;
      const ours = d && d.__fc && fromCurrent(e.source);
      if (d && d.__fc && !ours) return;
      if (d && d.__fc === 'back') { goBack(); return; }
      if (d && d.__fc === 'touch') { touched.current = true; return; }
      if (d && d.__fc === 'hello') {
        // the server's page is there (its "loaded" event can wait on slow ads): from now its video has 15 s to show up
        if (!hello.current) {
          hello.current = true;
          clearTimeout(timers.current.load);
          if (!timers.current.start) armStart(cur, START_LIMIT + 7000);
        }
        return;
      }
      if (d && d.__fc === 'caps') {
        setBcaps(d);
        // B: ask the bridge to hide the site's controls once the real video (not an ad) is there
        const real = d.d > 100 || (d.live && d.live.length === 2) || (cur.test && d.d > 0);
        if (!takeoverAsked.current && real && settings.appControls !== false) { takeoverAsked.current = true; cmd('takeover'); }
        if (d.taken) recordMode(PLATFORM, cur.siteId, { mode: 'b', seek: !!d.seek, subs: (d.tracks || []).length, audio: (d.audio || []).length, quality: (d.quality || []).length, lib: d.lib });
        return;
      }
      if (d && d.__fc === 'takeover') {
        if (d.ok) {
          setEmbedMode('b');
          embedRef.current = 'b';
        } else {
          // the site's controls can't be hidden (or came back): the site's own player, with nothing drawn over it
          recordMode(PLATFORM, cur.siteId, { mode: 'c', why: d.why, lib: d.lib });
          if (embedRef.current === 'b') { embedRef.current = 'c'; setEmbedMode('c'); }
        }
        return;
      }
      if (d && d.__fc === 'cuesraw') { bcues.current[d.id] = d.site ? 'site' : parseSubtitles(d.text); setCueTick((n) => n + 1); return; }
      if (d && d.__fc === 'cues') { bcues.current[d.id] = (d.cues || []).map(([start, end, text]) => ({ start, end, text: cleanCueText(text) })).filter((c) => c.text); setCueTick((n) => n + 1); return; }
      if (d && d.__fc === 'key') {
        // mode B: a key pressed inside the site's page belongs to Film Club's controls
        frame.current?.blur?.();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: d.key, keyCode: d.keyCode, repeat: !!d.repeat, bubbles: true, cancelable: true }));
        return;
      }
      if (d && d.__fc === 'state') {
        const now = Date.now();
        const prev = lastState.current;
        lastState.current = { ...d, at: now };
        setBst({ ...d, at: performance.now() });
        if (!!prev?.paused !== !!d.paused || !prev) setFramePlaying(!d.paused);
        if (pendingSeek.current != null && d.d > 0) {
          if (Math.abs((d.t || 0) - pendingSeek.current) > 15) cmd('seekTo', { t: pendingSeek.current });
          pendingSeek.current = null;
        }
        if (!startedAt.current && !d.paused && prev && d.t > prev.t) onStarted();
        // the video itself showed up: it has 8 s from now to start
        if (!startedAt.current && d.d > 0 && !(prev && prev.d > 0)) armStart(cur, START_LIMIT);
        if (startedAt.current && prev && d.buffering && prev.buffering) bufSecs.current += (now - prev.at) / 1000;
        if (startedAt.current && d.buffering && d.bufferingFor >= BUFFER_LIMIT && !touched.current && navigator.onLine !== false) {
          bufSecs.current += 20;
          fail(cur, 'buffers too much', d.t > 5 ? d.t - 2 : null);
          return;
        }
        onTime(d.t, d.d);
        if (d.ended) onEnded();
        return;
      }
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      const r = readPlayerMessage(d);
      if (!r) return;
      if (r.time != null) { if (!startedAt.current && r.time > 0) onStarted(); onTime(r.time, r.duration); }
      if (r.ended) onEnded();
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }); // re-bound every render so it always sees the latest settings and episode

  // The embed's page loaded: hand it the remote, and if Film Club can read it, give the video 8 seconds to start.
  const onFrameLoad = () => {
    const cur = curRef.current;
    if (!cur || cur.mode === 'app' || !frame.current || frame.current.src === 'about:blank') return;
    clearTimeout(timers.current.load);
    if (tv) frame.current.focus();
    if (!(bridgePresent() || hello.current)) { setPhase('playing'); return; } // can't read it: never guess it failed
    if (!lastState.current && !hello.current) armStart(cur, START_LIMIT);
  };
  // the video must start within this time, or the next server is tried
  function armStart(cur, ms) {
    clearTimeout(timers.current.start);
    timers.current.start = setTimeout(() => {
      if (startedAt.current || touched.current || document.hidden || navigator.onLine === false) return;
      const st = lastState.current;
      if (st && st.d > 0 && st.paused && !st.buffering) { setPhase('playing'); return; } // ready, just waiting for OK
      fail(cur, 'didn’t start in time');
    }, ms);
  }

  // previews/tests only (?demo): write the player's state into the address so a test can read it
  useEffect(() => {
    if (!DEMO) return;
    const n = document.querySelectorAll('iframe, video').length;
    const u = new URL(location.href);
    const qs = new URLSearchParams(u.search);
    qs.set('pl', `${phase}|${current ? current.label : '-'}|players:${n}|tried:${tried.current.size}|heapMB:${performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : '?'}|frames:${document.querySelectorAll('iframe').length}`);
    u.search = qs.toString().replace(/=(&|$)/g, '$1');
    history.replaceState(history.state, '', u.toString());
  });

  // ---------- remote, sleep and network ----------
  const exitRef = useRef(exit);
  exitRef.current = exit;
  useEffect(() => pushBack(() => exitRef.current(), true), []);

  // something is always selected: the server's player as soon as it exists (keys go straight into it)
  const stage = useRef(null);
  useEffect(() => {
    if (!tv || current?.mode === 'app' || phase === 'failed' || embedMode === 'b') return;
    setTimeout(() => (frame.current || stage.current)?.focus({ preventScroll: true }), 0);
  }, [current, phase, tv, embedMode]);

  // In server-player mode the keys belong to the server's player: make sure it has them.
  useEffect(() => pushKeyHandler((e) => {
    const cur = curRef.current;
    if (!cur || cur.mode === 'app' || !frame.current || embedRef.current === 'b') return false; // B: Film Club's controls have the keys
    const k = e.key;
    if (/^Media/.test(k)) { frame.current.contentWindow?.postMessage({ __fc: 'cmd', a: k === 'MediaPause' ? 'pause' : k === 'MediaPlay' ? 'play' : 'toggle' }, '*'); return true; }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].includes(k) && tv) {
      // the key was meant for the site's player: don't lose it, and don't skip a player the person is using
      touched.current = true;
      frame.current.focus();
      try { frame.current.contentWindow?.postMessage({ __fc: 'key', key: k, repeat: e.repeat }, '*'); } catch {}
      return true;
    }
    return false;
  }), [tv]);

  useEffect(() => {
    const off = () => { setOffline(true); clearTimeout(timers.current.load); clearTimeout(timers.current.start); };
    const on = () => {
      setOffline(false);
      const cur = curRef.current;
      // reconnected before the video got going: load the same server again (it wasn't its fault)
      if (cur && !startedAt.current) start(cur, position());
      else if (!cur && phase === 'failed') setAttempt((a) => a + 1);
    };
    const vis = (e) => {
      const hidden = e?.type === 'fc:background' ? true : e?.type === 'fc:foreground' ? false : document.hidden;
      if (!hidden) {
        // TV back from Home or sleep: start the same server again where it was
        const back = suspended.current;
        suspended.current = null;
        if (back && alive.current) start(back.cand, back.at);
        return;
      }
      clearTimeout(timers.current.start); // asleep: never count it as a failure
      persist();
      const cur = curRef.current;
      if (tv && cur) {
        // TV: Home or sleep releases the video completely (decoder, network, page); it comes back on return
        suspended.current = { cand: cur, at: position() };
        destroy();
        return;
      }
      frame.current?.contentWindow?.postMessage({ __fc: 'cmd', a: 'pause' }, '*');
    };
    window.addEventListener('offline', off);
    window.addEventListener('online', on);
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('fc:background', vis);
    window.addEventListener('fc:foreground', vis);
    return () => {
      window.removeEventListener('offline', off); window.removeEventListener('online', on); document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('fc:background', vis); window.removeEventListener('fc:foreground', vis);
    };
  });

  // computer: the display stays awake only while the video plays
  useKeepAwake(!tv && phase === 'playing' && !!current && framePlaying);

  const title = m ? (ep ? `${m.name} · S${ep.season}:E${ep.episode}` : m.name) : '';
  const epName = m && ep ? seasonsOf(m).find(([s]) => s === ep.season)?.[1]?.find((v) => v.number === ep.episode)?.name : '';
  const sandbox = !isElectron && settings.strictPopups ? 'allow-scripts allow-same-origin allow-forms allow-presentation allow-orientation-lock' : undefined;
  const qi = current ? queue.findIndex((c) => c.key === current.key) : -1;
  // Change server for embeds lives on the details page, so nothing ever covers the video
  const changeServer = () => { try { sessionStorage.setItem('fc-open-servers', `${type}:${id}`); } catch {} exit(); };

  if (phase === 'failed') {
    return (
      <div className="player player-failed" data-nav-layer>
        <div className="player-failed-box">
          <h2>{m ? 'This title won’t play right now' : 'Couldn’t open this title'}</h2>
          <p>{failNote} {m && queue.length > 0 ? `Film Club tried ${tried.current.size} of ${queue.length} servers.` : ''}</p>
          {offline && <p>You’re offline. Film Club will try again when the internet is back.</p>}
          <div className="player-failed-actions">
            <button className="btn-white" data-autofocus autoFocus onClick={() => setAttempt((a) => a + 1)}>Retry</button>
            <button className="btn-grey" onClick={exit}>Back</button>
          </div>
        </div>
      </div>
    );
  }

  // a server that can skip, for when this one can't (keeps the position)
  const onFindSeekable = (at) => {
    const ok = queue.filter((c) => c.key !== current?.key && modeOf(PLATFORM, c.siteId)?.seek !== false);
    const pick = ok.find((c) => !tried.current.has(c.key)) || ok[0];
    if (pick) start(pick, at);
  };
  const serversWithNotes = queue.map((s) => {
    const md = modeOf(PLATFORM, s.siteId);
    return { ...s, modeNote: s.mode === 'app' ? 'Film Club player' : md?.mode === 'b' ? `Film Club controls${md.seek === false ? ' · can’t skip' : ''}` : md?.mode === 'c' ? 'Server’s own controls' : 'Server’s player' };
  });
  const artwork = m?.poster || m?.background || '';

  if (current?.mode === 'app') {
    return (
      <AppPlayer
        key={current.key + attempt}
        tv={tv}
        cand={current}
        title={title}
        sub={epName}
        settings={settings}
        servers={serversWithNotes}
        next={next}
        offline={offline}
        artwork={artwork}
        onStarted={onStarted}
        onTime={onTime}
        onEnded={onEnded}
        onFail={(why, at) => fail(current, why, at)}
        onBuffering={(secs) => { bufSecs.current += secs; }}
        onPick={(s, at) => start(s, at ?? position())}
        onNext={goNext}
        onExit={exit}
        onFindSeekable={queue.length > 1 ? onFindSeekable : null}
        onPlaying={setFramePlaying}
      />
    );
  }

  // Server's page: the embed fills the screen. The notice sits *behind* it and only shows until the player
  // paints. In mode B Film Club's controls lie over it and drive its video; in mode C nothing covers it.
  const isB = embedMode === 'b' && current;
  return (
    <div className={`player mode-embed ${tv || isB ? '' : 'with-strip'} ${isB ? 'mode-b' : 'mode-c'}`}>
      {!tv && !isB && (
        <div className="player-strip">
          <button className="player-back" onClick={exit} aria-label="Back"><IconLeft size={22} /></button>
          <div className="player-title"><strong>{title}</strong><span>{epName ? `${epName} · ` : ''}{current ? current.label : ''}</span></div>
          {current && queue.length > 1 && <button className="btn-grey small" onClick={() => fail(current, 'was skipped')}>Try next server</button>}
          <button className="btn-grey small" onClick={changeServer}>Change server</button>
        </div>
      )}
      <div className="player-stage" ref={stage} tabIndex={-1}>
        <div className="player-notice" aria-live="polite">
          {offline ? <p>You’re offline. Waiting for the internet…</p> : (
            <>
              <span className="spinner" />
              <p>{phase === 'finding' || !current ? 'Finding the best server…' : `Loading ${current.label}…`}</p>
              {current && <small>Server {qi + 1} of {queue.length}. Film Club moves on by itself if this one doesn’t start.</small>}
            </>
          )}
        </div>
        {current && (
          <iframe
            key={current.key + attempt}
            ref={frame}
            className="player-frame"
            src={current.url}
            title={`${title} via ${current.siteName}`}
            tabIndex={isB ? -1 : 0}
            data-autofocus={isB ? undefined : true}
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
            referrerPolicy="origin"
            sandbox={sandbox}
            onLoad={onFrameLoad}
          />
        )}
        {isB && bst && (
          <SiteControls
            tv={tv} cand={current} title={title} sub={epName} settings={settings} bst={bst} bcaps={bcaps}
            cmd={cmd} bcues={bcues} cueTick={cueTick} servers={serversWithNotes} next={next} offline={offline}
            started={!!startedAt.current} artwork={artwork}
            onPick={(s, at) => start(s, at ?? position())} onNext={goNext} onExit={exit}
            onFindSeekable={queue.length > 1 ? onFindSeekable : null}
          />
        )}
      </div>
    </div>
  );
}

/*
 * Mode B: Film Club's shared controls driving the site's own video through the bridge. Nothing is loaded
 * twice: every button is a command to the one video in the site's page.
 */
function SiteControls({ tv, cand, title, sub, settings, bst, bcaps, cmd, bcues, cueTick, servers, next, offline, started, artwork, onPick, onNext, onExit, onFindSeekable }) {
  const stRef = useRef(bst);
  stRef.current = bst;
  const caps = bcaps || {};
  const st = { t: bst.t || 0, d: bst.d || 0, paused: !!bst.paused, buffering: !!bst.buffering, live: bst.live || null, rate: bst.rate || 1, vol: bst.vol ?? 1, muted: !!bst.muted };
  const stream = {
    tracks: (caps.tracks || []).map((t) => ({ ...t })),
    cues: (id) => (Array.isArray(bcues.current[id]) ? bcues.current[id] : null), // 'site': the server's player shows them itself
    apply: (id) => cmd('sub', { id: id || null }),
  };
  const subs = useSubs(settings, stream, cand.key);
  // between the bridge's reports (4 a second), the time moves on by itself so subtitle lines land on time
  const now = () => { const b = stRef.current; return (b.t || 0) + (b.paused || b.buffering ? 0 : ((performance.now() - b.at) / 1000) * (b.rate || 1)); };
  const act = {
    toggle: () => cmd('toggle'),
    play: () => cmd('play'),
    pause: () => cmd('pause'),
    goto: (t) => cmd('goto', { t }),
    rate: (r) => cmd('rate', { r }),
    volume: (v) => cmd('volume', { v }),
    mute: () => cmd('mute'),
    audio: (id) => cmd('audio', { id }),
    quality: (id) => cmd('quality', { id }),
    now,
  };
  const c = {
    seek: !!caps.seek,
    seekWhy: caps.live ? 'This live stream can’t be rewound' : 'This server’s player can’t skip',
    rate: caps.rate !== false && !caps.live,
    audio: caps.audio || [],
    quality: caps.quality || [],
    qualityWhy: 'Set by server',
  };
  void cueTick;
  return (
    <div className="player-b">
      <Controls
        tv={tv} title={title} sub={sub} cand={cand} st={st} caps={c} act={act} subs={subs}
        servers={servers} next={next} offline={offline} started={started} artwork={artwork} modeLabel="Film Club controls"
        onPick={onPick} onNext={onNext} onExit={onExit} onFindSeekable={onFindSeekable}
      />
    </div>
  );
}
