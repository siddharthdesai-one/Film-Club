import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App.jsx';
import { installSpatialNav } from './lib/spatialNav.js';
import { applyPlatformClasses } from './lib/platform.js';
import { loadSources } from './lib/sources.js';
import { installBackgroundChecks } from './lib/backgroundCheck.js';
import { getState, createProfile, selectProfile, setDevice } from './lib/store.js';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/800.css';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import './styles.css';

// ?demo opens straight into a "Guest" profile (handy for previews and screenshots)
if (/[?&]demo\b/.test(location.search)) {
  const s = getState();
  if (!s.profiles.length) selectProfile(createProfile({ name: 'Guest', avatar: 2 }));
  else if (!s.current) selectProfile(s.profiles[0].id);
  if (/[?&]tv\b/.test(location.search)) setDevice('tvMode', true);
  // previews: note what's selected (and how far the page is scrolled) in the address, for automated checks
  const hint = (e) => setTimeout(() => {
    const t = document.activeElement || document.body;
    const er = t.getBoundingClientRect();
    const what = (t.getAttribute?.('aria-label') || t.textContent || t.className || t.tagName || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    const u = new URL(location.href);
    const dd = document.querySelector('.dropdown');
    const r = dd?.getBoundingClientRect();
    u.searchParams.set('f', `${what} @${Math.round(window.scrollY)} at:${Math.round(er.left)},${Math.round(er.top)}-${Math.round(er.right)},${Math.round(er.bottom)}${r ? ` menu:${Math.round(r.left)},${Math.round(r.top)}-${Math.round(r.right)},${Math.round(r.bottom)} of ${innerWidth}x${innerHeight}` : ''}`);
    const box = document.querySelector('.modal-backdrop, .sources-list');
    if (box) u.searchParams.set('box', String(Math.round(box.scrollTop)));
    u.searchParams.set('k', e.key || e.type);
    history.replaceState(history.state, '', u);
  }, 80);
  document.addEventListener('focusin', hint);
  window.addEventListener('keyup', hint);
}

applyPlatformClasses();
installSpatialNav();
loadSources().then(installBackgroundChecks);

createRoot(document.getElementById('root')).render(
  <HashRouter>
    <App />
  </HashRouter>,
);
