import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { meta as loadMeta, nextEpisode, seasonsOf } from '../lib/catalog.js';
import { getState, saveProgress, recordSourceResult, useSettings } from '../lib/store.js';
import { sourceGroups, rankedCandidates, pickPlayable, reachState, probe } from '../lib/sources.js';
import { pushBack } from '../lib/spatialNav.js';
import { isElectron, tvModeEnabled } from '../lib/platform.js';

const LOAD_TIMEOUT = 20000;
const SILENT_TIMEOUT = 30000; // players that normally talk to Film Club but stay silent probably failed to load
const SUCCESS_AFTER = 120000;

function minutes(runtime) {
  const n = parseInt(runtime, 10);
  return Number.isFinite(n) ? n * 60 : null;
}

// Many players report playback with postMessage; read time and duration from whatever shape they use.
function readPlayerMessage(raw) {
  let d = raw;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return null; } }
  if (!d || typeof d !== 'object') return null;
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
  const [openGroup, setOpenGroup] = useState(null);
  const [toast, setToast] = useState('');
  const [, force] = useState(0);
  const frame = useRef(null);
  const hideTimer = useRef(null);
  const loadTimer = useRef(null);
  const watchStart = useRef(0);
  const lastReport = useRef({ time: null, duration: null, at: 0 });
  const successSent = useRef(false);
  const heard = useRef(false);
  const touched = useRef(false);
  const silentTimer = useRef(null);
  const tv = tvModeEnabled();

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

  const play = useCallback((cand, manual = false) => {
    clearTimeout(loadTimer.current);
    clearTimeout(silentTimer.current);
    heard.current = false;
    touched.current = false;
    successSent.current = false;
    lastReport.current = { time: null, duration: null, at: 0 };
    watchStart.current = Date.now();
    setCurrent(cand);
    setPhase('loading');
    setPanel(false);
    setToast(`${manual ? 'Switching to' : 'Trying'} ${cand.siteName}${cand.kind === 'site' ? ' (' + cand.host + ')' : ''}…`);
    loadTimer.current = setTimeout(() => {
      // never finished loading: move on by itself
      recordSourceResult(cand.key, false);
      setToast(`${cand.siteName} didn’t load. Trying the next source…`);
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

  // find the best source automatically
  useEffect(() => {
    if (!m) return;
    let alive = true;
    const ranked = rankedCandidates(groups, settings, m.type === 'series');
    if (!settings.autoPick) {
      setQueue(ranked); setPhase('manual'); setPanel(true);
      return;
    }
    setPhase('finding');
    setToast('Finding the best source for you…');
    pickPlayable(ranked).then((ordered) => {
      if (!alive) return;
      setQueue(ordered);
      if (ordered[0]) play(ordered[0]);
      else { setPhase('exhausted'); setPanel(true); }
    });
    return () => { alive = false; clearTimeout(loadTimer.current); };
  }, [m, groups]); // eslint-disable-line react-hooks/exhaustive-deps

  // progress saving
  const persist = useCallback((final = false) => {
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
    return () => { clearInterval(t); persist(true); };
  }, [persist, current, phase]);

  const next = m && ep ? nextEpisode(m, ep.season, ep.episode) : null;
  const goNext = useCallback(() => {
    if (!next) return;
    persist(true);
    nav(`/watch/${type}/${id}?s=${next.season}&e=${next.episode}`, { replace: true });
  }, [next, persist, nav, type, id]);

  useEffect(() => {
    const onMsg = (e) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      heard.current = true;
      const r = readPlayerMessage(e.data);
      if (!r) return;
      if (r.time != null) lastReport.current = { time: r.time, duration: r.duration ?? lastReport.current.duration, at: Date.now() };
      if (!successSent.current && current && r.time > 30) { successSent.current = true; recordSourceResult(current.key, true); }
      if (r.ended) { persist(true); if (settings.autoNext && next) goNext(); }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [current, next, settings.autoNext, goNext, persist]);

  // overlay auto-hide
  const poke = useCallback(() => {
    setOverlay(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setOverlay(false), 3500);
  }, []);
  useEffect(() => {
    poke();
    window.addEventListener('mousemove', poke);
    return () => { window.removeEventListener('mousemove', poke); clearTimeout(hideTimer.current); };
  }, [poke]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 4500); return () => clearTimeout(t); }, [toast]);

  const exit = useCallback(() => {
    persist(true);
    if (window.history.length > 1) nav(-1); else nav('/browse');
  }, [persist, nav]);

  // Back button: close the sources panel, then show controls, then leave
  const state = useRef({});
  state.current = { panel, overlay };
  useEffect(() => pushBack(() => {
    if (state.current.panel) { setPanel(false); return; }
    if (!state.current.overlay) { poke(); setTimeout(() => document.querySelector('.player-top button')?.focus(), 0); return; }
    exit();
  }), [exit, poke]);

  // clicking into the player moves focus into its frame: the person is using it, so don't skip it
  useEffect(() => {
    const onBlur = () => setTimeout(() => { if (document.activeElement === frame.current) touched.current = true; }, 0);
    window.addEventListener('blur', onBlur);
    return () => { window.removeEventListener('blur', onBlur); clearTimeout(silentTimer.current); clearTimeout(loadTimer.current); };
  }, []);

  const onFrameLoad = () => {
    if (!current) return;
    clearTimeout(loadTimer.current);
    clearTimeout(silentTimer.current);
    // A blocked or broken page still counts as "loaded"; players that usually report back get a second check.
    if (current.progressEvents) {
      const cand = current;
      silentTimer.current = setTimeout(() => {
        if (heard.current || touched.current) return;
        recordSourceResult(cand.key, false);
        setToast(`${cand.siteName} didn’t start. Trying the next source…`);
        advance(cand);
      }, SILENT_TIMEOUT);
    }
    poke();
    setPhase('playing');
    setToast(`Playing from ${current.siteName}${current.subtitles ? ' · subtitles available in the player' : ''}`);
    if (tv) setTimeout(() => frame.current?.focus(), 400);
  };

  const tryAnother = () => {
    if (current) recordSourceResult(current.key, false);
    advance(current);
  };

  const openExternal = (url) => {
    if (window.filmclub?.openExternal) window.filmclub.openExternal(url);
    else window.open(url, '_blank', 'noopener');
  };

  const title = m ? (ep ? `${m.name} · S${ep.season}:E${ep.episode}` : m.name) : '';
  const epName = m && ep ? seasonsOf(m).find(([s]) => s === ep.season)?.[1]?.find((v) => v.number === ep.episode)?.name : '';
  const sandbox = !isElectron && settings.strictPopups ? 'allow-scripts allow-same-origin allow-forms allow-presentation allow-orientation-lock' : undefined;
  const queueIndex = current ? queue.findIndex((c) => c.key === current.key) : -1;

  return (
    <div className={`player ${overlay || panel || phase !== 'playing' ? 'show-ui' : ''}`} onKeyDown={poke}>
      {current && (
        <iframe
          key={current.url}
          ref={frame}
          className="player-frame"
          src={current.url}
          title={`${title} via ${current.siteName}`}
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
          <p>{phase === 'finding' ? 'Finding the best source…' : `Loading ${current?.siteName}…`}</p>
          {phase === 'loading' && <small>Source {queueIndex + 1} of {queue.length}. Film Club moves on by itself if this one doesn’t load.</small>}
        </div>
      )}
      {phase === 'exhausted' && !panel && (
        <div className="player-wait">
          <p>None of the automatic sources loaded on this network.</p>
          <button className="btn-white" onClick={() => setPanel(true)} data-autofocus>Choose a site</button>
        </div>
      )}

      <div className="player-top" data-nav-layer={!panel || undefined}>
        <button className="player-back" onClick={exit} aria-label="Back">
          <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div className="player-title">
          <strong>{title}</strong>
          {epName && <span>{epName}</span>}
        </div>
        <div className="player-actions">
          {current && <span className="player-source">via {current.siteName}{current.kind === 'site' ? ` · ${current.host}` : ''}</span>}
          {current && phase !== 'exhausted' && <button className="btn-grey small" onClick={tryAnother}>Not working? Try another</button>}
          <button className="btn-grey small" onClick={() => setPanel(true)} data-autofocus>Sources</button>
          {next && <button className="btn-white small" onClick={goNext}>Next Episode ›</button>}
          {tv && current && <button className="btn-grey small" onClick={() => { setOverlay(false); frame.current?.focus(); }}>Back to video</button>}
        </div>
      </div>

      {toast && <div className="player-toast" role="status">{toast}</div>}

      {panel && (
        <aside className="sources" data-nav-layer aria-label="Sources">
          <div className="sources-head">
            <h2>Sources</h2>
            <button className="circle" onClick={() => setPanel(false)} aria-label="Close sources">✕</button>
          </div>
          <p className="sources-note">
            Film Club picks the best one by itself{settings.subtitles ? ', favouring ones with subtitles' : ''}. Pick a website and a server here if you want a different one.
            Sites come from fmhy.net/video; ★ = FMHY recommends it.
          </p>
          <div className="sources-list">
            {groups.map((g) => {
              const deepCount = g.servers.filter((s) => s.deep).length;
              const reach = g.servers.map((s) => reachState(s.host));
              const blocked = reach.every((r) => r === 'blocked' || r === 'seed-blocked');
              const isOpen = openGroup === g.id || (openGroup == null && g.id === (current?.siteId || 'direct'));
              return (
                <div key={g.id} className={`src-group ${isOpen ? 'open' : ''} ${blocked ? 'dim' : ''}`}>
                  <button className="src-group-btn" onClick={() => setOpenGroup(isOpen ? '' : g.id)} aria-expanded={isOpen}>
                    <span className="src-name">
                      {g.star === 2 ? '★★ ' : g.star === 1 ? '★ ' : ''}{g.name}
                    </span>
                    <span className="src-tags">
                      {g.kind === 'direct' ? <span className="pill green">Auto-play</span> : deepCount ? <span className="pill green">Opens the title</span> : <span className="pill">Opens home page</span>}
                      {g.features?.quality && <span className="pill">{g.features.quality}</span>}
                      {g.features?.subtitles && <span className="pill">Subs</span>}
                      {g.features?.dualAudio && <span className="pill">Dual audio</span>}
                      {g.features?.popupFree && <span className="pill">No pop-ups</span>}
                      {blocked && <span className="pill red">Blocked here</span>}
                    </span>
                  </button>
                  {isOpen && (
                    <ul className="src-servers">
                      {g.servers.map((s) => {
                        const r = reachState(s.host);
                        return (
                          <li key={s.key}>
                            <button className={`src-server ${current?.key === s.key ? 'on' : ''}`} onClick={() => play(s, true)}>
                              <span className={`dot ${r}`} aria-hidden="true" />
                              <span className="src-server-name">{s.label}</span>
                              <span className="src-server-meta">
                                {r === 'ok' ? 'Works on this network' : r === 'blocked' ? 'Blocked on this network' : r === 'seed-blocked' ? 'Blocked on Jio (India) in our test' : r === 'seed-ok' ? 'Worked in India in our test' : 'Not checked yet'}
                                {s.quality ? ` · ${s.quality}` : ''}{s.subtitles ? ' · subs' : ''}
                              </span>
                            </button>
                            {g.kind === 'site' && (
                              <button className="src-ext" onClick={() => openExternal(s.url)} title="Open in browser">↗</button>
                            )}
                            {r === 'unknown' && (
                              <button className="src-ext" onClick={() => probe(s.origin).then(() => force((x) => x + 1))} title="Check now">⟳</button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </aside>
      )}
    </div>
  );
}
