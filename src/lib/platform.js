// Works out where Film Club is running so each device gets the right layout and controls.
import { getState, setDevice } from './store.js';

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';

export const isElectron = typeof window !== 'undefined' && !!window.filmclub?.isElectron;
export const isCapacitor = typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.();
export const isMac = /Macintosh|Mac OS X/.test(ua);
export const isWindows = /Windows/.test(ua);

// Android TV, Google TV, Fire TV (AFT*), Tizen, webOS, Bravia, Chromecast...
const tvUA = /\b(Android TV|GoogleTV|SmartTV|SMART-TV|Tizen|Web0S|webOS|NetCast|BRAVIA|AFT[A-Z0-9]+|CrKey|AppleTV|HbbTV|Viera|Aquos|Roku)\b/i;

export function detectTv() {
  if (tvUA.test(ua)) return true;
  // Native Android build with no touch screen = a TV box
  if (isCapacitor && !('ontouchstart' in window) && navigator.maxTouchPoints === 0) return true;
  return false;
}

export function tvModeEnabled() {
  const forced = getState().device.tvMode;
  return forced == null ? detectTv() : forced;
}

export function setTvMode(on) { setDevice('tvMode', on); applyPlatformClasses(); }

export function platformName() {
  if (tvModeEnabled()) return 'TV';
  if (isElectron) return isMac ? 'macOS app' : isWindows ? 'Windows app' : 'Desktop app';
  if (isCapacitor) return 'Android app';
  return 'Browser';
}

export function applyPlatformClasses() {
  const c = document.documentElement.classList;
  c.toggle('tv', tvModeEnabled());
  c.toggle('electron', isElectron);
  c.toggle('mac', isMac && isElectron);
  c.toggle('native', isCapacitor);
}

/** A short, stable name for this platform, used to remember per-platform player results. Decided at launch from
 * how Film Club is running (app shell and system), never from the screen size. */
export function platformId() {
  if (isCapacitor) return detectTv() ? 'android-tv' : 'android';
  if (isElectron) return isMac ? 'macos' : isWindows ? 'windows' : 'desktop';
  return detectTv() ? 'tv-browser' : 'web';
}
