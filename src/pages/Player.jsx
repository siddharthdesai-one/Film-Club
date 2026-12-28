import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { meta as loadMeta, nextEpisode, seasonsOf } from '../lib/catalog.js';
import { getState, saveProgress, recordSourceResult, recordPlayback, useSettings } from '../lib/store.js';
import { sourceGroups, rankedCandidates, pickPlayable } from '../lib/sources.js';
import { pushBack, pushKeyHandler, goBack } from '../lib/spatialNav.js';
import { isElectron, tvModeEnabled } from '../lib/platform.js';
import { IconPlay, IconPause, IconBack10, IconFwd10, IconSubs, IconLayers, IconNext, IconLeft } from '../components/Icons.jsx';

/*
 * One player at a time, in one of two modes chosen before playback starts:
 *  A. app player   - a direct video/HLS link plays in Film Club's own <video> with Film Club's controls.
 *  B. server player - the server's own player page fills the screen with its own controls. Film Club draws
 *     nothing over it (no controls, seek bar, spinner or see-through layer); remote keys go straight into it.
 * The old player (its page, video, audio and network) is torn down before the next one is created, and
 * nothing is ever loaded in the background.
 */
const LOAD_LIMIT = 12000; // the server's page itself didn't load
const START_LIMIT = 8000; // loaded, but the video didn't start
const BUFFER_LIMIT = 12; // seconds of buffering in a row before moving to the next server
const SUCCESS_AFTER = 120000;
const HIDE_AFTER = 4000;

const search = typeof location !== 'undefined' ? location.search : '';
const DEMO = /[?&]demo\b/.test(search);
const TEST = DEMO ? (/[?&]testembeds\b/.test(search) ? 'embeds' : /[?&]testswitch\b/.test(search) ? 'switch' : /[?&]testapp\b/.test(search) ? 'app' : null) : null;
const SAMPLE = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4';

// Can Film Club read what an embedded player is doing? (The desktop and TV apps put a small bridge script in it.)
const bridgePresent = () => isElectron || !!window.__fcBridgeReady || TEST === 'embeds' || TEST === 'switch';

function testQueue() {
  const base = new URL('test/', location.href.split('#')[0]).href;
  const mk = (id, label, url, mode) => ({
    key: `test:${id}`, kind: 'direct', siteId: `test-${id}`, siteName: label, label, url, mode,
    host: new URL(url).hostname, origin: new URL(url).origin, quality: '720p', test: true,
  });
  if (TEST === 'app') return [{ ...mk('app', 'Sample video', base + 'sample.webm', 'app'), subs: [{ url: base + 'sample.en.vtt', lang: 'en', label: 'English' }] }, mk('app2', 'Sample video (backup)', SAMPLE, 'app')];
  if (TEST === 'switch') return Array.from({ length: 12 }, (_, i) => mk(`s${i + 1}`, `Test server ${i + 1}`, `${base}ok.html?n=${i + 1}`, 'embed'));
  return [mk('fail', 'Test server 1 (broken)', base + 'fail.html', 'embed'), mk('ok', 'Test server 2', base + 'ok.html', 'embed')];
}

function minutes(runtime) {
  const n = parseInt(runtime, 10);
  return Number.isFinite(n) ? n * 60 : null;
}

function clock(s) {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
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

  const groups = useMemo(() => (m ? sourceGroups(m, ep, settings, startAt) : []), [m, season, episode, settings.subtitleLang, startAt]); // eslint-disable-line react-hooks/exhaustive-deps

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
    if (TEST) { queueRef.current = testQueue(); setQueue(queueRef.current); start(queueRef.current[0]); return; }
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
    if (ordered[0]) start(ordered[0]);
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

  // messages from inside an embedded player
  useEffect(() => {
    const onMsg = (e) => {
      const d = e.data;
      const cur = curRef.current;
      if (!cur || cur.mode === 'app') return;
      if (d && d.__fc === 'back') { goBack(); return; }
      if (d && d.__fc === 'touch') { touched.current = true; return; }
      if (d && d.__fc === 'hello') { hello.current = true; return; }
      if (d && d.__fc === 'state') {
        const now = Date.now();
        const prev = lastState.current;
        lastState.current = { ...d, at: now };
        if (pendingSeek.current != null && d.d > 0) {
          if (Math.abs((d.t || 0) - pendingSeek.current) > 15) frame.current?.contentWindow?.postMessage({ __fc: 'cmd', a: 'seekTo', t: pendingSeek.current }, '*');
          pendingSeek.current = null;
        }
        if (!startedAt.current && !d.paused && prev && d.t > prev.t) onStarted();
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
    clearTimeout(timers.current.start);
    timers.current.start = setTimeout(() => {
      if (startedAt.current || touched.current || document.hidden || navigator.onLine === false) return;
      const st = lastState.current;
      if (st && st.d > 0 && st.paused && !st.buffering) { setPhase('playing'); return; } // ready, just waiting for OK
      fail(cur, 'didn’t start within 8 seconds');
    }, START_LIMIT);
  };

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
    if (!tv || current?.mode === 'app' || phase === 'failed') return;
    setTimeout(() => (frame.current || stage.current)?.focus({ preventScroll: true }), 0);
  }, [current, phase, tv]);

  // In server-player mode the keys belong to the server's player: make sure it has them.
  useEffect(() => pushKeyHandler((e) => {
    const cur = curRef.current;
    if (!cur || cur.mode === 'app' || !frame.current) return false;
    const k = e.key;
    if (/^Media/.test(k)) { frame.current.contentWindow?.postMessage({ __fc: 'cmd', a: k === 'MediaPause' ? 'pause' : k === 'MediaPlay' ? 'play' : 'toggle' }, '*'); return true; }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].includes(k) && tv) { frame.current.focus(); return true; }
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
    const vis = () => {
      if (!document.hidden) return;
      clearTimeout(timers.current.start); // asleep: never count it as a failure
      persist();
      frame.current?.contentWindow?.postMessage({ __fc: 'cmd', a: 'pause' }, '*');
    };
    window.addEventListener('offline', off);
    window.addEventListener('online', on);
    document.addEventListener('visibilitychange', vis);
    return () => { window.removeEventListener('offline', off); window.removeEventListener('online', on); document.removeEventListener('visibilitychange', vis); };
  });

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

  if (current?.mode === 'app') {
    return (
      <AppPlayer
        key={current.key + attempt}
        cand={current}
        title={title}
        sub={epName}
        settings={settings}
        servers={queue}
        next={next}
        offline={offline}
        onStarted={onStarted}
        onTime={onTime}
        onEnded={onEnded}
        onFail={(why, at) => fail(current, why, at)}
        onBuffering={(secs) => { bufSecs.current += secs; }}
        onPick={(s) => start(s, position())}
        onNext={goNext}
        onExit={exit}
      />
    );
  }

  // Server player: the embed fills the screen. The notice sits *behind* it and only shows until the player paints.
  return (
    <div className={`player mode-embed ${tv ? '' : 'with-strip'}`}>
      {!tv && (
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
            tabIndex={0}
            data-autofocus
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
            referrerPolicy="origin"
            sandbox={sandbox}
            onLoad={onFrameLoad}
          />
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------
 * App player (mode A): Film Club's own controls on a direct video link.
 * OK shows the controls / plays-pauses, Left/Right skip 10 s (faster when held), Back hides the
 * controls first and then leaves. Controls hide after 4 s. The video is fully released on exit.
 * ------------------------------------------------------------------------------------------- */
function AppPlayer({ cand, title, sub, settings, servers, next, offline, onStarted, onTime, onEnded, onFail, onBuffering, onPick, onNext, onExit }) {
  const video = useRef(null);
  const playBtn = useRef(null);
  const [st, setSt] = useState({ t: 0, d: 0, paused: true, buffering: true });
  const [shown, setShown] = useState(true);
  const [menu, setMenu] = useState(null); // null | 'subs' | 'audio' | 'servers'
  const [tracks, setTracks] = useState([]);
  const [audio, setAudio] = useState([]);
  const hide = useRef(null);
  const started = useRef(false);
  const bufFrom = useRef(0);
  const held = useRef({ key: '', n: 0, at: 0 });
  const ui = useRef({});
  ui.current = { shown, menu };

  const poke = useCallback(() => {
    setShown(true);
    clearTimeout(hide.current);
    hide.current = setTimeout(() => { if (!ui.current.menu && !video.current?.paused) setShown(false); }, HIDE_AFTER);
  }, []);
  // the selection starts on the progress bar (Left/Right skip, OK plays/pauses); Down reaches the buttons
  const bar = useRef(null);
  const focusPlay = () => setTimeout(() => (bar.current || playBtn.current)?.focus({ preventScroll: true }), 0);

  // load the video (hardware decoding is the WebView's default for <video>), and release it completely on exit
  useEffect(() => {
    const v = video.current;
    // (tests only: the preview server can't serve parts of a file, so load the sample whole to allow skipping)
    if (cand.test) fetch(cand.url).then((r) => r.blob()).then((b) => { if (video.current === v) { v.src = URL.createObjectURL(b); v.play().catch(() => {}); } }).catch(() => { v.src = cand.url; });
    else v.src = cand.url;
    const at = cand.at || 0;
    const onMeta = () => { if (at > 5 && Math.abs(v.currentTime - at) > 3) v.currentTime = at; refreshTracks(); };
    v.addEventListener('loadedmetadata', onMeta);
    v.play().catch(() => {});
    const startTimer = setTimeout(() => { if (!started.current && !document.hidden && navigator.onLine !== false) onFail('didn’t start within 8 seconds'); }, START_LIMIT);
    poke();
    focusPlay();
    return () => {
      clearTimeout(startTimer);
      clearTimeout(hide.current);
      v.removeEventListener('loadedmetadata', onMeta);
      try { v.pause(); v.removeAttribute('src'); v.load(); } catch {}
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshTracks = () => {
    const v = video.current;
    if (!v) return;
    const tt = [...(v.textTracks || [])].filter((t) => t.kind === 'subtitles' || t.kind === 'captions');
    setTracks(tt.map((t, i) => ({ i, label: t.label || t.language || `Track ${i + 1}`, lang: t.language || '', on: t.mode === 'showing' })));
    const at = v.audioTracks ? [...v.audioTracks] : [];
    setAudio(at.map((t, i) => ({ i, label: t.label || t.language || `Audio ${i + 1}`, on: t.enabled })));
    // the profile's subtitle choice
    if (settings.subtitles && tt.length && !tt.some((t) => t.mode === 'showing')) {
      const lang = (settings.subtitleLang || 'en').toLowerCase();
      const pick = tt.find((t) => (t.language || '').toLowerCase().startsWith(lang));
      if (pick) { pick.mode = 'showing'; setTracks((x) => x.map((t) => ({ ...t, on: tt[t.i] === pick }))); }
    }
  };

  // playback events
  useEffect(() => {
    const v = video.current;
    const upd = () => setSt({ t: v.currentTime, d: v.duration || 0, paused: v.paused, buffering: v.readyState < 3 && !v.paused });
    const playing = () => { started.current = true; bufFrom.current = 0; onStarted(); upd(); };
    const waiting = () => { bufFrom.current = Date.now(); upd(); };
    const time = () => {
      onTime(v.currentTime, v.duration);
      if (bufFrom.current && v.readyState >= 3) { onBuffering((Date.now() - bufFrom.current) / 1000); bufFrom.current = 0; }
      upd();
    };
    const err = () => onFail('couldn’t play this video');
    const ended = () => { upd(); onEnded(); };
    const check = setInterval(() => {
      if (bufFrom.current && started.current && navigator.onLine !== false && Date.now() - bufFrom.current > BUFFER_LIMIT * 1000) onFail('buffers too much', v.currentTime);
    }, 1000);
    const evs = { playing, waiting, timeupdate: time, pause: upd, play: upd, error: err, ended, durationchange: upd };
    Object.entries(evs).forEach(([k, f]) => v.addEventListener(k, f));
    v.textTracks?.addEventListener?.('addtrack', refreshTracks);
    return () => { clearInterval(check); Object.entries(evs).forEach(([k, f]) => v.removeEventListener(k, f)); v.textTracks?.removeEventListener?.('addtrack', refreshTracks); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // paused or a menu open: controls stay; playing again: they hide after 4 s
  useEffect(() => { if (st.paused || menu) { clearTimeout(hide.current); setShown(true); } else poke(); }, [st.paused, menu, poke]);
  useEffect(() => { const vis = () => { if (document.hidden) video.current?.pause(); }; document.addEventListener('visibilitychange', vis); return () => document.removeEventListener('visibilitychange', vis); }, []);

  const toggle = () => { const v = video.current; if (v.paused) v.play().catch(() => {}); else v.pause(); };
  const seek = (d) => { const v = video.current; v.currentTime = Math.max(0, Math.min((v.duration || 1e9) - 1, v.currentTime + d)); setSt((s) => ({ ...s, t: v.currentTime })); };
  const step = (e) => {
    const h = held.current;
    const now = Date.now();
    if (e.repeat && h.key === e.key && now - h.at < 600) h.n += 1; else h.n = 0;
    h.key = e.key; h.at = now;
    return h.n < 6 ? 10 : h.n < 16 ? 30 : 60; // held: speeds up
  };

  // Back: close a menu, then hide the controls, then leave
  const exitRef = useRef(onExit);
  exitRef.current = onExit;
  useEffect(() => pushBack(() => {
    if (ui.current.menu) { setMenu(null); focusPlay(); return; }
    if (ui.current.shown && !video.current?.paused) { clearTimeout(hide.current); setShown(false); return; }
    exitRef.current();
  }), []);

  useEffect(() => pushKeyHandler((e) => {
    const k = e.key;
    if (k === 'MediaPlayPause' || k === ' ') { toggle(); poke(); return true; }
    if (k === 'MediaPlay') { video.current.play().catch(() => {}); poke(); return true; }
    if (k === 'MediaPause') { video.current.pause(); poke(); return true; }
    if (k === 'MediaFastForward') { seek(step(e) * 3); poke(); return true; }
    if (k === 'MediaRewind') { seek(-step(e) * 3); poke(); return true; }
    if (ui.current.menu) return false;
    const onBar = document.activeElement?.classList.contains('player-progress');
    if ((k === 'ArrowLeft' || k === 'ArrowRight') && (!ui.current.shown || onBar)) { seek(k === 'ArrowLeft' ? -step(e) : step(e)); poke(); if (!onBar) focusPlay(); return true; }
    if (k === 'Enter' && onBar) { toggle(); poke(); return true; }
    if (!ui.current.shown) {
      if (k === 'Enter') { toggle(); poke(); focusPlay(); return true; }
      if (k === 'ArrowUp' || k === 'ArrowDown') { poke(); focusPlay(); return true; }
      return false;
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].includes(k)) poke();
    return false;
  }), [poke]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!menu) return;
    setTimeout(() => document.querySelector('.sources [data-autofocus]')?.focus({ preventScroll: true }), 0);
  }, [menu]);

  const setSub = (i) => {
    [...(video.current.textTracks || [])].forEach((t, j) => { t.mode = j === i ? 'showing' : 'disabled'; });
    refreshTracks(); setMenu(null); focusPlay();
  };
  const setAudioTrack = (i) => {
    [...(video.current.audioTracks || [])].forEach((t, j) => { t.enabled = j === i; });
    refreshTracks(); setMenu(null); focusPlay();
  };

  useEffect(() => {
    if (!DEMO) return;
    const u = new URL(location.href);
    const qs = new URLSearchParams(u.search);
    qs.set('ap', `t:${Math.round(st.t)}|${st.paused ? 'paused' : 'playing'}|controls:${shown || menu ? 'shown' : 'hidden'}|subs:${tracks.filter((t) => t.on).map((t) => t.label).join(',') || 'off'}|focus:${(document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent || '').trim().slice(0, 20)}`);
    u.search = qs.toString().replace(/=(&|$)/g, '$1');
    history.replaceState(history.state, '', u.toString());
  });
  const pct = st.d ? Math.min(100, (st.t / st.d) * 100) : 0;
  const subsOn = tracks.some((t) => t.on);
  const showUi = shown || !!menu;

  return (
    <div className={`player mode-app ${showUi ? 'show-ui' : ''}`} onMouseMove={poke}>
      <video ref={video} className="player-video" playsInline preload="auto" crossOrigin={cand.subs ? 'anonymous' : undefined}>
        {(cand.subs || []).map((s, i) => <track key={i} kind="subtitles" src={s.url} srcLang={s.lang} label={s.label || s.lang} />)}
      </video>
      {(st.buffering || !started.current) && !offline && <div className="player-buffering" role="status"><span className="spinner" /><p>{started.current ? 'Buffering…' : `Loading ${cand.label}…`}</p></div>}
      {offline && <div className="player-buffering" role="status"><p>You’re offline. Playback continues when the internet is back.</p></div>}

      <div className="player-top" data-nav-layer={showUi && !menu ? true : undefined}>
        <div className="player-top-row">
          <button className="player-back" onClick={onExit} aria-label="Back"><IconLeft size={26} /></button>
          <div className="player-title"><strong>{title}</strong><span>{sub ? `${sub} · ` : ''}{cand.label}{cand.quality ? ` · ${cand.quality}` : ''}</span></div>
        </div>
        <div className="player-bar">
          <div className="player-progress-row">
            <span className="player-time">{clock(st.t)}</span>
            <div className="player-progress" ref={bar} data-autofocus tabIndex={0} role="slider" aria-label={`Position. Left and right skip 10 seconds, OK to ${st.paused ? 'play' : 'pause'}`} aria-valuemin={0} aria-valuemax={Math.round(st.d || 0)} aria-valuenow={Math.round(st.t)}>
              <span style={{ width: `${pct}%` }} />
            </div>
            <span className="player-time">{st.d ? `−${clock(st.d - st.t)}` : ''}</span>
          </div>
          <div className="player-buttons">
            <button className="pbtn" onClick={() => { seek(-10); poke(); }} aria-label="Back 10 seconds"><IconBack10 size={26} /></button>
            <button className="pbtn big" ref={playBtn} onClick={() => { toggle(); poke(); }} aria-label={st.paused ? 'Play' : 'Pause'}>
              {st.paused ? <IconPlay size={28} /> : <IconPause size={28} />}
            </button>
            <button className="pbtn" onClick={() => { seek(10); poke(); }} aria-label="Forward 10 seconds"><IconFwd10 size={26} /></button>
            <span className="player-spacer" />
            <button className={`pill-btn glass small ${subsOn ? 'on' : ''}`} onClick={() => setMenu('subs')}><IconSubs size={18} /> Subtitles{subsOn ? ' · On' : ''}</button>
            {audio.length > 1 && <button className="pill-btn glass small" onClick={() => setMenu('audio')}>Audio</button>}
            <button className="pill-btn glass small" onClick={() => setMenu('servers')}><IconLayers size={18} /> Change server</button>
            {next && <button className="pill-btn white small" onClick={onNext}><IconNext size={16} /> Next episode</button>}
          </div>
        </div>
      </div>

      {menu && (
        <aside className="sources" data-nav-layer aria-label={menu === 'subs' ? 'Subtitles' : menu === 'audio' ? 'Audio' : 'Servers'}>
          <div className="sources-head">
            <h2>{menu === 'subs' ? 'Subtitles' : menu === 'audio' ? 'Audio' : 'Change server'}</h2>
            <button className="circle" onClick={() => { setMenu(null); focusPlay(); }} aria-label="Close">✕</button>
          </div>
          <div className="sources-list">
            {menu === 'subs' && (
              <>
                <button className={`src-server ${!subsOn ? 'on' : ''}`} data-autofocus onClick={() => setSub(-1)}><span className="src-server-name">Off</span></button>
                {tracks.map((t) => (
                  <button key={t.i} className={`src-server ${t.on ? 'on' : ''}`} onClick={() => setSub(t.i)}>
                    <span className="src-server-name">{t.label}</span>{t.lang && <span className="src-server-meta">{t.lang}</span>}
                  </button>
                ))}
                {tracks.length === 0 && <p className="sources-note">This video has no subtitles. Change server to find one that does.</p>}
              </>
            )}
            {menu === 'audio' && audio.map((t) => (
              <button key={t.i} className={`src-server ${t.on ? 'on' : ''}`} data-autofocus={t.on || undefined} onClick={() => setAudioTrack(t.i)}><span className="src-server-name">{t.label}</span></button>
            ))}
            {menu === 'servers' && servers.map((s) => (
              <button key={s.key} className={`src-server ${s.key === cand.key ? 'on' : ''}`} data-autofocus={s.key === cand.key || undefined} onClick={() => { setMenu(null); onPick(s); }}>
                <span className="src-server-name">{s.label}{s.key === cand.key ? ' · playing' : ''}</span>
                <span className="src-server-meta">{s.mode === 'app' ? 'Film Club player' : 'Server’s own player'}{s.quality ? ` · ${s.quality}` : ''}{s.subtitles ? ' · subtitles' : ''}</span>
              </button>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}
