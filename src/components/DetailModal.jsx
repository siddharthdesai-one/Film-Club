import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { meta as loadMeta, seasonsOf, catalog, bigBackground } from '../lib/catalog.js';
import { useProfileData, toggleMyList, rate } from '../lib/store.js';
import { useWatch, useOpenTitle, takeOpener } from '../lib/nav.js';
import { restoreFocus } from '../lib/spatialNav.js';
import { pushBack } from '../lib/spatialNav.js';
import { Imdb, MetaLine } from './Badges.jsx';

function fmtDate(d) {
  try { return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return ''; }
}

export default function DetailModal() {
  const loc = useLocation();
  const nav = useNavigate();
  const param = new URLSearchParams(loc.search).get('title');
  const [type, id] = param ? param.split(':') : [];
  const [m, setM] = useState(null);
  const [error, setError] = useState(false);
  const [season, setSeason] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [logoOk, setLogoOk] = useState(true);
  const data = useProfileData();
  const watch = useWatch();
  const open = useOpenTitle();

  const playRef = useRef(null);
  const box = useRef(null);
  const close = () => {
    const p = new URLSearchParams(loc.search);
    p.delete('title');
    nav(`${loc.pathname}${p.toString() ? '?' + p : ''}`, { replace: true });
    const back = takeOpener();
    setTimeout(() => { if (back?.isConnected) back.focus({ preventScroll: true }); else restoreFocus(); }, 0);
  };

  // put the selection on Play as soon as the title loads, at the top of the pop-up
  useEffect(() => {
    if (!m) return;
    const bd = box.current?.parentElement;
    if (bd) bd.scrollTop = 0;
    playRef.current?.focus({ preventScroll: true });
  }, [m]);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    setM(null); setError(false); setSimilar([]); setLogoOk(true);
    loadMeta(type, id).then((r) => {
      if (!alive) return;
      setM(r);
      const prog = data?.progress?.[id];
      const seasons = seasonsOf(r).filter(([s]) => s > 0);
      setSeason(prog?.season ?? seasons[0]?.[0] ?? null);
      const g = (r.genres || r.genre || [])[0];
      if (g) catalog(type, 'top', { genre: g }).then((list) => alive && setSimilar(list.filter((x) => x.id !== id).slice(0, 12))).catch(() => {});
    }).catch(() => alive && setError(true));
    return () => { alive = false; };
  }, [type, id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!id) return undefined;
    document.body.classList.add('modal-open');
    const off = pushBack(close);
    return () => { off(); document.body.classList.remove('modal-open'); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const seasons = useMemo(() => seasonsOf(m).filter(([s]) => s > 0), [m]);
  if (!id) return null;
  const prog = data?.progress?.[id];
  const inList = data?.myList?.some((x) => x.id === id);
  const liked = data?.ratings?.[id];
  const episodes = seasons.find(([s]) => s === season)?.[1] || [];
  const now = Date.now();
  const resumeLabel = prog && !prog.finished ? (prog.season != null ? `Resume S${prog.season}:E${prog.episode}` : 'Resume') : 'Play';

  return (
    <div className="modal-backdrop" onClick={close}>
      <div className="modal" ref={box} role="dialog" aria-modal="true" aria-label={m?.name || 'Title details'} data-nav-layer onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={close} aria-label="Close">✕</button>
        {!m && !error && <div className="modal-loading"><span className="spinner" /></div>}
        {error && <div className="modal-loading">Couldn’t load this title. Check your connection and try again.</div>}
        {m && (
          <>
            <div className="modal-hero" style={{ backgroundImage: `url(${bigBackground(m.background)})` }}>
              <div className="modal-hero-shade" />
              <div className="modal-hero-info">
                {m.logo && logoOk ? <img className="modal-logo" src={m.logo} alt={m.name} onError={() => setLogoOk(false)} /> : <h2 className="modal-title">{m.name}</h2>}
                <div className="modal-actions">
                  <button className="btn-play" ref={playRef} data-autofocus onClick={() => watch(m)}>
                    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M6 4l15 8-15 8z" /></svg>{resumeLabel}
                  </button>
                  <button className="circle big" title={inList ? 'Remove from My List' : 'Add to My List'} onClick={() => toggleMyList(m)}>{inList ? '✓' : '+'}</button>
                  <button className={`circle big ${liked === 1 ? 'on' : ''}`} title="I like this" onClick={() => rate(id, 1)}>👍</button>
                  <button className={`circle big ${liked === -1 ? 'on' : ''}`} title="Not for me" onClick={() => rate(id, -1)}>👎</button>
                  {m.trailers?.[0] && (
                    <a className="btn-grey small" href={`https://www.youtube.com/watch?v=${m.trailers[0].source}`} target="_blank" rel="noreferrer">Trailer</a>
                  )}
                </div>
                {prog?.duration > 0 && !prog.finished && (
                  <div className="modal-progress"><span style={{ width: `${Math.round((prog.position / prog.duration) * 100)}%` }} /></div>
                )}
              </div>
            </div>
            <div className="modal-body">
              <div className="modal-cols">
                <div>
                  <MetaLine m={m} showGenres={false} />
                  {m.awards && <p className="modal-awards">🏆 {m.awards}</p>}
                  <p className="modal-desc">{m.description}</p>
                </div>
                <div className="modal-side">
                  <Imdb rating={m.imdbRating} big />
                  {m.cast?.length > 0 && <p><span>Cast:</span> {m.cast.slice(0, 5).join(', ')}</p>}
                  {(m.genres || m.genre)?.length > 0 && <p><span>Genres:</span> {(m.genres || m.genre).join(', ')}</p>}
                  {m.director?.length > 0 && <p><span>Director:</span> {[].concat(m.director).join(', ')}</p>}
                  {m.country && <p><span>Country:</span> {m.country}</p>}
                </div>
              </div>

              {m.type === 'series' && seasons.length > 0 && (
                <section className="episodes">
                  <div className="episodes-head">
                    <h3>Episodes</h3>
                    <select className="season-select" value={season ?? ''} onChange={(e) => setSeason(Number(e.target.value))} aria-label="Season">
                      {seasons.map(([s, eps]) => <option key={s} value={s}>Season {s} ({eps.length} episodes)</option>)}
                    </select>
                  </div>
                  <ol className="episode-list">
                    {episodes.map((v) => {
                      const ep = prog?.episodes?.[`${v.season}:${v.number}`];
                      const aired = !v.released && !v.firstAired ? true : new Date(v.released || v.firstAired).getTime() <= now;
                      const current = prog?.season === v.season && prog?.episode === v.number;
                      return (
                        <li key={v.id || v.number}>
                          <button className={`episode ${current ? 'current' : ''}`} disabled={!aired} onClick={() => watch(m, { season: v.season, episode: v.number })}>
                            <span className="episode-num">{v.number}</span>
                            <span className="episode-thumb" style={{ backgroundImage: v.thumbnail ? `url(${v.thumbnail})` : undefined }}>
                              {ep?.duration > 0 && <span className="episode-bar"><span style={{ width: `${ep.finished ? 100 : Math.round((ep.position / ep.duration) * 100)}%` }} /></span>}
                            </span>
                            <span className="episode-text">
                              <span className="episode-title">{v.name || v.title || `Episode ${v.number}`}</span>
                              <span className="episode-desc">{aired ? (v.overview || v.description || '') : `Coming ${fmtDate(v.released || v.firstAired)}`}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              )}

              {similar.length > 0 && (
                <section className="similar">
                  <h3>More Like This</h3>
                  <div className="similar-grid">
                    {similar.map((s) => (
                      <button key={s.id} className="similar-card" onClick={() => open(s)}>
                        <span className="similar-img" style={{ backgroundImage: `url(${s.background || s.poster})` }} />
                        <span className="similar-info">
                          <span className="similar-top"><Imdb rating={s.imdbRating} /><span>{s.releaseInfo || s.year}</span></span>
                          <span className="similar-name">{s.name}</span>
                          <span className="similar-desc">{s.description}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
