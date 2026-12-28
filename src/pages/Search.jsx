import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { search, catalog, KIDS_GENRES } from '../lib/catalog.js';
import { useStore, currentProfile, addRecentSearch, clearRecentSearches } from '../lib/store.js';
import TitleGrid from '../components/TitleGrid.jsx';
import { IconMic, IconBackspace } from '../components/Icons.jsx';
import { tvModeEnabled } from '../lib/platform.js';

const SUGGEST = ['Action', 'Comedy', 'Thriller', 'Sci-Fi', 'Horror', 'Romance', 'Animation', 'Crime', 'Documentary'];
const KEYS = 'abcdefghijklmnopqrstuvwxyz1234567890'.split('');
const TYPE_DELAY = 400; // results update once typing pauses this long

const Speech = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

export default function Search() {
  const loc = useLocation();
  const nav = useNavigate();
  const q = new URLSearchParams(loc.search).get('q') || '';
  const genre = new URLSearchParams(loc.search).get('genre') || '';
  const kids = useStore((s) => currentProfile(s)?.kids);
  const recent = useStore((s) => (s.current ? s.data[s.current]?.recentSearches : null)) || [];
  const [text, setText] = useState(q);
  const [results, setResults] = useState(null);
  const [listening, setListening] = useState(false);
  const tv = tvModeEnabled();
  const input = useRef(null);

  // typing (on-screen keys, the TV's own keyboard, voice) updates the box at once and the results after a pause
  useEffect(() => {
    if (text === q) return undefined;
    const t = setTimeout(() => nav(text ? `/search?q=${encodeURIComponent(text)}` : '/search', { replace: true }), TYPE_DELAY);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (q !== text && document.activeElement !== input.current) setText(q); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let alive = true;
    setResults(null);
    const p = q ? search(q) : genre ? Promise.all([catalog('movie', 'top', { genre }), catalog('series', 'top', { genre })]).then(([a, b]) => a.concat(b)) : catalog('movie', 'top');
    p.then((r) => alive && setResults(kids ? r.filter((m) => (m.genres || m.genre || []).some((g) => KIDS_GENRES.includes(g))) : r)).catch(() => alive && setResults([]));
    return () => { alive = false; };
  }, [q, genre, kids]);

  // remember a search once it has settled and found something
  useEffect(() => {
    if (!q || !results?.length) return undefined;
    const t = setTimeout(() => addRecentSearch(q), 2500);
    return () => clearTimeout(t);
  }, [q, results]);

  const type = (ch) => setText((t) => (t + ch).replace(/^\s+/, ''));
  const voice = () => {
    if (!Speech) { input.current?.focus(); return; }
    const r = new Speech();
    r.lang = navigator.language || 'en-IN';
    r.interimResults = false;
    r.onresult = (e) => setText(e.results[0][0].transcript);
    r.onend = () => setListening(false);
    setListening(true);
    try { r.start(); } catch { setListening(false); }
  };

  const showing = q ? `Results for “${q}”` : genre || 'Popular right now';

  return (
    <div className={`grid-page search-page ${tv ? 'search-tv' : ''}`}>
      <div className="search-side">
        <div className="search-page-bar">
          <input
            ref={input}
            className="input search-page-input"
            placeholder={tv ? 'Type with the letters below or press OK to speak' : 'Search movies and TV shows'}
            value={text}
            autoFocus={!q && !tv}
            onChange={(e) => setText(e.target.value)}
            aria-label="Search"
          />
          {(Speech || tv) && (
            <button className={`pill-btn glass icon-only ${listening ? 'on' : ''}`} onClick={voice} aria-label={Speech ? 'Search by voice' : 'Open the TV keyboard (it has a microphone)'}>
              <IconMic size={18} />
            </button>
          )}
        </div>
        {tv && (
          <div className="osk" role="group" aria-label="Letters">
            <div className="osk-keys">
              {KEYS.map((k, i) => <button key={k} className="osk-key" data-autofocus={i === 0 && !q ? true : undefined} onClick={() => type(k)}>{k}</button>)}
            </div>
            <div className="osk-actions">
              <button className="osk-key wide" onClick={() => type(' ')}>Space</button>
              <button className="osk-key" onClick={() => setText((t) => t.slice(0, -1))} aria-label="Delete a letter"><IconBackspace size={18} /></button>
              <button className="osk-key wide" onClick={() => setText('')}>Clear</button>
            </div>
          </div>
        )}
        {!text && recent.length > 0 && (
          <div className="search-recent">
            <h2 className="grid-title small">Recent searches</h2>
            <div className="chips">
              {recent.map((r) => <button key={r} className="chip" onClick={() => setText(r)}>{r}</button>)}
              <button className="chip ghost" onClick={clearRecentSearches}>Clear history</button>
            </div>
          </div>
        )}
        {!text && (
          <div className="search-genres">
            <h2 className="grid-title small">Genres</h2>
            <div className="chips">
              {SUGGEST.map((g) => (
                <button key={g} className={`chip ${genre === g ? 'on' : ''}`} onClick={() => nav(`/search?genre=${g}`, { replace: true })}>{g}</button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="search-results">
        <h1 className="grid-title small">{showing}</h1>
        {!results && <div className="grid">{Array.from({ length: 12 }, (_, i) => <div key={i} className="card skeleton" />)}</div>}
        {results && results.length === 0 && <p className="grid-empty">No matches for “{q}”. Try a different title, actor or genre.</p>}
        {results && results.length > 0 && <TitleGrid items={results} navKey={`search:${q || genre}`} />}
      </div>
    </div>
  );
}
