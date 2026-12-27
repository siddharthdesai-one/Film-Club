import { useNavigate, useLocation } from 'react-router-dom';
import { getState } from './store.js';

/** Opens the details pop-up for a title over the current page. */
export function useOpenTitle() {
  const nav = useNavigate();
  const loc = useLocation();
  return (m) => {
    const p = new URLSearchParams(loc.search);
    p.set('title', `${m.type}:${m.id}`);
    nav(`${loc.pathname}?${p.toString()}`);
  };
}

/** Starts playback, resuming where this profile left off. */
export function useWatch() {
  const nav = useNavigate();
  return (m, ep) => {
    const s = getState();
    const prog = s.current ? s.data[s.current]?.progress?.[m.id] : null;
    let season = ep?.season;
    let episode = ep?.episode;
    if (m.type === 'series' && season == null) {
      season = prog?.season ?? 1;
      episode = prog?.episode ?? 1;
    }
    const q = new URLSearchParams();
    if (season != null) { q.set('s', season); q.set('e', episode); }
    nav(`/watch/${m.type}/${m.id}${q.toString() ? '?' + q : ''}`);
  };
}
