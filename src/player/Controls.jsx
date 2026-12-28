import React, { useCallback, useEffect, useRef, useState } from 'react';
import { pushBack, pushKeyHandler } from '../lib/spatialNav.js';
import { IconPlay, IconPause, IconBack10, IconFwd10, IconSubs, IconLayers, IconNext, IconLeft } from '../components/Icons.jsx';
import { SubtitleLayer, SubtitleMenu } from './subs.jsx';
import { useMediaSession, toggleFullscreen, isFullscreen, exitFullscreen } from './desktop.js';

/*
 * Film Club's player controls, the same in both modes that have them:
 *   A. Film Club's own player (a direct video link), and
 *   B. Film Club's controls on the site's video (the site's controls are hidden and these drive its video).
 * The parent hands over what the video is doing (st), what it supports (caps) and how to drive it (act).
 *
 * TV remote: OK shows the controls with Play/Pause selected; with them showing, OK presses the selected
 * button. Play/Pause always works. With the controls hidden, Left/Right jump 10 s (quick presses add up
 * to one jump). On the seek bar, Left/Right move a preview (faster while held), OK jumps there, Back cancels.
 * Back: closes a menu, then cancels a preview, then hides the controls, then leaves.
 * Computer: mouse and keyboard (Space, Left/Right, Up/Down volume, M, C, F, Esc), controls and cursor hide
 * after 3 s without movement.
 */
const HIDE_TV = 4000;
const HIDE_DESKTOP = 3000;
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function clock(s) {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

const typingIn = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable) && !['range', 'checkbox', 'radio', 'button', 'file'].includes(el.type);

export default function Controls({
  tv, title, sub, cand, st, caps, act, subs, servers, next, loading, offline, started, modeLabel,
  onPick, onNext, onExit, onFindSeekable, artwork,
}) {
  const [shown, setShown] = useState(true);
  const [menu, setMenu] = useState(null); // null | subs | audio | quality | speed | servers
  const [preview, setPreview] = useState(null); // seek bar: where OK would jump to
  const [jump, setJump] = useState(null); // controls hidden: where the quick jumps add up to
  const [toast, setToast] = useState('');
  const [hover, setHover] = useState(null); // computer: time under the mouse on the seek bar
  const [drag, setDrag] = useState(false);
  const hideT = useRef(null);
  const jumpT = useRef(null);
  const toastT = useRef(null);
  const held = useRef({ key: '', n: 0, at: 0 });
  const playBtn = useRef(null);
  const bar = useRef(null);
  const findBtn = useRef(null);
  const ui = useRef({});
  ui.current = { shown, menu, preview, jump, drag, st, caps, act, subs, next, onNext };

  const canSeek = caps.seek === true;
  const live = st.live && st.live.length === 2 ? st.live : null;
  const lo = live ? live[0] : 0;
  const hi = live ? live[1] : st.d || 0;
  const span = Math.max(1, hi - lo);
  ui.current.lo = lo; ui.current.hi = hi; ui.current.canSeek = canSeek;
  const clampT = (t) => { const u = ui.current; return Math.max(u.lo, Math.min(u.hi > 0 ? u.hi - 0.5 : t, t)); };

  const say = useCallback((msg) => { setToast(msg); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(''), 2200); }, []);

  // hide after a few seconds without a key or mouse movement; never while a menu is open or while seeking
  const poke = useCallback(() => {
    setShown(true);
    clearTimeout(hideT.current);
    hideT.current = setTimeout(() => {
      const u = ui.current;
      if (u.menu || u.preview != null || u.drag || u.st.paused) return;
      setShown(false);
      setHover(null);
    }, tv ? HIDE_TV : HIDE_DESKTOP);
  }, [tv]);
  useEffect(() => { if (st.paused || menu || preview != null || drag) { clearTimeout(hideT.current); setShown(true); } else poke(); }, [st.paused, menu, preview, drag, poke]);
  useEffect(() => () => { clearTimeout(hideT.current); clearTimeout(jumpT.current); clearTimeout(toastT.current); }, []);

  const focusPlay = () => setTimeout(() => playBtn.current?.focus({ preventScroll: true }), 0);
  useEffect(() => { focusPlay(); }, []);

  // how far a press moves: further the longer the key is held
  const step = (e) => {
    const h = held.current;
    const now = Date.now();
    if (e && e.repeat && h.key === e.key && now - h.at < 700) h.n += 1; else h.n = 0;
    h.key = e ? e.key : ''; h.at = now;
    return h.n < 4 ? 10 : h.n < 10 ? 20 : h.n < 18 ? 30 : h.n < 30 ? 60 : 120;
  };

  const cantSkip = () => {
    poke();
    say(onFindSeekable ? 'This server can’t skip. Choose “Find a server that can”.' : 'This server can’t skip.');
    setTimeout(() => (findBtn.current || playBtn.current)?.focus({ preventScroll: true }), 0);
  };

  // quick jumps add up, and only one seek is sent once the presses stop
  const jumpBy = (d) => {
    const u = ui.current;
    if (!u.canSeek) { cantSkip(); return; }
    const target = clampT((u.jump ?? u.st.t) + d);
    u.jump = target; // the next quick press adds to this one even before the screen updates
    setJump(target);
    clearTimeout(jumpT.current);
    jumpT.current = setTimeout(() => { ui.current.act.goto(target); setJump(null); }, 450);
  };
  const commitJumpNow = () => { const u = ui.current; if (u.jump != null) { clearTimeout(jumpT.current); u.act.goto(u.jump); setJump(null); } };

  const moveBy = (d) => {
    const u = ui.current;
    if (!u.canSeek) { cantSkip(); return; }
    const target = clampT((u.preview ?? u.st.t) + d);
    u.preview = target;
    setPreview(target);
  };
  const confirmPreview = () => { const p = ui.current.preview; if (p != null) { ui.current.act.goto(p); setPreview(null); poke(); } };
  const cancelPreview = () => { setPreview(null); poke(); };

  const closeMenu = () => { setMenu(null); focusPlay(); poke(); };

  // Back: menu, then preview, then controls, then leave
  const exitRef = useRef(onExit);
  exitRef.current = onExit;
  useEffect(() => pushBack(() => {
    const u = ui.current;
    if (u.menu) { closeMenu(); return; }
    if (u.preview != null) { cancelPreview(); return; }
    if (u.shown) { clearTimeout(hideT.current); setShown(false); return; }
    commitJumpNow();
    exitRef.current();
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const subToggle = () => {
    const subs = ui.current.subs; // eslint-disable-line no-shadow
    if (subs.current) { subs.select(null); say('Subtitles off'); return; }
    const pick = subs.best();
    if (pick) { subs.select(pick.id); say(`Subtitles: ${pick.label}`); } else say('No subtitles for this video. Add a file from the Subtitles menu.');
  };

  useEffect(() => pushKeyHandler((e) => {
    const k = e.key;
    const u = ui.current;
    const act = u.act; // eslint-disable-line no-shadow
    const st = u.st; // eslint-disable-line no-shadow
    const typing = typingIn(e.target);
    // media keys always work
    if (k === 'MediaPlayPause') { act.toggle(); poke(); return true; }
    if (k === 'MediaPlay') { act.play(); poke(); return true; }
    if (k === 'MediaPause' || k === 'MediaStop') { act.pause(); poke(); return true; }
    if (k === 'MediaFastForward') { jumpBy(step(e) * 3); poke(); return true; }
    if (k === 'MediaRewind') { jumpBy(-step(e) * 3); poke(); return true; }
    if (k === 'MediaTrackNext' && u.next) { u.onNext(); return true; }
    if (typing) return false;

    if (!tv) {
      // computer shortcuts (not while typing a subtitle link)
      if (k === 'Escape' && isFullscreen()) { exitFullscreen(); return true; }
      if (u.menu) return false;
      if (k === ' ' || k === 'k') { act.toggle(); poke(); return true; }
      if (k === 'ArrowLeft' || k === 'ArrowRight') { jumpBy(k === 'ArrowLeft' ? -step(e) : step(e)); poke(); return true; }
      if (k === 'ArrowUp' || k === 'ArrowDown') {
        const v = Math.round(Math.max(0, Math.min(1, (st.muted ? 0 : st.vol ?? 1) + (k === 'ArrowUp' ? 0.1 : -0.1))) * 100) / 100;
        act.volume(v); say(`Volume ${Math.round(v * 100)}%`); poke(); return true;
      }
      if (k === 'm' || k === 'M') { act.mute(); say(st.muted ? 'Sound on' : 'Muted'); poke(); return true; }
      if (k === 'c' || k === 'C') { subToggle(); poke(); return true; }
      if (k === 'f' || k === 'F') { toggleFullscreen(); return true; }
      if (k === 'Enter' && !u.shown) { poke(); focusPlay(); return true; }
      poke();
      return false;
    }

    // ---- TV remote ----
    if (u.menu) { poke(); return false; }
    const onBar = document.activeElement === bar.current;
    if (onBar && (k === 'ArrowLeft' || k === 'ArrowRight')) { moveBy(k === 'ArrowLeft' ? -step(e) : step(e)); poke(); return true; }
    if (onBar && k === 'Enter') { if (u.preview != null) confirmPreview(); else { act.toggle(); poke(); } return true; }
    if (onBar && (k === 'ArrowUp' || k === 'ArrowDown') && u.preview != null) setPreview(null); // moving off the bar cancels the preview
    if (!u.shown) {
      if (k === 'ArrowLeft' || k === 'ArrowRight') { jumpBy(k === 'ArrowLeft' ? -step(e) : step(e)); return true; }
      if (k === 'Enter' || k === ' ' || k === 'ArrowUp' || k === 'ArrowDown') { if (!e.repeat) { poke(); focusPlay(); } return true; }
      return false; // Back and anything else carry on as usual
    }
    if (k === ' ') { act.toggle(); poke(); return true; }
    poke();
    return false;
  }), [tv, poke, canSeek, next]); // eslint-disable-line react-hooks/exhaustive-deps

  useMediaSession(!tv, { title, sub, artwork, st, act, next, onNext, canSeek });

  // mouse on the seek bar (computer)
  const timeAtX = (clientX) => { const r = bar.current.getBoundingClientRect(); return lo + Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * span; };
  const onBarDown = (e) => {
    if (!canSeek || tv) return;
    e.preventDefault();
    bar.current.setPointerCapture?.(e.pointerId);
    setDrag(true);
    setPreview(timeAtX(e.clientX));
  };
  const onBarMove = (e) => { if (tv) return; const t = timeAtX(e.clientX); setHover({ t, x: e.clientX - bar.current.getBoundingClientRect().left }); if (drag) setPreview(t); };
  const onBarUp = (e) => { if (!drag) return; setDrag(false); const t = timeAtX(e.clientX); act.goto(t); setPreview(null); poke(); };

  const shownT = preview ?? jump ?? st.t;
  const pct = hi > lo ? Math.min(100, ((Math.min(st.t, hi) - lo) / span) * 100) : 0;
  const ppct = preview != null || jump != null ? Math.min(100, ((shownT - lo) / span) * 100) : null;
  const showUi = shown || !!menu;
  const behindLive = live ? hi - st.t : 0;

  // what each button can do on this video, and why not when it can't
  const audioWhy = caps.audio.length > 1 ? '' : 'Only one';
  const qualityWhy = caps.quality.length > 1 ? '' : caps.qualityWhy || 'Set by server';
  const speedWhy = caps.rate ? '' : live ? 'Not on live' : 'Not on this server';
  const seekWhy = canSeek ? '' : caps.seekWhy || 'This server can’t skip';

  const menuTitle = { subs: 'Subtitles', audio: 'Audio', quality: 'Quality', speed: 'Speed', servers: 'Change server' }[menu];

  return (
    <div
      className={`player-ui ${showUi ? 'show-ui' : 'idle'}`}
      onMouseMove={tv ? undefined : poke}
      onClick={tv ? undefined : (e) => { if (e.target === e.currentTarget) { act.toggle(); poke(); } }}
      onDoubleClick={tv ? undefined : (e) => { if (e.target === e.currentTarget) toggleFullscreen(); }}
      onDragOver={tv ? undefined : (e) => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); poke(); } }}
      onDrop={tv ? undefined : (e) => { const f = e.dataTransfer?.files?.[0]; if (f) { e.preventDefault(); subs.addFile(f).then((x) => say(`Subtitles added: ${x.label}`), (err) => say(err.message)); } }}
    >
      <SubtitleLayer subs={subs} now={act.now} raised={showUi} />
      {(st.buffering || !started || loading) && !offline && (
        <div className="player-buffering" role="status"><span className="spinner" /><p>{started ? 'Buffering…' : `Loading ${cand.label}…`}</p></div>
      )}
      {offline && <div className="player-buffering" role="status"><p>You’re offline. Playback continues when the internet is back.</p></div>}
      {jump != null && !showUi && <div className="player-jump" role="status">{jump >= st.t ? '+' : '−'}{Math.round(Math.abs(jump - st.t))} s · {clock(jump)}</div>}
      {toast && <div className="player-toast" role="status">{toast}</div>}

      <div className="player-top" data-nav-layer={showUi && !menu ? true : undefined}>
        <div className="player-top-row">
          <button className="player-back" onClick={onExit} aria-label="Back"><IconLeft size={26} /></button>
          <div className="player-title"><strong>{title}</strong><span>{sub ? `${sub} · ` : ''}{cand.label}{modeLabel ? ` · ${modeLabel}` : ''}</span></div>
        </div>
        <div className="player-bar">
          <div className="player-progress-row">
            <span className="player-time">{live ? 'LIVE' : clock(shownT)}</span>
            <div
              className={`player-progress ${canSeek ? '' : 'disabled'} ${preview != null ? 'previewing' : ''}`}
              ref={bar}
              tabIndex={canSeek ? 0 : -1}
              role="slider"
              aria-disabled={!canSeek || undefined}
              aria-label={canSeek ? (tv ? 'Position. Left and right choose a time, OK jumps there, Back cancels' : 'Position') : seekWhy}
              aria-valuemin={Math.round(lo)} aria-valuemax={Math.round(hi)} aria-valuenow={Math.round(shownT)} aria-valuetext={clock(shownT)}
              onPointerDown={onBarDown} onPointerMove={onBarMove} onPointerUp={onBarUp} onMouseLeave={() => setHover(null)}
            >
              <span className="player-progress-fill" style={{ width: `${pct}%` }} />
              {ppct != null && <i className="player-progress-target" style={{ left: `${ppct}%` }}><b>{clock(shownT)}</b></i>}
              {hover && !tv && canSeek && preview == null && <i className="player-progress-hover" style={{ left: hover.x }}><b>{clock(hover.t)}</b></i>}
            </div>
            <span className="player-time">{live ? (behindLive > 20 ? `−${clock(behindLive)}` : '') : st.d ? `−${clock(st.d - st.t)}` : ''}</span>
          </div>
          {!canSeek && (
            <p className="player-why">
              {seekWhy}.
              {onFindSeekable && <button ref={findBtn} className="pill-btn glass small" onClick={() => onFindSeekable(st.t)}>Find a server that can</button>}
            </p>
          )}
          {preview != null && tv && <p className="player-why">OK to jump to {clock(preview)} · Back to cancel</p>}
          <div className="player-buttons">
            <Btn className="pbtn" onClick={() => { jumpBy(-10); poke(); }} label="Back 10 seconds" why={canSeek ? '' : ' '}><IconBack10 size={26} /></Btn>
            <button className="pbtn big" ref={playBtn} data-autofocus onClick={() => { act.toggle(); poke(); }} aria-label={st.paused ? 'Play' : 'Pause'}>
              {st.paused ? <IconPlay size={28} /> : <IconPause size={28} />}
            </button>
            <Btn className="pbtn" onClick={() => { jumpBy(10); poke(); }} label="Forward 10 seconds" why={canSeek ? '' : ' '}><IconFwd10 size={26} /></Btn>
            {live && behindLive > 20 && <button className="pill-btn white small" onClick={() => { act.goto(hi - 2); poke(); }}>Go to live</button>}
            <span className="player-spacer" />
            <button className={`pill-btn glass small ${subs.current ? 'on' : ''}`} onClick={() => setMenu('subs')}><IconSubs size={18} /> Subtitles{subs.current ? ' · On' : ''}</button>
            <Btn className="pill-btn glass small" onClick={() => setMenu('audio')} why={audioWhy}>Audio</Btn>
            <Btn className="pill-btn glass small" onClick={() => setMenu('quality')} why={qualityWhy}>Quality</Btn>
            <Btn className="pill-btn glass small" onClick={() => setMenu('speed')} why={speedWhy}>{st.rate && st.rate !== 1 ? `Speed ${st.rate}×` : 'Speed'}</Btn>
            {servers.length > 1 && <button className="pill-btn glass small" onClick={() => setMenu('servers')}><IconLayers size={18} /> Change server</button>}
            {next && <button className="pill-btn white small" onClick={onNext}><IconNext size={16} /> Next episode</button>}
          </div>
        </div>
      </div>

      {menu && (
        <aside className="sources" data-nav-layer aria-label={menuTitle} onClick={(e) => e.stopPropagation()}>
          <div className="sources-head">
            <h2>{menuTitle}</h2>
            <button className="circle" onClick={closeMenu} aria-label="Close">✕</button>
          </div>
          <div className="sources-list">
            {menu === 'subs' && <SubtitleMenu subs={subs} tv={tv} onDone={closeMenu} say={say} />}
            {menu === 'audio' && caps.audio.map((t) => (
              <button key={t.id} className={`src-server ${t.on ? 'on' : ''}`} data-autofocus={t.on || undefined} onClick={() => { act.audio(t.id); closeMenu(); }}><span className="src-server-name">{t.label}</span></button>
            ))}
            {menu === 'quality' && caps.quality.map((t) => (
              <button key={t.id} className={`src-server ${t.on ? 'on' : ''}`} data-autofocus={t.on || undefined} onClick={() => { act.quality(t.id); closeMenu(); }}><span className="src-server-name">{t.label}</span></button>
            ))}
            {menu === 'speed' && SPEEDS.map((r) => (
              <button key={r} className={`src-server ${(st.rate || 1) === r ? 'on' : ''}`} data-autofocus={(st.rate || 1) === r || undefined} onClick={() => { act.rate(r); closeMenu(); }}><span className="src-server-name">{r === 1 ? 'Normal' : `${r}×`}</span></button>
            ))}
            {menu === 'servers' && servers.map((s) => (
              <button key={s.key} className={`src-server ${s.key === cand.key ? 'on' : ''}`} data-autofocus={s.key === cand.key || undefined} onClick={() => { setMenu(null); onPick(s, st.t); }}>
                <span className="src-server-name">{s.label}{s.key === cand.key ? ' · playing' : ''}</span>
                <span className="src-server-meta">{s.modeNote || (s.mode === 'app' ? 'Film Club player' : 'Server’s player')}{s.quality ? ` · ${s.quality}` : ''}{s.subtitles ? ' · subtitles' : ''}</span>
              </button>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}

// A control that can be unavailable on this video: greyed out with the reason underneath, and skipped by the
// remote (never a button that does nothing).
function Btn({ why, label, className, onClick, children }) {
  const off = !!why;
  return (
    <span className={`pctl ${off ? 'off' : ''}`}>
      <button className={className} onClick={onClick} disabled={off} aria-label={label} title={off && why.trim() ? why : undefined}>{children}</button>
      {off && why.trim() && <small>{why}</small>}
    </span>
  );
}
