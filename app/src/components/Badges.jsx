import React from 'react';

export function Imdb({ rating, big = false }) {
  if (!rating || rating === '0' || rating === 'N/A') return null;
  return (
    <span className={`imdb ${big ? 'imdb-big' : ''}`} title="IMDb rating">
      <b>IMDb</b> {Number(rating).toFixed(1)}
    </span>
  );
}

export function MetaLine({ m, showGenres = true }) {
  const genres = (m.genres || m.genre || []).slice(0, 3);
  const year = (m.releaseInfo || m.year || '').toString();
  const isNew = year.startsWith(String(new Date().getFullYear()));
  return (
    <div className="meta-line">
      {isNew && <span className="new">New</span>}
      <Imdb rating={m.imdbRating} />
      {year && <span>{year}</span>}
      {m.runtime && m.type === 'movie' && <span>{m.runtime}</span>}
      {m.type === 'series' && <span className="tag-box">Series</span>}
      <span className="tag-box">HD</span>
      {showGenres && genres.length > 0 && <span className="genres">{genres.join(' • ')}</span>}
    </div>
  );
}
