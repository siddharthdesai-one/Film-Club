// The computer side of the player (Windows and macOS app, and the browser): full screen, the system's
// media controls (media keys, macOS Now Playing, Windows media overlay) and keeping the display awake.
import { useEffect, useRef } from 'react';

const fc = () => (typeof window !== 'undefined' ? window.filmclub : null);

export function isFullscreen() {
  if (fc()?.isFullscreenNow) return !!fc().isFullscreenNow();
  return !!document.fullscreenElement;
}
export function exitFullscreen() {
  if (fc()?.setFullscreen) { fc().setFullscreen(false); return; }
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}
export function toggleFullscreen() {
  if (fc()?.toggleFullscreen) { fc().toggleFullscreen(); return; }
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

/** Keep the display awake only while a video is actually playing (desktop app). */
export function useKeepAwake(playing) {
  useEffect(() => {
    fc()?.keepAwake?.(!!playing);
  }, [playing]);
  useEffect(() => () => fc()?.keepAwake?.(false), []);
}

/** Media keys and the system's Now Playing controls drive Film Club's controls. */
export function useMediaSession(on, { title, sub, artwork, st, act, next, onNext, canSeek }) {
  const ref = useRef({});
  ref.current = { act, next, onNext, canSeek, st };
  const ms = typeof navigator !== 'undefined' ? navigator.mediaSession : null;
  useEffect(() => {
    if (!on || !ms) return undefined;
    try {
      ms.metadata = new window.MediaMetadata({ title: title || 'Film Club', artist: sub || 'Film Club', album: 'Film Club', artwork: artwork ? [{ src: artwork, sizes: '500x750', type: 'image/jpeg' }] : [] });
    } catch {}
    const set = (a, fn) => { try { ms.setActionHandler(a, fn); } catch {} };
    set('play', () => ref.current.act.play());
    set('pause', () => ref.current.act.pause());
    set('seekbackward', () => { const r = ref.current; if (r.canSeek) r.act.goto(r.st.t - 10); });
    set('seekforward', () => { const r = ref.current; if (r.canSeek) r.act.goto(r.st.t + 10); });
    set('seekto', (d) => { const r = ref.current; if (r.canSeek && d && Number.isFinite(d.seekTime)) r.act.goto(d.seekTime); });
    set('nexttrack', () => { const r = ref.current; if (r.next) r.onNext(); });
    return () => { ['play', 'pause', 'seekbackward', 'seekforward', 'seekto', 'nexttrack'].forEach((a) => set(a, null)); try { ms.metadata = null; } catch {} };
  }, [on, title, sub, artwork]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!on || !ms) return;
    try { ms.playbackState = st.paused ? 'paused' : 'playing'; } catch {}
    try { if (st.d > 0 && Number.isFinite(st.d) && st.t <= st.d) ms.setPositionState({ duration: st.d, position: Math.max(0, st.t), playbackRate: st.rate || 1 }); } catch {}
  }, [on, Math.floor(st.t / 5), st.paused, st.d, st.rate]); // eslint-disable-line react-hooks/exhaustive-deps
}
