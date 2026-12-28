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

  // previews: measure smoothness and weight while moving with the keys (written to the address as m=...)
  const perf = { frames: 0, long: 0, max: 0, lost: 0, lastKey: 0, prev: 0, players: 0, seen: new Set() };
  window.__fcPerf = perf;
  const tick = (t) => {
    if (perf.prev && t - perf.lastKey < 1000) {
      const gap = t - perf.prev;
      perf.frames++;
      if (gap > 34) perf.long++;
      if (gap > perf.max) perf.max = gap;
    }
    perf.prev = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.addEventListener('keydown', (e) => {
    perf.lastKey = performance.now();
    setTimeout(() => {
      const a = document.activeElement;
      if (!a || a === document.body) perf.lost++;
      else perf.seen.add((a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 30));
    }, 120);
  }, true);
  const report = () => {
    const u = new URL(location.href);
    const heap = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1;
    const players = document.querySelectorAll('iframe, video').length;
    perf.players = Math.max(perf.players, players);
    u.searchParams.set('m', `frames:${perf.frames} long:${perf.long} max:${Math.round(perf.max)} dom:${document.getElementsByTagName('*').length} img:${performance.getEntriesByType('resource').filter((r) => r.initiatorType === 'img' || r.initiatorType === 'css').length} heap:${heap} players:${players}/${perf.players} lost:${perf.lost} seen:${perf.seen.size}`);
    history.replaceState(history.state, '', u);
  };
  window.addEventListener('keyup', () => setTimeout(report, 200));
  setInterval(() => { const n = document.querySelectorAll('iframe, video').length; perf.players = Math.max(perf.players, n); }, 250);
}

applyPlatformClasses();
installSpatialNav();
// Android TV app: Home / sleep / back again (the player releases the video in the background)
window.Capacitor?.Plugins?.App?.addListener?.('appStateChange', ({ isActive }) => {
  window.dispatchEvent(new CustomEvent(isActive ? 'fc:foreground' : 'fc:background'));
});
// desktop app: menu bar and shortcut commands (Cmd/Ctrl+, Settings, Cmd/Ctrl+F Search)
window.filmclub?.onCommand?.((c) => {
  const to = { settings: '#/settings', search: '#/search', home: '#/browse' }[c];
  if (to && location.hash.split('?')[0] !== to) location.hash = to;
});
loadSources().then(installBackgroundChecks);

createRoot(document.getElementById('root')).render(
  <HashRouter>
    <App />
  </HashRouter>,
);
