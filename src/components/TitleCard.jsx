import React, { useState } from 'react';
import { useOpenTitle, useWatch } from '../lib/nav.js';
import { useProfileData, toggleMyList, removeProgress } from '../lib/store.js';
import { bigPoster } from '../lib/catalog.js';
import { IconPlay, IconPlus, IconCheck, IconX } from './Icons.jsx';

/**
 * Poster card (default), wide card (`wide`, `continue`) or numbered Top 10 card.
 * Hover / focus reveals the title, rating and quick actions.
 */
export default function TitleCard({ m, variant, rank }) {
  const open = useOpenTitle();
  const watch = useWatch();
  const data = useProfileData();
  const [logoOk, setLogoOk] = useState(true);
  const inList = data?.myList?.some((x) => x.id === m.id);
  const prog = data?.progress?.[m.id];
  const isContinue = variant === 'continue';
  const wide = variant === 'wide' || isContinue;
  const pct = prog?.duration ? Math.min(100, Math.max(3, Math.round((prog.position / prog.duration) * 100))) : 6;
  const year = (m.releaseInfo || m.year || '').toString().slice(0, 4);
  const ep = isContinue && prog?.season != null ? { season: prog.season, episode: prog.episode } : null;
  const rating = Number(m.imdbRating);

  return (
    <div className={`card ${wide ? 'card-wide' : ''} ${rank ? 'card-ranked' : ''}`}>
      {rank && <span className="rank" aria-hidden="true">{rank}</span>}
      <button
        className="card-btn"
        onClick={() => (isContinue ? watch(m, ep) : open(m))}
        aria-label={`${m.name}${rating ? `, IMDb ${rating.toFixed(1)}` : ''}${isContinue ? ', continue watching' : ''}`}
      >
        <span className="card-img" style={{ backgroundImage: `url(${wide ? m.background || m.poster : bigPoster(m.poster)})` }} />
        {wide && (m.logo && logoOk
          ? <img className="card-logo" src={m.logo} alt="" loading="lazy" onError={() => setLogoOk(false)} />
          : <span className="card-name">{m.name}</span>)}
        {rating > 0 && <span className="card-rating"><span className="star-y">★</span> {rating.toFixed(1)}</span>}
        <span className="card-veil">
          <span className="card-veil-name">{m.name}</span>
          <span className="card-veil-meta">{year}{year && ' · '}{m.type === 'series' ? 'Series' : 'Movie'}</span>
        </span>
        {isContinue && (
          <span className="card-progress-wrap">
            {ep && <span className="card-ep">S{ep.season} · E{ep.episode}</span>}
            <span className="card-progress"><span style={{ width: `${pct}%` }} /></span>
          </span>
        )}
      </button>
      <div className="card-quick">
        <button tabIndex={-1} className="mini white" title="Play" aria-label={`Play ${m.name}`} onClick={() => watch(m, ep)}><IconPlay size={13} /></button>
        <button tabIndex={-1} className="mini" title={inList ? 'Remove from My List' : 'Add to My List'} aria-label="My List" onClick={() => toggleMyList(m)}>{inList ? <IconCheck size={13} /> : <IconPlus size={13} />}</button>
        {isContinue && <button tabIndex={-1} className="mini" title="Remove from Continue Watching" aria-label="Remove" onClick={() => removeProgress(m.id)}><IconX size={12} /></button>}
      </div>
    </div>
  );
}
