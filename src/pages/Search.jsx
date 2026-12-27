import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { search, catalog, KIDS_GENRES } from '../lib/catalog.js';
import { useStore, currentProfile } from '../lib/store.js';
import TitleCard from '../components/TitleCard.jsx';
import { tvModeEnabled } from '../lib/platform.js';

const SUGGEST = ['Action', 'Comedy', 'Thriller', 'Sci-Fi', 'Horror', 'Romance', 'Animation', 'Crime', 'Documentary'];

export default function Search() {
  const loc = useLocation();
  const nav = useNavigate();
  const q = new URLSearchParams(loc.search).get('q') || '';
  const genre = new URLSearchParams(loc.search).get('genre') || '';
  const kids = useStore((s) => currentProfile(s)?.kids);
  const [results, setResults] = useState(null);

  useEffect(() => {
    let alive = true;
    setResults(null);
    const t = setTimeout(() => {
      const p = q ? search(q) : genre ? Promise.all([catalog('movie', 'top', { genre }), catalog('series', 'top', { genre })]).then(([a, b]) => a.concat(b)) : catalog('movie', 'top');
      p.then((r) => alive && setResults(kids ? r.filter((m) => (m.genres || m.genre || []).some((g) => KIDS_GENRES.includes(g))) : r)).catch(() => alive && setResults([]));
    }, q ? 300 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [q, genre, kids]);

  return (
    <div className="grid-page">
      <div className="search-page-bar">
        <input
          className="input search-page-input"
          placeholder="Search movies and TV shows"
          defaultValue={q}
          key={q === '' ? 'empty' : 'q'}
          autoFocus={!q && !tvModeEnabled()}
          onChange={(e) => nav(`/search?q=${encodeURIComponent(e.target.value)}`, { replace: true })}
          aria-label="Search"
        />
      </div>
      {!q && (
        <div className="chips" data-row>
          {SUGGEST.map((g) => (
            <button key={g} className={`chip ${genre === g ? 'on' : ''}`} onClick={() => nav(`/search?genre=${g}`, { replace: true })}>{g}</button>
          ))}
        </div>
      )}
      <h1 className="grid-title small">{q ? `Results for “${q}”` : genre ? `${genre}` : 'Popular searches'}</h1>
      {!results && <div className="grid">{Array.from({ length: 12 }, (_, i) => <div key={i} className="card skeleton" />)}</div>}
      {results && results.length === 0 && <p className="grid-empty">No matches for “{q}”. Try a different title, actor or genre.</p>}
      {results && results.length > 0 && <div className="grid">{results.map((m) => <TitleCard key={m.type + m.id} m={m} />)}</div>}
    </div>
  );
}
