import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { catalog, meta as loadMeta, nextEpisode } from '../lib/catalog.js';
import { useOpenTitle, useWatch } from '../lib/nav.js';
import { useProfileData, useStore } from '../lib/store.js';
import { sourcesInfo } from '../lib/sources.js';

function Top10({ kids }) {
  const [kind, setKind] = useState('movie');
  const [items, setItems] = useState(null);
  const open = useOpenTitle();
  useEffect(() => {
    let alive = true;
    setItems(null);
    catalog(kind, 'top', kids ? { genre: 'Animation' } : {}).then((r) => alive && setItems(r.slice(0, 10))).catch(() => alive && setItems([]));
    return () => { alive = false; };
  }, [kind, kids]);
  return (
    <section className="panel">
      <div className="panel-head">
        <h3>Top 10</h3>
        <div className="tabs-mini" role="tablist">
          <button role="tab" aria-selected={kind === 'movie'} className={kind === 'movie' ? 'on' : ''} onClick={() => setKind('movie')}>Movies</button>
          <button role="tab" aria-selected={kind === 'series'} className={kind === 'series' ? 'on' : ''} onClick={() => setKind('series')}>Shows</button>
        </div>
      </div>
      <ol className="top10">
        {!items && Array.from({ length: 6 }, (_, i) => <li key={i} className="top10-skel" />)}
        {items?.map((m, i) => (
          <li key={m.id}>
            <button className="top10-item" onClick={() => open(m)} style={{ '--bg': `url(${m.background || m.poster})` }}>
              <span className="top10-num">{i + 1}</span>
              <span className="top10-text">
                <b>{m.name}</b>
                <small><span className="star-y">★</span> {m.imdbRating ? Number(m.imdbRating).toFixed(1) : '–'} · {(m.releaseInfo || m.year || '').toString().slice(0, 4)} · {m.type === 'series' ? 'Series' : 'Movie'}</small>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

function UpNext() {
  const data = useProfileData();
  const watch = useWatch();
  const [rows, setRows] = useState([]);
  const shows = Object.values(data?.progress || {}).filter((p) => p.meta?.type === 'series').sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);
  const key = shows.map((s) => `${s.meta.id}:${s.season}:${s.episode}:${s.finished}`).join('|');
  useEffect(() => {
    let alive = true;
    Promise.all(shows.map(async (p) => {
      const m = await loadMeta('series', p.meta.id).catch(() => null);
      if (!m) return null;
      const nx = p.finished ? nextEpisode(m, p.season, p.episode) : { season: p.season, episode: p.episode, video: m.videos?.find((v) => v.season === p.season && v.number === p.episode) };
      if (!nx) return null;
      const date = nx.video?.released || nx.video?.firstAired;
      return { m, nx, date, aired: !date || new Date(date) <= new Date() };
    })).then((r) => alive && setRows(r.filter(Boolean)));
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!rows.length) return null;
  return (
    <section className="panel">
      <div className="panel-head"><h3>Up next for you</h3></div>
      <ul className="upnext">
        {rows.map(({ m, nx, date, aired }) => (
          <li key={m.id}>
            <button className="upnext-item" disabled={!aired} onClick={() => watch(m, { season: nx.season, episode: nx.episode })}>
              <span className="upnext-img" style={{ backgroundImage: `url(${m.poster})` }} />
              <span className="upnext-text">
                <b>{m.name}</b>
                <small>S{nx.season} · E{nx.episode}{nx.video?.name ? ` — ${nx.video.name}` : ''}</small>
                <small className={aired ? 'ok' : ''}>{aired ? 'Ready to watch' : `Arrives ${new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SourcesCard() {
  const check = useStore((s) => s.device.bgCheck);
  const info = sourcesInfo();
  return (
    <section className="panel panel-soft">
      <p className="panel-note">
        <b>{info.count || '—'}</b> streaming sites from <b>fmhy.net/video</b>
        {check?.finishedAt ? <> · <b>{check.lastOk}</b> of {check.lastTotal} work on your internet (checked {new Date(check.finishedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })})</> : <> · daily check runs when Film Club is idle</>}
      </p>
      <Link to="/settings" className="pill-btn glass small">Sources & settings</Link>
    </section>
  );
}

export default function SidePanel({ kids }) {
  return (
    <aside className="side">
      <Top10 kids={kids} />
      <UpNext />
      <SourcesCard />
    </aside>
  );
}
