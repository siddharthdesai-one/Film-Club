import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import TitleCard from './TitleCard.jsx';

const BUFFER_ROWS = 2;

/**
 * A grid of titles (Search, My List, genres) that only builds the lines of posters on or near the
 * screen. Lines above and below are replaced by empty space of the same height, so scrolling and
 * remote movement stay smooth however long the list is.
 */
export default function TitleGrid({ items, navKey = 'grid' }) {
  const ref = useRef(null);
  const [cols, setCols] = useState(0);
  const [rowH, setRowH] = useState(0);
  const [range, setRange] = useState([0, 6]);
  const gap = useRef(0);

  // measure columns and line height from what's on screen
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const st = getComputedStyle(el);
    const c = st.gridTemplateColumns.split(' ').filter(Boolean).length || 1;
    const card = el.querySelector('.card');
    const g = parseFloat(st.rowGap) || 0;
    gap.current = g;
    const h = card ? card.getBoundingClientRect().height + g : 0;
    if (c !== cols) setCols(c);
    if (h > 0 && Math.abs(h - rowH) > 0.5) setRowH(h);
  });

  useEffect(() => {
    if (!cols || !rowH) return undefined;
    let raf = 0;
    const calc = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      const first = Math.max(0, Math.floor(-top / rowH) - BUFFER_ROWS);
      const last = Math.ceil((window.innerHeight - top) / rowH) + BUFFER_ROWS;
      setRange((r) => (r[0] === first && r[1] === last ? r : [first, last]));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(calc); };
    calc();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, [cols, rowH, items.length]);

  const totalRows = cols ? Math.ceil(items.length / cols) : 0;
  const ready = cols > 0 && rowH > 0;
  const firstRow = ready ? Math.min(range[0], totalRows) : 0;
  const lastRow = ready ? Math.min(range[1], totalRows) : 4;
  const from = ready ? firstRow * cols : 0;
  const to = ready ? Math.min(items.length, lastRow * cols) : Math.min(items.length, 24);
  const above = ready && firstRow > 0 ? firstRow * rowH - gap.current : 0;
  const below = ready && lastRow < totalRows ? (totalRows - lastRow) * rowH - gap.current : 0;

  return (
    <div className="grid" ref={ref}>
      {above > 0 && <div className="grid-spacer" style={{ height: above }} aria-hidden="true" />}
      {items.slice(from, to).map((m, k) => <TitleCard key={m.type + m.id} m={m} idx={from + k} navKey={navKey} />)}
      {below > 0 && <div className="grid-spacer" style={{ height: below }} aria-hidden="true" />}
    </div>
  );
}
