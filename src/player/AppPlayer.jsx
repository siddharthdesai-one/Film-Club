import React, { useEffect, useMemo, useRef, useState } from 'react';
import Controls from './Controls.jsx';
import { useSubs } from './subs.jsx';
import { cleanCueText } from '../lib/subtitles.js';

/*
 * Mode A: Film Club's own player on a direct video link (hardware decoding is the WebView's default for
 * <video>). Uses the shared controls. The video is fully released when this closes.
 */
const START_LIMIT = 8000;
const BUFFER_LIMIT = 12;

function liveWindow(v) {
  if (Number.isFinite(v.duration) && v.duration > 0) return null;
  if (v.duration !== Infinity) return null;
  try { if (v.seekable.length) return [v.seekable.start(0), v.seekable.end(v.seekable.length - 1)]; } catch {}
  return [0, 0];
}

export default function AppPlayer({ tv, cand, title, sub, settings, servers, next, offline, artwork, onStarted, onTime, onEnded, onFail, onBuffering, onPick, onNext, onExit, onFindSeekable, onPlaying }) {
  const video = useRef(null);
  const [st, setSt] = useState({ t: 0, d: 0, paused: true, buffering: true, live: null, rate: 1, vol: 1, muted: false });
  const [tick, setTick] = useState(0); // tracks or metadata changed
  const started = useRef(false);
  const bufFrom = useRef(0);
  const cueCache = useRef({});

  // load the video, and release it completely on exit
  useEffect(() => {
    const v = video.current;
    // (tests only: the preview server can't serve parts of a file, so load the sample whole to allow skipping)
    if (cand.test) fetch(cand.url).then((r) => r.blob()).then((b) => { if (video.current === v) { v.src = URL.createObjectURL(b); v.play().catch(() => {}); } }).catch(() => { v.src = cand.url; });
    else v.src = cand.url;
    const at = cand.at || 0;
    const onMeta = () => { if (at > 5 && Math.abs(v.currentTime - at) > 3) v.currentTime = at; setTick((n) => n + 1); };
    v.addEventListener('loadedmetadata', onMeta);
    v.play().catch(() => {});
    const startTimer = setTimeout(() => { if (!started.current && !document.hidden && navigator.onLine !== false) onFail('didn’t start within 8 seconds'); }, START_LIMIT);
    return () => {
      clearTimeout(startTimer);
      v.removeEventListener('loadedmetadata', onMeta);
      try { v.pause(); v.removeAttribute('src'); v.load(); } catch {}
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // playback events
  useEffect(() => {
    const v = video.current;
    const upd = () => setSt({ t: v.currentTime, d: Number.isFinite(v.duration) ? v.duration : 0, paused: v.paused, buffering: v.readyState < 3 && !v.paused, live: liveWindow(v), rate: v.playbackRate, vol: v.volume, muted: v.muted });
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
    const retick = () => setTick((n) => n + 1);
    const evs = { playing, waiting, timeupdate: time, pause: upd, play: upd, error: err, ended, durationchange: upd, ratechange: upd, volumechange: upd, seeked: upd };
    Object.entries(evs).forEach(([k, f]) => v.addEventListener(k, f));
    v.textTracks?.addEventListener?.('addtrack', retick);
    v.audioTracks?.addEventListener?.('addtrack', retick);
    return () => {
      clearInterval(check);
      Object.entries(evs).forEach(([k, f]) => v.removeEventListener(k, f));
      v.textTracks?.removeEventListener?.('addtrack', retick);
      v.audioTracks?.removeEventListener?.('addtrack', retick);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { onPlaying?.(!st.paused); }, [st.paused]); // eslint-disable-line react-hooks/exhaustive-deps

  // what this video supports, checked again whenever tracks or metadata change
  const v = video.current;
  const nativeTracks = () => [...(video.current?.textTracks || [])].map((t, i) => ({ t, i })).filter(({ t }) => t.kind === 'subtitles' || t.kind === 'captions');
  const caps = useMemo(() => {
    if (!v) return { seek: false, seekWhy: 'Loading', rate: false, audio: [], quality: [] };
    const live = liveWindow(v);
    const seek = live ? live[1] - live[0] > 30 : Number.isFinite(v.duration) && v.duration > 0 && v.seekable.length > 0;
    const at = v.audioTracks ? [...v.audioTracks] : [];
    return {
      seek,
      seekWhy: live ? 'This live stream can’t be rewound' : 'This video can’t skip',
      rate: !live,
      audio: at.map((t, i) => ({ id: `n${i}`, label: t.label || t.language || `Audio ${i + 1}`, on: t.enabled })),
      quality: [],
      qualityWhy: 'One quality',
    };
  }, [tick, v, st.d, !!st.live]); // eslint-disable-line react-hooks/exhaustive-deps

  const stream = {
    tracks: nativeTracks().map(({ t, i }) => ({ id: `n${i}`, label: t.label || t.language || `Track ${i + 1}`, lang: t.language || '', via: 'native' })),
    cues: (id) => {
      const t = video.current?.textTracks?.[Number(id.slice(1))];
      if (!t || !t.cues) return null;
      const c = cueCache.current[id];
      if (c && c.n === t.cues.length) return c.list;
      const list = [...t.cues].map((x) => ({ start: x.startTime, end: x.endTime, text: cleanCueText(x.text) })).filter((x) => x.text);
      cueCache.current[id] = { n: t.cues.length, list };
      return list;
    },
    apply: (id) => {
      // the chosen track is read ("hidden") and drawn by Film Club; every other track is off
      [...(video.current?.textTracks || [])].forEach((t, i) => { t.mode = `n${i}` === id ? 'hidden' : 'disabled'; });
    },
  };
  const subs = useSubs(settings, stream, cand.key);

  const act = {
    toggle: () => { const x = video.current; if (x.paused) x.play().catch(() => {}); else x.pause(); },
    play: () => video.current.play().catch(() => {}),
    pause: () => video.current.pause(),
    goto: (t) => { const x = video.current; const lw = liveWindow(x); x.currentTime = lw ? Math.max(lw[0], Math.min(lw[1] - 1, t)) : Math.max(0, Math.min((x.duration || 1e9) - 0.5, t)); setSt((s) => ({ ...s, t: x.currentTime })); },
    rate: (r) => { video.current.playbackRate = r; },
    volume: (x) => { video.current.volume = x; if (x > 0) video.current.muted = false; },
    mute: () => { video.current.muted = !video.current.muted; },
    audio: (id) => { [...(video.current.audioTracks || [])].forEach((t, i) => { t.enabled = `n${i}` === id; }); setTick((n) => n + 1); },
    quality: () => {},
    now: () => video.current?.currentTime || 0,
  };

  return (
    <div className="player mode-app">
      <video ref={video} className="player-video" playsInline preload="auto" crossOrigin={cand.subs ? 'anonymous' : undefined}>
        {(cand.subs || []).map((s, i) => <track key={i} kind="subtitles" src={s.url} srcLang={s.lang} label={s.label || s.lang} />)}
      </video>
      <Controls
        tv={tv} title={title} sub={sub} cand={cand} st={st} caps={caps} act={act} subs={subs}
        servers={servers} next={next} offline={offline} started={started.current} artwork={artwork}
        onPick={onPick} onNext={onNext} onExit={onExit} onFindSeekable={onFindSeekable}
      />
    </div>
  );
}
