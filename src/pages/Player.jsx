import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { meta as loadMeta, nextEpisode, seasonsOf } from '../lib/catalog.js';
import { getState, saveProgress, recordSourceResult, recordPlayback, useSettings } from '../lib/store.js';
import { sourceGroups, rankedCandidates, pickPlayable, reachState } from '../lib/sources.js';
import { pushBack, pushKeyHandler } from '../lib/spatialNav.js';
import { isElectron, isCapacitor, tvModeEnabled } from '../lib/platform.js';
import { IconPlay, IconPause, IconBack10, IconFwd10, IconSubs, IconLayers, IconNext, IconLeft } from '../components/Icons.jsx';

const LOAD_TIMEOUT = 20000;
const SILENT_TIMEOUT = 30000; // no video showed up: probably a broken player
const START_TIMEOUT = 15000; // the video was found but never got going
const BUFFER_LIMIT = 12; // seconds of buffering in a row before switching to a smoother player
const SUCCESS_AFTER = 120000;
const HIDE_AFTER = 4000;
// The desktop and TV apps place a small bridge script inside the player, so Film Club's own controls work there.
const NATIVE_BRIDGE = isElectron || isCapacitor;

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
  const ep = season != null ? { season, episode } : null;

  const [m, setM] = useState(null);
  const [queue, setQueue] = useState([]);
  const [current, setCurrent] = useState(null);
  const [phase, setPhase] = useState('finding'); // finding | loading | playing | exhausted | manual
  const [overlay, setOverlay] = useState(true);
  const [panel, setPanel] = useState(false);
  const [subsMenu, setSubsMenu] = useState(false);
  const [showSites, setShowSites] = useState(false);
  const [toast, setToast] = useState('');
  const [vs, setVs] = useState(null); // video state reported from inside the player
  const frame = useRef(null);
  const hideTimer = useRef(null);
  const loadTimer = useRef(null);
  const silentTimer = useRef(null);
  const watchStart = useRef(0);
  const lastReport = useRef({ time: null, duration: null, at: 0 });
  const successSent = useRef(false);
  const heard = useRef(false);
  const touched = useRef(false);
  const autoSubDone = useRef(false);
  const playBtn = useRef(null);
  const startedAt = useRef(0); // when the video first actually moved
  const bufSecs = useRef(0); // seconds spent buffering on this player
  const lastState = useRef(null);
  const pendingSeek = useRef(null); // resume point carried over when switching players
  const ownControls = useRef(false);
  const startTimer = useRef(null);
  const tv = tvModeEnabled();
  const bridge = !!vs;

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
    let alive = true;
    loadMeta(type, id).then((r) => alive && setM(r)).catch(() => alive && setPhase('exhausted'));
    return () => { alive = false; };
  }, [type, id]);

  const groups = useMemo(() => (m ? sourceGroups(m, ep, settings, startAt) : []), [m, season, episode, settings.subtitleLang, startAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const players = useMemo(() => groups.find((g) => g.id === 'direct')?.servers || [], [groups]);
  const sites = useMemo(() => groups.filter((g) => g.kind === 'site'), [groups]);

  const cmd = useCallback((a, extra = {}) => {
    try { frame.current?.contentWindow?.postMessage({ __fc: 'cmd', a, ...extra }, '*'); } catch {}
  }, []);

  // when leaving a player that did start, remember how smooth it was
  const curRef = useRef(null);
  const noteSmoothness = () => {
    if (curRef.current && startedAt.current) recordPlayback(curRef.current.key, { buffering: bufSecs.current });
    startedAt.current = 0;
  };

  const play = useCallback((cand, manual = false) => {
    noteSmoothness();
    clearTimeout(loadTimer.current);
    clearTimeout(silentTimer.current);
    clearTimeout(startTimer.current);
    heard.current = false;
    startedAt.current = 0;
    bufSecs.current = 0;
    lastState.current = null;
    ownControls.current = false;
    touched.current = false;
    autoSubDone.current = false;
    successSent.current = false;
    lastReport.current = { time: null, duration: null, at: 0 };
    watchStart.current = Date.now();
    setVs(null);
    setCurrent(cand);
    setPhase('loading');
    setPanel(false);
    setSubsMenu(false);
    setToast(`${manual ? 'Switching to' : 'Trying'} ${cand.label}…`);
    loadTimer.current = setTimeout(() => {
      recordSourceResult(cand.key, false);
      setToast(`${cand.label} didn’t load. Trying the next player…`);
      advance(cand);
    }, LOAD_TIMEOUT);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const advance = useCallback((from) => {
    setQueue((qq) => {
      const i = qq.findIndex((c) => c.key === from?.key);
      const next = qq[i + 1];
      if (next) setTimeout(() => play(next), 0);
      else { setPhase('exhausted'); setPanel(true); setCurrent(null); }
      return qq;
    });
  }, [play]);

  // find the best player automatically
  useEffect(() => {
    if (!m) return undefined;
    let alive = true;
    const ranked = rankedCandidates(groups, settings, m.type === 'series');
    if (!settings.autoPick) {
      setQueue(ranked); setPhase('manual'); setPanel(true);
      return undefined;
    }
    setPhase('finding');
    setToast('Finding the best player for you…');
    pickPlayable(ranked).then((ordered) => {
      if (!alive) return;
      setQueue(ordered);
      if (ordered[0]) play(ordered[0]);
      else { setPhase('exhausted'); setPanel(true); }
    });
    return () => { alive = false; clearTimeout(loadTimer.current); };
  }, [m, groups]); // eslint-disable-line react-hooks/exhaustive-deps

  // progress saving
  const persist = useCallback(() => {
    if (!m || !current || phase !== 'playing') return;
    const r = lastReport.current;
    let position; let duration; let estimated = false;
    if (r.time != null) {
      position = r.time;
      duration = r.duration || null;
    } else {
      position = startAt + (Date.now() - watchStart.current) / 1000;
      duration = ep ? (minutes(m.runtime) || 45 * 60) : (minutes(m.runtime) || 110 * 60);
      estimated = true;
    }
    if (position < 15) return;
    saveProgress(m, { season: ep?.season ?? null, episode: ep?.episode ?? null, position, duration, estimated, source: current.key });
  }, [m, current, phase, startAt, season, episode]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setInterval(() => {
      persist();
      if (!successSent.current && current && phase === 'playing' && Date.now() - watchStart.current > SUCCESS_AFTER) {
        successSent.current = true; recordSourceResult(current.key, true);
      }
    }, 10000);
    return () => { clearInterval(t); persist(); };
  }, [persist, current, phase]);

  const next = m && ep ? nextEpisode(m, ep.season, ep.episode) : null;
  const goNext = useCallback(() => {
    if (!next) return;
    persist();
    nav(`/watch/${type}/${id}?s=${next.season}&e=${next.episode}`, { replace: true });
  }, [next, persist, nav, type, id]);

  // messages from inside the player: the bridge's video state, or the player's own progress reports
  const endedOnce = useRef(false);
  useEffect(() => {
    const onMsg = (e) => {
      const d = e.data;
      if (d && d.__fc === 'state') {
        if (!frame.current) return;
        heard.current = true;
        clearTimeout(silentTimer.current);
        setVs(d);
        const now = Date.now();
        const prev = lastState.current;
        lastState.current = { ...d, at: now };
        // keep the site's own control bar hidden while Film Club's controls are in charge
        if (!ownControls.current) cmd('ui', { hide: true });
        // carried-over position from the previous player
        if (pendingSeek.current != null && d.d > 0) { cmd('seekTo', { t: pendingSeek.current }); pendingSeek.current = null; }
        if (current) {
          // first real movement: remember how long this player took to start
          if (!startedAt.current && !d.paused && prev && d.t > prev.t) {
            startedAt.current = now;
            clearTimeout(startTimer.current);
            recordPlayback(current.key, { startup: (now - watchStart.current) / 1000 });
          }
          if (startedAt.current && prev && d.buffering && prev.buffering) bufSecs.current += (now - prev.at) / 1000;
          // stuck buffering: swap to the next player and carry on from the same moment
          if (startedAt.current && d.buffering && d.bufferingFor >= BUFFER_LIMIT && !touched.current) {
            const cand = current;
            bufSecs.current += 20;
            recordSourceResult(cand.key, false);
            pendingSeek.current = d.t > 5 ? d.t - 2 : null;
            setToast(`${cand.label} keeps buffering. Switching to a smoother player…`);
            advance(cand);
            return;
          }
        }
        if (d.t > 0) lastReport.current = { time: d.t, duration: d.d || lastReport.current.duration, at: Date.now() };
        if (!successSent.current && current && d.t > 30 && !d.paused) { successSent.current = true; recordSourceResult(current.key, true); }
        if (d.ended && !endedOnce.current) { endedOnce.current = true; persist(); if (settings.autoNext && next) goNext(); }
        return;
      }
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      heard.current = true;
      const r = readPlayerMessage(d);
      if (!r) return;
      if (r.time != null) lastReport.current = { time: r.time, duration: r.duration ?? lastReport.current.duration, at: Date.now() };
      if (!successSent.current && current && r.time > 30) { successSent.current = true; recordSourceResult(current.key, true); }
      if (r.ended) { persist(); if (settings.autoNext && next) goNext(); }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [current, next, settings.autoNext, goNext, persist]);
  useEffect(() => { endedOnce.current = false; curRef.current = current; }, [current]);
  useEffect(() => () => noteSmoothness(), []); // eslint-disable-line react-hooks/exhaustive-deps

  // turn subtitles on by itself if this profile likes them and the player offers a matching track
  useEffect(() => {
    if (!vs?.tracks?.length || autoSubDone.current) return;
    autoSubDone.current = true;
    if (!settings.subtitles || vs.tracks.some((t) => t.on)) return;
    const lang = (settings.subtitleLang || 'en').toLowerCase();
    const pick = vs.tracks.find((t) => t.lang.toLowerCase().startsWith(lang) || t.label.toLowerCase().startsWith(lang === 'en' ? 'eng' : lang));
    if (pick) cmd('sub', { i: pick.i });
  }, [vs, settings.subtitles, settings.subtitleLang, cmd]);

  // controls: show on any key, hide after a few seconds of quiet while playing
  const paused = vs?.paused;
  const poke = useCallback(() => {
    setOverlay(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setOverlay(false), HIDE_AFTER);
  }, []);
  useEffect(() => {
    poke();
    window.addEventListener('mousemove', poke);
    return () => { window.removeEventListener('mousemove', poke); clearTimeout(hideTimer.current); };
  }, [poke]);
  useEffect(() => { if (paused || panel || subsMenu) { clearTimeout(hideTimer.current); setOverlay(true); } else poke(); }, [paused, panel, subsMenu, poke]);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(''), 4500); return () => clearTimeout(t); }, [toast]);

  const focusControls = useCallback(() => {
    setTimeout(() => (playBtn.current || document.querySelector('.player-bar button, .player-top button'))?.focus({ preventScroll: true }), 0);
  }, []);

  // something is always selected in the player, even while it's still finding a source (so Back and arrows work)
  useEffect(() => { focusControls(); }, [focusControls]);

  // opening the Players or Subtitles list puts the selection on the current choice
  useEffect(() => {
    if (!panel && !subsMenu) return;
    setTimeout(() => document.querySelector('.sources [data-autofocus]')?.focus({ preventScroll: true }), 0);
  }, [panel, subsMenu]);

  const seek = useCallback((delta) => { cmd('seek', { d: delta }); setToast(delta > 0 ? `+${delta} s` : `−${-delta} s`); }, [cmd]);

  const exit = useCallback(() => {
    persist();
    if (window.history.length > 1) nav(-1); else nav('/browse');
  }, [persist, nav]);

  // Back: close menus, then leave the player's own controls, then show Film Club's controls, then leave
  const state = useRef({});
  state.current = { panel, overlay, subsMenu };
  useEffect(() => pushBack(() => {
    if (state.current.subsMenu) { setSubsMenu(false); focusControls(); return; }
    if (state.current.panel) { setPanel(false); focusControls(); return; }
    if (document.activeElement === frame.current || ownControls.current) { ownControls.current = false; cmd('ui', { hide: true }); poke(); focusControls(); return; }
    if (!state.current.overlay) { poke(); focusControls(); return; }
    exit();
  }), [exit, poke, focusControls, cmd]);

  // Remote keys while the controls are hidden: OK = play/pause, Left/Right = skip 10 s, Up/Down = show controls.
  useEffect(() => pushKeyHandler((e) => {
    const s = state.current;
    const k = e.key;
    if (k === 'MediaPlayPause') { cmd('toggle'); poke(); return true; }
    if (k === 'MediaPlay') { cmd('play'); poke(); return true; }
    if (k === 'MediaPause') { cmd('pause'); poke(); return true; }
    if (k === 'MediaFastForward') { seek(30); poke(); return true; }
    if (k === 'MediaRewind') { seek(-30); poke(); return true; }
    if (s.panel || s.subsMenu) return false;
    const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'];
    if (!arrows.includes(k)) return false;
    if (document.activeElement?.classList.contains('player-progress') && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      seek(k === 'ArrowLeft' ? -10 : 10); poke(); return true;
    }
    if (s.overlay) { poke(); return false; }
    // controls hidden
    poke();
    if (bridgeRef.current) {
      if (k === 'Enter') { cmd('toggle'); return true; }
      if (k === 'ArrowLeft') { seek(-10); return true; }
      if (k === 'ArrowRight') { seek(10); return true; }
    }
    focusControls();
    return true;
  }), [cmd, poke, seek, focusControls]);
  const bridgeRef = useRef(false);
  bridgeRef.current = bridge;

  // clicking into the player moves focus into its frame: the person is using it, so don't skip it
  useEffect(() => {
    const onBlur = () => setTimeout(() => { if (document.activeElement === frame.current) touched.current = true; }, 0);
    window.addEventListener('blur', onBlur);
    return () => { window.removeEventListener('blur', onBlur); clearTimeout(silentTimer.current); clearTimeout(loadTimer.current); clearTimeout(startTimer.current); };
  }, []);

  const onFrameLoad = () => {
    if (!current) return;
    clearTimeout(loadTimer.current);
    clearTimeout(silentTimer.current);
    // A blocked or broken player still counts as "loaded": if no video turns up, move on.
    if (NATIVE_BRIDGE || current.progressEvents) {
      const cand = current;
      silentTimer.current = setTimeout(() => {
        if (heard.current || touched.current) return;
        recordSourceResult(cand.key, false);
        setToast(`${cand.label} didn’t start. Trying the next player…`);
        advance(cand);
      }, SILENT_TIMEOUT);
    }
    // the video showed up but never got going (still loading, not paused by the person): move on
    if (NATIVE_BRIDGE) {
      const cand = current;
      clearTimeout(startTimer.current);
      startTimer.current = setTimeout(() => {
        const st = lastState.current;
        if (startedAt.current || touched.current || !st || (st.paused && !st.buffering)) return;
        recordPlayback(cand.key, { startup: 30 });
        recordSourceResult(cand.key, false);
        setToast(`${cand.label} is too slow to start. Trying the next player…`);
        advance(cand);
      }, START_TIMEOUT);
    }
    poke();
    setPhase('playing');
    setToast(`Playing from ${current.label}`);
    focusControls();
  };

  const tryAnother = () => {
    if (current) recordSourceResult(current.key, false);
    advance(current);
  };

  const useOwnControls = () => {
    touched.current = true;
    ownControls.current = true;
    cmd('ui', { hide: false });
    setOverlay(false);
    frame.current?.focus();
    setToast(tv ? 'You’re using the player’s own controls. Press Back to return to Film Club’s.' : 'Using the player’s own controls');
  };

  const openExternal = (url) => {
    if (window.filmclub?.openExternal) window.filmclub.openExternal(url);
    else window.open(url, '_blank', 'noopener');
  };

  const title = m ? (ep ? `${m.name} · S${ep.season}:E${ep.episode}` : m.name) : '';
  const epName = m && ep ? seasonsOf(m).find(([s]) => s === ep.season)?.[1]?.find((v) => v.number === ep.episode)?.name : '';
  const sandbox = !isElectron && settings.strictPopups ? 'allow-scripts allow-same-origin allow-forms allow-presentation allow-orientation-lock' : undefined;
  const queueIndex = current ? queue.findIndex((c) => c.key === current.key) : -1;
  const pct = vs?.d ? Math.min(100, (vs.t / vs.d) * 100) : 0;
  const tracks = vs?.tracks || [];
  const subsOn = tracks.some((t) => t.on);
  const orderedPlayers = [...queue, ...players.filter((p) => !queue.some((x) => x.key === p.key))];
  const showUi = overlay || panel || subsMenu || phase !== 'playing';

  return (
    <div className={`player ${showUi ? 'show-ui' : ''}`}>
      {current && (
        <iframe
          key={current.url}
          ref={frame}
          className="player-frame"
          src={current.url}
          title={`${title} via ${current.siteName}`}
          tabIndex={-1}
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="origin"
          sandbox={sandbox}
          onLoad={onFrameLoad}
        />
      )}

      {(phase === 'finding' || phase === 'loading') && (
        <div className="player-wait">
          <span className="spinner" />
          <p>{phase === 'finding' ? 'Finding the best player…' : `Loading ${current?.label}…`}</p>
          {phase === 'loading' && <small>Player {queueIndex + 1} of {queue.length}. Film Club moves on by itself if this one doesn’t load.</small>}
        </div>
      )}
      {phase === 'exhausted' && !panel && (
        <div className="player-wait">
          <p>None of the players loaded on this network.</p>
          <button className="btn-white" onClick={() => setPanel(true)} data-autofocus>Choose a player</button>
        </div>
      )}

      <div className="player-top" data-nav-layer={showUi && !panel && !subsMenu ? true : undefined}>
        <div className="player-top-row">
          <button className="player-back" onClick={exit} aria-label="Back"><IconLeft size={26} /></button>
          <div className="player-title">
            <strong>{title}</strong>
            <span>{epName ? `${epName} · ` : ''}{current ? `via ${current.label}` : ''}</span>
          </div>
          {current && phase !== 'exhausted' && <button className="btn-grey small" onClick={tryAnother}>Not working? Try another</button>}
        </div>

        <div className="player-bar">
          {bridge && (
            <div className="player-progress-row">
              <span className="player-time">{clock(vs.t)}</span>
              <div className="player-progress" tabIndex={0} role="slider" aria-label="Position. Left and right skip 10 seconds" aria-valuemin={0} aria-valuemax={Math.round(vs.d || 0)} aria-valuenow={Math.round(vs.t)}>
                <span style={{ width: `${pct}%` }} />
              </div>
              <span className="player-time">{vs.d ? `−${clock(vs.d - vs.t)}` : ''}</span>
            </div>
          )}
          <div className="player-buttons">
            {bridge ? (
              <>
                <button className="pbtn" onClick={() => seek(-10)} aria-label="Back 10 seconds"><IconBack10 size={26} /></button>
                <button className="pbtn big" ref={playBtn} data-autofocus onClick={() => cmd('toggle')} aria-label={vs.paused ? 'Play' : 'Pause'}>
                  {vs.paused ? <IconPlay size={28} /> : <IconPause size={28} />}
                </button>
                <button className="pbtn" onClick={() => seek(10)} aria-label="Forward 10 seconds"><IconFwd10 size={26} /></button>
              </>
            ) : (
              phase === 'playing' && (
                <span className="player-hint">
                  {NATIVE_BRIDGE ? 'Waiting for the video to start…' : 'In the browser, play/pause and subtitles are in the video itself.'}
                </span>
              )
            )}
            <span className="player-spacer" />
            {bridge && (
              <button className={`pill-btn glass small ${subsOn ? 'on' : ''}`} onClick={() => setSubsMenu(true)}>
                <IconSubs size={18} /> Subtitles{subsOn ? ' · On' : ''}
              </button>
            )}
            <button className="pill-btn glass small" ref={bridge ? undefined : playBtn} onClick={() => setPanel(true)}><IconLayers size={18} /> Players</button>
            {next && <button className="pill-btn white small" onClick={goNext}><IconNext size={16} /> Next episode</button>}
            {current && phase === 'playing' && (
              <button className="pill-btn glass small" onClick={useOwnControls}>{bridge ? 'Player’s own controls' : 'Use the player’s controls'}</button>
            )}
          </div>
        </div>
      </div>

      {toast && <div className="player-toast" role="status">{toast}</div>}

      {subsMenu && (
        <aside className="sources subs" data-nav-layer aria-label="Subtitles">
          <div className="sources-head">
            <h2>Subtitles</h2>
            <button className="circle" onClick={() => { setSubsMenu(false); focusControls(); }} aria-label="Close subtitles">✕</button>
          </div>
          <div className="sources-list">
            <button className={`src-server ${!subsOn ? 'on' : ''}`} data-autofocus onClick={() => { cmd('sub', { i: -1 }); setSubsMenu(false); focusControls(); }}>
              <span className={`dot ${!subsOn ? 'ok' : ''}`} aria-hidden="true" /><span className="src-server-name">Off</span>
            </button>
            {tracks.map((t) => (
              <button key={t.i} className={`src-server ${t.on ? 'on' : ''}`} onClick={() => { cmd('sub', { i: t.i }); setSubsMenu(false); focusControls(); }}>
                <span className={`dot ${t.on ? 'ok' : ''}`} aria-hidden="true" />
                <span className="src-server-name">{t.label}</span>
                {t.lang && <span className="src-server-meta">{t.lang}</span>}
              </button>
            ))}
            {tracks.length === 0 && (
              <p className="sources-note">
                This player doesn’t offer subtitles Film Club can switch. Try another player (VidLink and VidFast usually have them),
                or use the player’s own controls.
              </p>
            )}
          </div>
        </aside>
      )}

      {panel && (
        <aside className="sources" data-nav-layer aria-label="Players">
          <div className="sources-head">
            <h2>Players</h2>
            <button className="circle" onClick={() => { setPanel(false); focusControls(); }} aria-label="Close">✕</button>
          </div>
          <p className="sources-note">
            Film Club picks the best one by itself{settings.subtitles ? ', favouring ones with subtitles' : ''}. Choose another here: it plays right here in the player.
          </p>
          <div className="sources-list">
            {orderedPlayers.map((s, i) => {
              const r = reachState(s.host);
              const h = getState().device.sourceStats[s.key];
              const health = h?.startup != null
                ? ` · starts in ~${Math.max(1, Math.round(h.startup))} s${h.buffering != null ? (h.buffering < 3 ? ' · smooth' : h.buffering < 15 ? ' · some buffering' : ' · buffers a lot') : ''}`
                : '';
              return (
                <button key={s.key} className={`src-server ${current?.key === s.key ? 'on' : ''}`} data-autofocus={(current ? current.key === s.key : i === 0) || undefined} onClick={() => play(s, true)}>
                  <span className={`dot ${r}`} aria-hidden="true" />
                  <span className="src-server-name">{s.label}{current?.key === s.key ? ' · playing' : ''}</span>
                  <span className="src-server-meta">
                    {r === 'ok' ? 'Works on this network' : r === 'blocked' ? 'Blocked on this network' : r === 'seed-blocked' ? 'Blocked on Jio (India) in our test' : r === 'seed-ok' ? 'Worked in India in our test' : 'Not checked yet'}
                    {health}{s.quality ? ` · ${s.quality}` : ''}{s.subtitles ? ' · subtitles' : ''}
                  </span>
                </button>
              );
            })}
            {!tv && sites.length > 0 && (
              <div className="sites-more">
                <button className="src-group-btn" onClick={() => setShowSites((x) => !x)} aria-expanded={showSites}>
                  <span className="src-name">FMHY websites ({sites.length})</span>
                  <span className="src-server-meta">Full websites. They open in your browser, not in the player.</span>
                </button>
                {showSites && sites.map((g) => {
                  const s = g.servers.find((x) => x.deep) || g.servers[0];
                  if (!s) return null;
                  return (
                    <button key={g.id} className="src-server" onClick={() => openExternal(s.url)}>
                      <span className={`dot ${reachState(s.host)}`} aria-hidden="true" />
                      <span className="src-server-name">{g.star === 2 ? '★★ ' : g.star === 1 ? '★ ' : ''}{g.name} ↗</span>
                      <span className="src-server-meta">{s.deep ? 'Opens on this title' : 'Opens its home page'}{g.features?.subtitles ? ' · subtitles' : ''}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
