import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import TitleCard from './TitleCard.jsx';
import { IconLeft, IconRight } from './Icons.jsx';

/**
 * A shelf of titles. `load(kind)` returns titles; when `toggle` is set the row shows a
 * Movies / Shows switch and passes the chosen kind to `load`.
 */
export default function Row({ title, load, items: given, variant, filter, emptyText, toggle, seeAll }) {
  const [kind, setKind] = useState(toggle ? 'movie' : null);
  const [items, setItems] = useState(given || null);
  const [visible, setVisible] = useState(!!given);
  const [edge, setEdge] = useState({ start: true, end: false });
  const ref = useRef(null);
  const track = useRef(null);

  useEffect(() => {
    if (given || !ref.current) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); io.disconnect(); } }, { rootMargin: '600px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [given]);
  useEffect(() => { if (given) setItems(given); }, [given]);
  useEffect(() => {
    if (!visible || given || !load) return undefined;
    let alive = true;
    setItems(null);
    load(kind).then((r) => alive && setItems(r)).catch(() => alive && setItems([]));
    return () => { alive = false; };
  }, [visible, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  let list = items || [];
  if (filter) list = list.filter(filter);
  if (items && list.length === 0 && !emptyText) return null;

  const onScroll = () => {
    const el = track.current;
    if (el) setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  };
  const scroll = (dir) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  return (
    <section className={`row ${variant ? 'row-' + variant : ''}`} ref={ref}>
      <div className="row-head">
        <h2 className="row-title">{title}</h2>
        {toggle && (
          <div className="seg" role="tablist" aria-label="Movies or shows">
            <button role="tab" aria-selected={kind === 'movie'} className={kind === 'movie' ? 'on' : ''} onClick={() => setKind('movie')}>Movies</button>
            <button role="tab" aria-selected={kind === 'series'} className={kind === 'series' ? 'on' : ''} onClick={() => setKind('series')}>Shows</button>
          </div>
        )}
        <div className="row-tools">
          {seeAll && <Link className="see-all" to={typeof seeAll === 'function' ? seeAll(kind) : seeAll} tabIndex={-1}>See all</Link>}
          <button className="arrow" tabIndex={-1} aria-label="Scroll left" disabled={edge.start} onClick={() => scroll(-1)}><IconLeft size={16} /></button>
          <button className="arrow" tabIndex={-1} aria-label="Scroll right" disabled={edge.end} onClick={() => scroll(1)}><IconRight size={16} /></button>
        </div>
      </div>
      <div className="row-track" ref={track} data-row onScroll={onScroll}>
        {!items && Array.from({ length: 8 }, (_, i) => <div key={i} className="card skeleton" />)}
        {items && list.length === 0 && <p className="row-empty">{emptyText}</p>}
        {list.map((m, i) => <TitleCard key={m.id + i} m={m} variant={variant} rank={variant === 'top10' ? i + 1 : null} navKey={title} />)}
      </div>
    </section>
  );
}
