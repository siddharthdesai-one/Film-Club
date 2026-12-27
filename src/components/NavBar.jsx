import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useStore, currentProfile, selectProfile } from '../lib/store.js';
import Avatar, { Logo } from './Avatar.jsx';
import { pushBack } from '../lib/spatialNav.js';
import { IconHome, IconSearch, IconFilm, IconTv, IconSpark, IconBookmark, IconGear, IconMenu } from './Icons.jsx';

const LINKS = [
  ['/browse', 'Home', IconHome],
  ['/search', 'Search', IconSearch],
  ['/browse/movies', 'Movies', IconFilm],
  ['/browse/tv', 'TV Shows', IconTv],
  ['/latest', 'New & Popular', IconSpark],
  ['/my-list', 'My List', IconBookmark],
];

function ProfileMenu({ onClose, up = false, returnFocus }) {
  const profile = useStore((s) => currentProfile(s));
  const profiles = useStore((s) => s.profiles);
  const nav = useNavigate();
  const box = useRef(null);
  // Back closes only this menu (and puts the selection back on the profile button)
  useEffect(() => {
    const first = box.current?.querySelector('button');
    first?.focus({ preventScroll: true });
    return pushBack(() => { onClose(); setTimeout(() => returnFocus?.current?.focus({ preventScroll: true }), 0); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`dropdown ${up ? 'dropdown-up' : ''}`} data-nav-layer role="menu" ref={box}>
      <div className="dropdown-head"><Avatar index={profile?.avatar} size={36} kids={profile?.kids} /><div><b>{profile?.name}</b><small>Watching now</small></div></div>
      {profiles.filter((p) => p.id !== profile?.id).map((p) => (
        <button key={p.id} role="menuitem" className="dropdown-item" onClick={() => { selectProfile(p.id); onClose(); nav('/browse'); }}>
          <Avatar index={p.avatar} size={26} /> Switch to {p.name}
        </button>
      ))}
      <button role="menuitem" className="dropdown-item" onClick={() => { onClose(); nav('/profiles/manage'); }}>✎ Manage profiles</button>
      <button role="menuitem" className="dropdown-item" onClick={() => { onClose(); nav('/settings'); }}><IconGear size={16} /> Settings & sources</button>
      <button role="menuitem" className="dropdown-item" onClick={() => { selectProfile(null); nav('/'); }}>⇄ Who's watching?</button>
    </div>
  );
}

export default function NavBar() {
  const [solid, setSolid] = useState(false);
  const [menu, setMenu] = useState(false);
  const [more, setMore] = useState(false);
  const profile = useStore((s) => currentProfile(s));
  const loc = useLocation();
  const nav = useNavigate();
  const railAvatar = useRef(null);
  const topAvatar = useRef(null);

  useEffect(() => {
    const on = () => setSolid(window.scrollY > 20);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { setMenu(false); setMore(false); }, [loc.pathname]);

  return (
    <>
      {/* left icon rail (computer, tablet and TV) */}
      <aside className="rail" aria-label="Main" data-nav-zone="menu">
        <NavLink to="/browse" className="rail-logo" aria-label="Film Club home"><Logo markOnly /></NavLink>
        <nav className="rail-links">
          {LINKS.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end className={({ isActive }) => `rail-link ${isActive ? 'active' : ''}`} aria-label={label}>
              <Icon size={21} />
              <span className="rail-tip">{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="rail-bottom">
          <NavLink to="/settings" className={({ isActive }) => `rail-link ${isActive ? 'active' : ''}`} aria-label="Settings">
            <IconGear size={21} /><span className="rail-tip">Settings</span>
          </NavLink>
          <div className="rail-profile">
            <button className="rail-avatar" ref={railAvatar} aria-label="Profile menu" aria-expanded={menu === 'rail'} onClick={() => setMenu((m) => (m ? false : 'rail'))}>
              <Avatar index={profile?.avatar} size={34} />
            </button>
            {menu === 'rail' && <ProfileMenu onClose={() => setMenu(false)} returnFocus={railAvatar} up />}
          </div>
        </div>
      </aside>

      {/* top bar: wordmark + search pill */}
      <header className={`topbar ${solid ? 'solid' : ''}`} data-nav-zone="top">
        <NavLink to="/browse" className="topbar-logo" aria-label="Film Club home"><Logo small /></NavLink>
        <div className="topbar-right">
          <button className="search-pill" onClick={() => nav('/search')}>
            <IconSearch size={16} /><span>Search movies, shows, people</span>
          </button>
          <button className="topbar-avatar" ref={topAvatar} aria-label="Profile menu" onClick={() => setMenu((m) => (m ? false : 'top'))}>
            <Avatar index={profile?.avatar} size={30} />
          </button>
        </div>
      </header>

      {/* bottom tabs (phones) */}
      <nav className="tabs" aria-label="Main" data-nav-zone="tabs">
        {[LINKS[0], LINKS[1], LINKS[2], LINKS[3]].map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>
            <Icon size={22} /><span>{label === 'TV Shows' ? 'TV' : label}</span>
          </NavLink>
        ))}
        <button className={`tab ${more ? 'active' : ''}`} onClick={() => setMore((m) => !m)} aria-expanded={more}>
          <IconMenu size={22} /><span>More</span>
        </button>
        {more && (
          <div className="tabs-more" data-nav-layer>
            <NavLink to="/latest" className="dropdown-item"><IconSpark size={18} /> New & Popular</NavLink>
            <NavLink to="/my-list" className="dropdown-item"><IconBookmark size={18} /> My List</NavLink>
            <NavLink to="/settings" className="dropdown-item"><IconGear size={18} /> Settings & sources</NavLink>
            <NavLink to="/profiles/manage" className="dropdown-item">✎ Manage profiles</NavLink>
            <button className="dropdown-item" onClick={() => { selectProfile(null); nav('/'); }}>⇄ Who's watching?</button>
          </div>
        )}
      </nav>
      {menu && <div className="menu-catcher" onClick={() => setMenu(false)} />}
      {menu === 'top' && <div className="topbar-menu"><ProfileMenu onClose={() => setMenu(false)} returnFocus={topAvatar} /></div>}
    </>
  );
}
