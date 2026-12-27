// Remote-control (D-pad) navigation: arrow keys move focus to the nearest control in that direction,
// OK/Enter presses it, Back closes the top layer. Also works with a keyboard on desktop.
const SELECTOR = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"]), iframe';

let backHandlers = [];
export function pushBack(fn) { backHandlers.push(fn); return () => { backHandlers = backHandlers.filter((f) => f !== fn); }; }
export function goBack() {
  const fn = backHandlers[backHandlers.length - 1];
  if (fn) { fn(); return true; }
  return false;
}

function visible(el) {
  if (el.closest('[inert]') || el.closest('[aria-hidden="true"]')) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const st = getComputedStyle(el);
  return st.visibility !== 'hidden' && st.display !== 'none';
}

function scope() {
  const layers = document.querySelectorAll('[data-nav-layer]');
  return layers.length ? layers[layers.length - 1] : document.body;
}

function center(r) { return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

function move(dir) {
  const root = scope();
  const items = [...root.querySelectorAll(SELECTOR)].filter(visible);
  const active = document.activeElement;
  if (!active || active === document.body || !root.contains(active)) {
    const first = root.querySelector('[data-autofocus]') || items[0];
    first?.focus();
    return true;
  }
  const a = active.getBoundingClientRect();
  const ac = center(a);
  const sameRow = active.closest('[data-row]');
  let best = null;
  let bestScore = Infinity;
  for (const el of items) {
    if (el === active) continue;
    const r = el.getBoundingClientRect();
    const c = center(r);
    const dx = c.x - ac.x;
    const dy = c.y - ac.y;
    let main, cross;
    if (dir === 'left') { if (r.right > a.left + 4) continue; main = -dx; cross = Math.abs(dy); }
    else if (dir === 'right') { if (r.left < a.right - 4) continue; main = dx; cross = Math.abs(dy); }
    else if (dir === 'up') { if (r.bottom > a.top + 4) continue; main = -dy; cross = Math.abs(dx); }
    else { if (r.top < a.bottom - 4) continue; main = dy; cross = Math.abs(dx); }
    // keep left/right inside a row; up/down jump to the closest item in the next row
    if ((dir === 'left' || dir === 'right') && sameRow && el.closest('[data-row]') !== sameRow) continue;
    const s = main + cross * (dir === 'up' || dir === 'down' ? 0.6 : 2.5);
    if (s < bestScore) { bestScore = s; best = el; }
  }
  if (best) {
    best.focus({ preventScroll: true });
    best.scrollIntoView({ block: dir === 'up' || dir === 'down' ? 'center' : 'nearest', inline: 'nearest', behavior: 'smooth' });
    return true;
  }
  return false;
}

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

export function installSpatialNav() {
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') && t.type !== 'range';
    const dir = KEYS[e.key];
    if (dir) {
      if (typing && (dir === 'left' || dir === 'right')) return;
      if (move(dir)) e.preventDefault();
      return;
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
