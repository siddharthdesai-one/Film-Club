import React, { useEffect, useRef, useState } from 'react';
import { bigBackground } from '../lib/catalog.js';
import { useOpenTitle, useWatch } from '../lib/nav.js';
import { useProfileData, toggleMyList } from '../lib/store.js';
import { autofocusIfIdle } from '../lib/spatialNav.js';
import { Stars, IconPlay, IconPlus, IconCheck, IconInfo } from './Icons.jsx';

const ROTATE_MS = 9000;

/** Cinematic hero carousel: centred title art, star rating, and the next picks stacked on the right. */
export default function Billboard({ items }) {
  const open = useOpenTitle();
  const watch = useWatch();
  const data = useProfileData();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [badLogo, setBadLogo] = useState({});
  const list = items || [];
  const playRef = useRef(null);
  const heroRef = useRef(null);
  const [inView, setInView] = useState(true);
  // on TV, put the selection on Play when the screen opens
  useEffect(() => { if (list.length) autofocusIfIdle(playRef.current); }, [list.length]);
  // don't swap the big picture while someone is browsing rows further down (keeps TVs smooth)
  useEffect(() => {
    if (!heroRef.current) return undefined;
    const io = new IntersectionObserver(([e]) => setInView(e.intersectionRatio > 0.5), { threshold: [0, 0.5, 1] });
    io.observe(heroRef.current);
    return () => io.disconnect();
  }, [list.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setI(0); }, [items]);
  useEffect(() => {
    // TV: the big picture never changes by itself (no surprise image loads while moving around)
    if (paused || !inView || list.length < 2 || document.documentElement.classList.contains('tv')) return undefined;
    const t = setTimeout(() => setI((n) => (n + 1) % list.length), ROTATE_MS);
    return () => clearTimeout(t);
  }, [i, paused, inView, list.length]);

  if (!list.length) return <section className="hero hero-empty"><div className="hero-skeleton" /></section>;
  const item = list[i];
  const prog = data?.progress?.[item.id];
  const resume = prog && !prog.finished;
  const inList = data?.myList?.some((x) => x.id === item.id);
  const year = (item.releaseInfo || item.year || '').toString().slice(0, 4);
  const upNext = [1, 2, 3].map((k) => list[(i + k) % list.length]).filter((x) => x && x.id !== item.id);

  return (
    <section className="hero" ref={heroRef} onFocusCapture={() => setPaused(true)} onBlurCapture={() => setPaused(false)} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {list.map((m, k) => (
        <div key={m.id} className={`hero-bg ${k === i ? 'on' : ''}`} style={{ backgroundImage: k === i || k === (i + 1) % list.length ? `url(${bigBackground(m.background)})` : undefined }} />
      ))}
      <div className="hero-shade" />
      <div className="hero-info" key={item.id}>
        {item.logo && !badLogo[item.id]
          ? <img className="hero-logo" src={item.logo} alt={item.name} onError={() => setBadLogo((b) => ({ ...b, [item.id]: true }))} />
          : <h1 className="hero-title">{item.name}</h1>}
        <div className="hero-meta">
          <Stars rating={item.imdbRating} />
          {item.imdbRating && <span className="hero-score"><b className="imdb-tag">IMDb</b> {Number(item.imdbRating).toFixed(1)}</span>}
          {year && <><span className="dotsep">·</span><span>{year}</span></>}
          <span className="dotsep">·</span><span>{item.type === 'series' ? 'Series' : 'Movie'}</span>
        </div>
        <p className="hero-desc">{item.description}</p>
        <div className="hero-actions">
          <button className="pill-btn white" ref={playRef} data-autofocus onClick={() => watch(item)}>
            <IconPlay size={18} /> {resume ? 'Resume' : item.type === 'series' ? 'Play Series' : 'Play Movie'}
          </button>
          <button className="pill-btn glass" onClick={() => toggleMyList(item)}>
            {inList ? <IconCheck size={16} /> : <IconPlus size={16} />} My List
          </button>
          <button className="pill-btn glass icon-only" aria-label="More info" onClick={() => open(item)}><IconInfo size={18} /></button>
        </div>
      </div>
      {list.length > 1 && (
        <div className="hero-dots" role="tablist" aria-label="Featured titles">
          {list.map((m, k) => (
            <button key={m.id} role="tab" tabIndex={-1} aria-selected={k === i} aria-label={m.name} className={`hero-dot ${k === i ? 'on' : ''}`} onClick={() => setI(k)} />
          ))}
        </div>
      )}
      <div className="hero-next" aria-label="Up next">
        {upNext.map((m) => (
          <button key={m.id} className="hero-next-card" tabIndex={-1} onClick={() => setI(list.indexOf(m))} style={{ backgroundImage: `url(${m.background})` }}>
            {m.logo && !badLogo[m.id] ? <img src={m.logo} alt={m.name} onError={() => setBadLogo((b) => ({ ...b, [m.id]: true }))} /> : <span>{m.name}</span>}
          </button>
        ))}
      </div>
    </section>
  );
}
