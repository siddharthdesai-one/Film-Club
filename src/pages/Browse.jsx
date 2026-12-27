import React, { useEffect, useMemo, useState } from 'react';
import { catalog, GENRES, KIDS_GENRES } from '../lib/catalog.js';
import { useStore, currentProfile, useProfileData } from '../lib/store.js';
import Billboard from '../components/Billboard.jsx';
import Row from '../components/Row.jsx';
import SidePanel from '../components/SidePanel.jsx';

const YEAR = new Date().getFullYear();

async function newest(type) {
  const r = await catalog(type, 'year', { genre: YEAR }).catch(() => []);
  return r.length >= 6 ? r : catalog(type, 'year', { genre: YEAR - 1 });
}
const kidsOk = (m) => (m.genres || m.genre || []).some((g) => KIDS_GENRES.includes(g));
const genreLink = (g) => `/search?genre=${encodeURIComponent(g)}`;

function rowsFor(mode, kids, recentGenre) {
  if (kids) {
    return [
      { title: 'Animated favourites', toggle: true, load: (k) => catalog(k, 'top', { genre: 'Animation' }), seeAll: genreLink('Animation') },
      { title: 'Family time', toggle: true, load: (k) => catalog(k, 'top', { genre: 'Family' }), seeAll: genreLink('Family') },
      { title: 'Top rated for kids', toggle: true, load: (k) => catalog(k, 'imdbRating', { genre: 'Animation' }) },
      { title: 'Big adventures', load: () => catalog('movie', 'top', { genre: 'Adventure' }).then((r) => r.filter(kidsOk)) },
    ];
  }
  if (mode === 'latest') {
    return [
      { title: 'New releases', variant: 'wide', load: () => newest('movie') },
      { title: 'Top 10 today', variant: 'top10', toggle: true, load: (k) => catalog(k, 'top').then((r) => r.slice(0, 10)) },
      { title: 'New series', load: () => newest('series') },
      { title: `Best of ${YEAR - 1}`, toggle: true, load: (k) => catalog(k, 'year', { genre: YEAR - 1 }) },
      { title: `Fresh from ${YEAR - 2}`, toggle: true, load: (k) => catalog(k, 'year', { genre: YEAR - 2 }) },
    ];
  }
  const label = mode === 'movie' ? 'movies' : 'shows';
  const rows = [];
  if (mode === 'home') {
    rows.push({ title: 'Top picks in Action', toggle: true, load: (k) => catalog(k, 'top', { genre: 'Action' }), seeAll: genreLink('Action') });
    rows.push({ title: 'Top 10 today', variant: 'top10', toggle: true, narrowOnly: true, load: (k) => catalog(k, 'top').then((r) => r.slice(0, 10)) });
    rows.push({ title: 'Trending', load: () => Promise.all([catalog('movie', 'top'), catalog('series', 'top')]).then(([a, b]) => a.slice(0, 12).flatMap((x, i) => [x, b[i]].filter(Boolean))) });
    rows.push({ title: 'Popular shows', load: () => catalog('series', 'top') });
    rows.push({ title: 'Popular movies', load: () => catalog('movie', 'top') });
    rows.push({ title: 'New releases', variant: 'wide', load: () => newest('movie') });
  } else {
    rows.push({ title: `Top 10 ${label} today`, variant: 'top10', load: () => catalog(mode, 'top').then((r) => r.slice(0, 10)) });
    rows.push({ title: `Popular ${label}`, load: () => catalog(mode, 'top') });
    rows.push({ title: `New ${label}`, variant: 'wide', load: () => newest(mode) });
  }
  if (recentGenre) rows.push({ title: `Because you watch ${recentGenre}`, toggle: mode === 'home', load: (k) => catalog(k || mode, 'top', { genre: recentGenre }), seeAll: genreLink(recentGenre) });
  rows.push({ title: mode === 'home' ? 'Top rated shows' : `Top rated ${label}`, load: () => catalog(mode === 'home' ? 'series' : mode, 'imdbRating') });
  if (mode === 'home') rows.push({ title: 'Top rated movies', load: () => catalog('movie', 'imdbRating') });
  const genres = mode === 'series' ? [...GENRES, 'Reality-TV'] : GENRES;
  genres.forEach((g, i) => {
    const t = mode === 'home' ? null : mode;
    rows.push({
      title: g === 'Sci-Fi' ? 'Sci-fi worlds' : g === 'Documentary' ? 'Real stories' : `${g}`,
      toggle: mode === 'home',
      variant: i % 5 === 4 ? 'wide' : undefined,
      load: (k) => catalog(t || k, 'top', { genre: g }),
      seeAll: genreLink(g),
    });
  });
  return rows;
}

export default function Browse({ mode }) {
  const profile = useStore((s) => currentProfile(s));
  const data = useProfileData();
  const kids = !!profile?.kids;
  const [hero, setHero] = useState(null);

  const continueItems = useMemo(() => {
    const all = Object.values(data?.progress || {}).filter((p) => !p.finished && p.meta);
    return all
      .filter((p) => mode === 'home' || mode === 'latest' || p.meta.type === mode)
      .filter((p) => !kids || kidsOk(p.meta))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((p) => p.meta);
  }, [data?.progress, mode, kids]);

  const myList = useMemo(() => (data?.myList || []).filter((m) => (mode === 'home' || m.type === mode) && (!kids || kidsOk(m))), [data?.myList, mode, kids]);
  const recentGenre = continueItems[0]?.genres?.[0];
  const rows = useMemo(() => rowsFor(mode, kids, recentGenre), [mode, kids, recentGenre]);

  useEffect(() => {
    let alive = true;
    setHero(null);
    const type = mode === 'series' ? 'series' : 'movie';
    const load = kids ? catalog(type, 'top', { genre: 'Animation' }) : mode === 'latest' ? newest(type) : catalog(type, 'top');
    load.then((list) => {
      const good = list.filter((m) => m.background && m.logo && m.description).slice(0, 12);
      const day = Math.floor(Date.now() / 864e5);
      const start = good.length ? day % good.length : 0;
      if (alive) setHero(good.slice(start).concat(good.slice(0, start)).slice(0, 6));
    }).catch(() => {});
    return () => { alive = false; };
  }, [mode, kids]);

  const withSide = mode === 'home';
  return (
    <div className="browse">
      <Billboard items={hero} />
      <div className={`browse-body ${withSide ? 'with-side' : ''}`}>
        <div className="rows">
          {continueItems.length > 0 && <Row title={`Continue watching, ${profile?.name}`} items={continueItems} variant="continue" />}
          {myList.length > 0 && mode !== 'latest' && <Row title="My List" items={myList} seeAll="/my-list" />}
          {rows.map((r) => (
            <div key={mode + r.title} className={r.narrowOnly && withSide ? 'narrow-only' : undefined}>
              <Row {...r} filter={kids ? kidsOk : undefined} />
            </div>
          ))}
        </div>
        {withSide && <SidePanel kids={kids} />}
      </div>
      <footer className="footer">
        <p>Film Club plays titles from third-party websites listed on fmhy.net/video and hosts nothing itself. Title details and ratings come from Cinemeta and IMDb.</p>
      </footer>
    </div>
  );
}
