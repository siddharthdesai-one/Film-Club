// Remote-control (D-pad) navigation: arrow keys move focus to the next control in that direction,
// OK/Enter presses it, Back closes the top layer. Also works with a keyboard on desktop.
//
// The screen is split into zones: the side menu (data-nav-zone="menu") and the content. Up/Down never
// leaves the zone you're in; Left from the start of the content opens the menu, Right from the menu goes
// back to where you were. Inside a row of titles, Left/Right stays in the row.
const SELECTOR = 'a[href]:not([tabindex="-1"]), button:not([disabled]):not([tabindex="-1"]), input:not([tabindex="-1"]), select, textarea, [tabindex]:not([tabindex="-1"])';

let backHandlers = [];
export function pushBack(fn) { backHandlers.push(fn); return () => { backHandlers = backHandlers.filter((f) => f !== fn); }; }
export function goBack() {
  const fn = backHandlers[backHandlers.length - 1];
  if (fn) { fn(); return true; }
  return false;
}

// Screens (like the video player) can take keys before normal movement: fn(event) returns true if it handled it.
let keyHandlers = [];
export function pushKeyHandler(fn) { keyHandlers.push(fn); return () => { keyHandlers = keyHandlers.filter((f) => f !== fn); }; }

const isTv = () => document.documentElement.classList.contains('tv');

function shown(el) {
  if (el.closest('[inert],[aria-hidden="true"]')) return false;
  if (el.checkVisibility) return el.checkVisibility({ visibilityProperty: true, opacityProperty: false });
  const st = getComputedStyle(el);
  return st.visibility !== 'hidden' && st.display !== 'none';
}

function scope() {
  const layers = document.querySelectorAll('[data-nav-layer]');
  return layers.length ? layers[layers.length - 1] : document.body;
}

const zoneOf = (el) => el.closest('[data-nav-zone]')?.getAttribute('data-nav-zone') || 'content';

/** Focusable controls in `root` that are on or near the screen (keeps each key press fast on TVs). */
function candidates(root) {
  const vh = window.innerHeight;
  const out = [];
  for (const el of root.querySelectorAll(SELECTOR)) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (r.bottom < -vh * 1.5 || r.top > vh * 2.5) continue;
    if (!shown(el)) continue;
    out.push({ el, r });
  }
  return out;
}

let lastContent = null;
document.addEventListener('focusin', (e) => {
  const t = e.target;
  if (t instanceof Element && zoneOf(t) === 'content' && t.matches(SELECTOR)) lastContent = t;
});

function pickNearest(list, a, dir, active) {
  // Up/Down onto a line of ordinary buttons (not titles): land on the first button of that line
  const TILE = '.card-btn, .similar-card, .profile-tile, .episode, .top10-item';
  if ((dir === 'up' || dir === 'down') && active && !active.matches(TILE)) {
    const ahead = list.filter(({ r }) => (dir === 'down' ? r.top >= a.bottom - 4 : r.bottom <= a.top + 4));
    if (ahead.length) {
      const gapOf = ({ r }) => (dir === 'down' ? r.top - a.bottom : a.top - r.bottom);
      const min = Math.min(...ahead.map(gapOf));
      const line = ahead.filter((c) => gapOf(c) <= min + 10);
      if (line.length > 1 && !line.some((c) => c.el.matches(TILE))) {
        return line.reduce((x, y) => (y.r.left < x.r.left ? y : x)).el;
      }
    }
  }
  let best = null;
  let bestScore = Infinity;
  const ac = { x: a.left + a.width / 2, y: a.top + a.height / 2 };
  for (const { el, r } of list) {
    let gap; let cross;
    if (dir === 'left') { if (r.right > a.left + 4) continue; gap = a.left - r.right; cross = Math.abs(r.top + r.height / 2 - ac.y); }
    else if (dir === 'right') { if (r.left < a.right - 4) continue; gap = r.left - a.right; cross = Math.abs(r.top + r.height / 2 - ac.y); }
    else if (dir === 'up') { if (r.bottom > a.top + 4) continue; gap = a.top - r.bottom; cross = Math.max(0, r.left - ac.x, ac.x - r.right); }
    else { if (r.top < a.bottom - 4) continue; gap = r.top - a.bottom; cross = Math.max(0, r.left - ac.x, ac.x - r.right); }
    const s = Math.max(0, gap) + cross * (dir === 'up' || dir === 'down' ? 1.2 : 3);
    if (s < bestScore) { bestScore = s; best = el; }
  }
  return best;
}

function scroller(el) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 4) return p;
  }
  return null;
}

/** Bring the newly focused control into view the way a TV app does (instant on TV). */
function reveal(el) {
  const behavior = isTv() ? 'auto' : 'smooth';
  // things pinned to the screen (menu, player controls, pop-up menus) never scroll the page
  for (let p = el; p && p !== document.body; p = p.parentElement) {
    if (getComputedStyle(p).position === 'fixed' && !p.classList.contains('modal-backdrop')) return;
  }
  // inside a row: slide the row so the title is fully visible
  const track = el.closest('[data-row]');
  if (track) {
    const card = el.closest('.card') || el;
    const left = card.offsetLeft - track.offsetLeft;
    const pad = 12;
    if (left - pad < track.scrollLeft) track.scrollTo({ left: Math.max(0, left - pad), behavior });
    else if (left + card.offsetWidth + pad > track.scrollLeft + track.clientWidth) track.scrollTo({ left: left + card.offsetWidth + pad - track.clientWidth, behavior });
  }
  const box = scroller(el);
  if (!box && el.closest('.hero')) { window.scrollTo({ top: 0, behavior }); return; }
  const row = el.closest('.row');
  const vh = box ? box.clientHeight : window.innerHeight;
  const top0 = box ? box.getBoundingClientRect().top : 0;
  if (row && !box) {
    // keep the focused row near the top of the screen, like Netflix on TV
    const target = window.scrollY + row.getBoundingClientRect().top - vh * 0.1;
    window.scrollTo({ top: Math.max(0, target), behavior });
    return;
  }
  const r = el.getBoundingClientRect();
  const margin = Math.min(120, vh * 0.18);
  let delta = 0;
  if (r.top - top0 < margin) delta = r.top - top0 - margin;
  else if (r.bottom - top0 > vh - margin) delta = r.bottom - top0 - (vh - margin);
  if (delta) (box || window).scrollBy({ top: delta, behavior });
}

function focusEl(el) {
  el.focus({ preventScroll: true });
  reveal(el);
  return true;
}

/** When nothing to move to, scroll the page (or the open pop-up) so text further down can be read. */
function scrollInstead(dir, from) {
  if (dir !== 'up' && dir !== 'down') return false;
  const box = (from && scroller(from)) || (scope() !== document.body ? scroller(scope().querySelector('*') || scope()) : null);
  const el = box || document.scrollingElement;
  const max = el.scrollHeight - el.clientHeight;
  if (dir === 'down' && el.scrollTop >= max - 2) return false;
  if (dir === 'up' && el.scrollTop <= 0) return false;
  const step = (box ? box.clientHeight : window.innerHeight) * 0.45 * (dir === 'down' ? 1 : -1);
  (box || window).scrollBy({ top: step, behavior: isTv() ? 'auto' : 'smooth' });
  return true;
}

function move(dir) {
  const root = scope();
  const active = document.activeElement;
  if (!active || active === document.body || !root.contains(active) || !active.isConnected) {
    const list = candidates(root);
    const auto = root.querySelector('[data-autofocus]');
    const first = (auto && list.find((c) => c.el === auto)?.el) || list.find((c) => c.r.top >= 0 && zoneOf(c.el) === 'content')?.el || list[0]?.el;
    return first ? focusEl(first) : false;
  }
  const a = active.getBoundingClientRect();
  const zone = zoneOf(active);
  const track = active.closest('[data-row]');

  // Left/Right inside a row of titles stays in the row
  if (track && (dir === 'left' || dir === 'right')) {
    const best = pickNearest(candidates(track), a, dir);
    if (best) return focusEl(best);
    if (dir === 'right') return true; // end of the row: stay put
  }

  const all = candidates(root);
  let list = all.filter((c) => c.el !== active && zoneOf(c.el) === zone);
  // coming down from a row of titles, skip the next row's Movies/Shows switch and land on its titles
  if (track && dir === 'down') {
    const noHeads = list.filter((c) => !c.el.closest('.row-head'));
    if (pickNearest(noHeads, a, dir, active)) list = noHeads;
  }
  let best = pickNearest(list, a, dir, active);

  if (!best && (dir === 'left' || dir === 'right')) {
    const others = all.filter((c) => c.el !== active && zoneOf(c.el) !== zone);
    if (zone !== 'menu' && dir === 'left') {
      // open the side menu on the current page's item
      best = others.find((c) => c.el.classList.contains('active') && zoneOf(c.el) === 'menu')?.el || pickNearest(others, a, dir);
    } else if (zone === 'menu' && dir === 'right') {
      const back = lastContent && lastContent.isConnected && all.find((c) => c.el === lastContent);
      best = back ? lastContent : (others.find((c) => c.el.hasAttribute('data-autofocus'))?.el || pickNearest(others, a, dir));
    }
  }
  // moving up/down into another row lands on the first title showing in that row (where you left it)
  const toTrack = best?.closest('[data-row]');
  if (toTrack && toTrack !== track && (dir === 'up' || dir === 'down')) {
    const tl = toTrack.getBoundingClientRect().left;
    const first = [...toTrack.querySelectorAll('.card-btn')].find((b) => b.getBoundingClientRect().left >= tl - 2);
    if (first) best = first;
  }
  // entering a Movies/Shows switch lands on the option that's already chosen
  const seg = best?.closest('.seg, .tabs-mini');
  if (seg && !active.closest('.seg, .tabs-mini')) best = seg.querySelector('.on') || best;
  if (best) return focusEl(best);
  if (zone !== 'content') return dir === 'up' || dir === 'down';
  return scrollInstead(dir, active) || dir === 'up' || dir === 'down';
}

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

export function installSpatialNav() {
  window.addEventListener('keydown', (e) => {
    for (let i = keyHandlers.length - 1; i >= 0; i--) {
      if (keyHandlers[i](e)) { e.preventDefault(); e.stopPropagation(); return; }
    }
    const t = e.target;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') && !['range', 'checkbox', 'radio'].includes(t.type);
    const dir = KEYS[e.key];
    if (dir) {
      if (typing && (dir === 'left' || dir === 'right')) return;
      if (t?.tagName === 'SELECT' && !isTv()) return;
      if (move(dir)) e.preventDefault();
      return;
    }
    // OK presses the selected control the same way on every remote (and toggles switches, which ignore Enter)
    if (e.key === 'Enter' && !e.repeat && t && (t.tagName === 'BUTTON' || t.tagName === 'A' || (t.tagName === 'INPUT' && (t.type === 'checkbox' || t.type === 'radio')))) {
      e.preventDefault(); t.click(); return;
    }
    const back = e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack' || e.keyCode === 10009 || e.keyCode === 461 || (e.key === 'Backspace' && !typing);
    if (back) {
      if (goBack()) e.preventDefault();
      else if (e.key !== 'Escape' && history.length > 1) { history.back(); e.preventDefault(); }
    }
  }, true);

  // Android TV / Fire TV hardware Back button (native app)
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.() && cap.Plugins?.App) {
    cap.Plugins.App.addListener('backButton', () => {
      if (goBack()) return;
      if (location.hash && location.hash !== '#/' && location.hash !== '#/browse') history.back();
      else cap.Plugins.App.exitApp();
    });
  }
  // Desktop app: Escape pressed while the video player has focus
  window.filmclub?.onBack?.(() => { if (!goBack()) history.back(); });
}

/** Focus the screen's main button if nothing has focus yet (TV only), without scrolling. */
export function autofocusIfIdle(el) {
  if (!isTv() || !el) return;
  const a = document.activeElement;
  if (!a || a === document.body || !a.isConnected) el.focus({ preventScroll: true });
}
