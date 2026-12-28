import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import TitleCard from './TitleCard.jsx';
import { IconLeft, IconRight } from './Icons.jsx';

// What each row last showed and selected, per screen, so coming back (from details or the player)
// puts the row exactly where it was.
const memory = new Map();
const pageKey = () => (location.hash || '#/').split('?')[0];
const BUFFER = 3; // titles kept ready on each side of what's on screen

/**
 * A shelf of titles. `load(kind)` returns titles; when `toggle` is set the row shows a
 * Movies / Shows switch and passes the chosen kind to `load`.
 * Only the titles on screen (plus a few either side) exist at any moment, and rows far above or
 * below the screen keep just their size, so long pages stay light on TV hardware.
 */
export default function Row({ title, load, items: given, variant, filter, emptyText, toggle, seeAll }) {
  const memKey = `${pageKey()}|${title}`;
  const saved = useRef(memory.get(memKey) || {}).current;
  const [kind, setKind] = useState(saved.kind || (toggle ? 'movie' : null));
  const [items, setItems] = useState(given || null);
  const [visible, setVisible] = useState(!!given);
  const [near, setNear] = useState(true);
  const [start, setStart] = useState(saved.start || 0);
  const [step, setStep] = useState(saved.step || 0);
  const [perScreen, setPerScreen] = useState(saved.per || 8);
  const [edge, setEdge] = useState({ start: true, end: false });
  const ref = useRef(null);
  const track = useRef(null);
  const height = useRef(saved.h || 0);
  const gapRef = useRef(saved.gap || 0);
  const restored = useRef(false);

  // load when the row comes near the screen; build its titles only while it's near
  useEffect(() => {
    if (!ref.current) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setVisible(true);
      setNear(e.isIntersecting);
    }, { rootMargin: '120% 0px 120% 0px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => { if (given) setItems(given); }, [given]);
  useEffect(() => {
    if (!visible || given || !load) return undefined;
    let alive = true;
    load(kind).then((r) => alive && setItems(r)).catch(() => alive && setItems([]));
    return () => { alive = false; };
  }, [visible, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  let list = items || [];
  if (filter) list = list.filter(filter);
  const n = list.length;

  const remember = useCallback((patch) => {
    memory.set(memKey, { ...(memory.get(memKey) || {}), ...patch });
  }, [memKey]);

  // measure one title (width + gap) and the row's height, then work out how many fit on screen
  useLayoutEffect(() => {
    const el = track.current;
    if (!el || !n || !near) return;
    const card = el.querySelector('.card');
    if (!card) return;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    const s = card.getBoundingClientRect().width + gap;
    const per = s > 0 ? Math.ceil(el.clientWidth / s) + 1 : 8;
    const h = el.getBoundingClientRect().height;
    gapRef.current = gap;
    if (h > 0) height.current = h;
    if (s > 0 && Math.abs(s - step) > 0.5) setStep(s);
    if (per !== perScreen) setPerScreen(per);
    remember({ step: s, per, h: height.current, gap });
  });

  // put the row back where it was (once its titles exist and their size is known)
  useLayoutEffect(() => {
    const el = track.current;
    if (restored.current || !el || !step || !n) return;
    restored.current = true;
    if (saved.start) el.scrollLeft = Math.min(saved.start, n - 1) * step;
  }, [step, n]); // eslint-disable-line react-hooks/exhaustive-deps

  const frame = useRef(0);
  const onScroll = () => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const el = track.current;
      if (!el) return;
      if (step) {
        const s = Math.max(0, Math.floor((el.scrollLeft + 2) / step));
        setStart(s);
        remember({ start: s });
      }
      setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
    });
  };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const scroll = (dir) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  // remember the selected title so Up/Down back into this row (or Back from details) lands on it
  const onFocus = (e) => {
    const idx = e.target.closest('[data-idx]')?.getAttribute('data-idx');
    if (idx != null) { track.current?.setAttribute('data-last-idx', idx); remember({ index: Number(idx) }); }
  };

  const switchKind = (k) => {
    setKind(k); setStart(0); remember({ kind: k, start: 0, index: 0 });
    if (track.current) { track.current.scrollLeft = 0; track.current.setAttribute('data-last-idx', '0'); }
  };

  if (items && n === 0 && !emptyText) return null;

  const gap = gapRef.current;
  const from = step ? Math.max(0, Math.min(start, n - 1) - BUFFER) : 0;
  const to = step ? Math.min(n, start + perScreen + BUFFER) : Math.min(n, 10);
  const lead = from > 0 ? from * step - gap : 0;
  const trail = to < n && step ? (n - to) * step - gap : 0;
  const wideSkeleton = variant === 'wide' || variant === 'continue';

  return (
    <section className={`row ${variant ? 'row-' + variant : ''}`} ref={ref}>
      <div className="row-head">
        <h2 className="row-title">{title}</h2>
        {toggle && (
          <div className="seg" role="tablist" aria-label="Movies or shows">
            <button role="tab" aria-selected={kind === 'movie'} className={kind === 'movie' ? 'on' : ''} onClick={() => switchKind('movie')}>Movies</button>
            <button role="tab" aria-selected={kind === 'series'} className={kind === 'series' ? 'on' : ''} onClick={() => switchKind('series')}>Shows</button>
          </div>
        )}
        <div className="row-tools">
          {seeAll && <Link className="see-all" to={typeof seeAll === 'function' ? seeAll(kind) : seeAll} tabIndex={-1}>See all</Link>}
          <button className="arrow" tabIndex={-1} aria-label="Scroll left" disabled={edge.start} onClick={() => scroll(-1)}><IconLeft size={16} /></button>
          <button className="arrow" tabIndex={-1} aria-label="Scroll right" disabled={edge.end} onClick={() => scroll(1)}><IconRight size={16} /></button>
        </div>
      </div>
      <div
        className="row-track"
        ref={track}
        data-row
        data-last-idx={saved.index != null ? saved.index : undefined}
        onScroll={onScroll}
        onFocus={onFocus}
        style={!near && height.current ? { height: height.current } : undefined}
      >
        {!items && Array.from({ length: 8 }, (_, i) => <div key={i} className={`card skeleton ${wideSkeleton ? 'card-wide' : ''}`} />)}
        {items && n === 0 && <p className="row-empty">{emptyText}</p>}
        {items && n > 0 && !near && step > 0 && <div className="row-spacer" style={{ width: n * step - gap }} aria-hidden="true" />}
        {items && n > 0 && (near || !step) && (
          <>
            {lead > 0 && <div className="row-spacer" style={{ width: lead }} aria-hidden="true" />}
            {list.slice(from, to).map((m, k) => (
              <TitleCard key={m.type + m.id} m={m} idx={from + k} variant={variant} rank={variant === 'top10' ? from + k + 1 : null} navKey={title} />
            ))}
            {trail > 0 && <div className="row-spacer" style={{ width: trail }} aria-hidden="true" />}
          </>
        )}
      </div>
    </section>
  );
}
