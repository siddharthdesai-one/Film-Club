import React, { memo, useState } from 'react';
import { useOpenTitle } from '../lib/nav.js';
import { useStore, toggleMyList, removeProgress } from '../lib/store.js';
import { bigPoster } from '../lib/catalog.js';
import { IconPlus, IconCheck, IconX } from './Icons.jsx';

/**
 * Poster card (default), wide card (`wide`, `continue`) or numbered Top 10 card.
 * Focus (or hover with a mouse) reveals the title and rating.
 * Each card only listens to the two small facts it shows (in My List? how far watched?), so saving
 * progress or list changes doesn't redraw every poster on the screen.
 */
function TitleCard({ m, variant, rank, navKey = 'grid', idx }) {
  const open = useOpenTitle();
  const [logoOk, setLogoOk] = useState(true);
  const [imgOk, setImgOk] = useState(true);
  const isContinue = variant === 'continue';
  const inList = useStore((s) => !!s.current && !!s.data[s.current]?.myList?.some((x) => x.id === m.id));
  const progKey = useStore((s) => {
    if (!isContinue || !s.current) return '';
    const p = s.data[s.current]?.progress?.[m.id];
    if (!p) return '';
    const pct = p.duration ? Math.min(100, Math.max(3, Math.round((p.position / p.duration) * 100))) : 6;
    return `${pct}|${p.season != null ? `S${p.season} · E${p.episode}` : ''}`;
  });
  const [pct, epLabel] = progKey ? progKey.split('|') : ['6', ''];
  const wide = variant === 'wide' || isContinue;
  const year = (m.releaseInfo || m.year || '').toString().slice(0, 4);
  const rating = Number(m.imdbRating);
  const src = wide ? m.background || m.poster : bigPoster(m.poster);

  return (
    <div className={`card ${wide ? 'card-wide' : ''} ${rank ? 'card-ranked' : ''}`} data-idx={idx}>
      {rank && <span className="rank" aria-hidden="true">{rank}</span>}
      <button
        className="card-btn"
        data-nav-id={`${navKey}|${m.type}:${m.id}`}
        onClick={() => open(m)}
        aria-label={`${m.name}${rating ? `, IMDb ${rating.toFixed(1)}` : ''}${isContinue ? ', continue watching' : ''}`}
      >
        {src && imgOk
          ? <img className="card-img" src={src} alt="" loading="lazy" decoding="async" draggable="false" onError={() => setImgOk(false)} />
          : <span className="card-img card-img-missing">{m.name}</span>}
        {wide && (m.logo && logoOk
          ? <img className="card-logo" src={m.logo} alt="" loading="lazy" decoding="async" onError={() => setLogoOk(false)} />
          : <span className="card-name">{m.name}</span>)}
        {rating > 0 && <span className="card-rating"><span className="star-y">★</span> {rating.toFixed(1)}</span>}
        <span className="card-veil">
          <span className="card-veil-name">{m.name}</span>
          <span className="card-veil-meta">{year}{year && ' · '}{m.type === 'series' ? 'Series' : 'Movie'}</span>
        </span>
        {isContinue && (
          <span className="card-progress-wrap">
            {epLabel && <span className="card-ep">{epLabel}</span>}
            <span className="card-progress"><span style={{ width: `${pct}%` }} /></span>
          </span>
        )}
      </button>
      <div className="card-quick">
        <button tabIndex={-1} className="mini" title={inList ? 'Remove from My List' : 'Add to My List'} aria-label="My List" onClick={() => toggleMyList(m)}>{inList ? <IconCheck size={13} /> : <IconPlus size={13} />}</button>
        {isContinue && <button tabIndex={-1} className="mini" title="Remove from Continue Watching" aria-label="Remove" onClick={() => removeProgress(m.id)}><IconX size={12} /></button>}
      </div>
    </div>
  );
}

export default memo(TitleCard);
