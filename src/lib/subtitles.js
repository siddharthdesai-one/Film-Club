// Subtitles that Film Club draws itself: reading WebVTT and SRT files, finding the line for a moment in the
// video, matching languages, and the look chosen in Settings. Shared by every platform and player mode.

/** "00:01:02,500" / "01:02.5" / "62.5" -> seconds */
function stamp(s) {
  const p = s.trim().replace(',', '.').split(':').map(Number);
  if (p.some((n) => !Number.isFinite(n))) return NaN;
  return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0];
}

// shown as plain text (never as HTML), so formatting tags are simply dropped
const clean = (t) => t
  .replace(/<[^>]*>/g, '')
  .replace(/\{\\[^}]*\}/g, '') // SSA override tags that sneak into SRT files
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .trim();

/** Text of a line from a video's own subtitle track, as plain text. */
export const cleanCueText = (t) => clean(String(t || ''));

/** Read a .vtt or .srt file. Returns [{ start, end, text }] sorted by start, or [] if it isn't subtitles. */
export function parseSubtitles(raw) {
  if (typeof raw !== 'string') return [];
  const text = raw.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const blocks = text.split(/\n{2,}/);
  const cues = [];
  for (const b of blocks) {
    const lines = b.split('\n').filter((l, i) => i > 0 || l.trim() !== '');
    const at = lines.findIndex((l) => l.includes('-->'));
    if (at < 0) continue;
    const [a, rest] = lines[at].split('-->');
    const start = stamp(a);
    const end = stamp((rest || '').trim().split(/\s+/)[0] || '');
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    const body = clean(lines.slice(at + 1).join('\n'));
    if (body) cues.push({ start, end, text: body });
  }
  return cues.sort((x, y) => x.start - y.start);
}

/** The lines showing at time t (seconds), already corrected by the timing offset. Binary search: cheap every frame. */
export function cuesAt(cues, t) {
  if (!cues || !cues.length) return [];
  let lo = 0;
  let hi = cues.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (cues[mid].start <= t) lo = mid; else hi = mid - 1; }
  const out = [];
  // cues can overlap: look back a little from the last one that started
  for (let i = lo; i >= 0 && i > lo - 8; i--) if (cues[i].start <= t && t < cues[i].end) out.unshift(cues[i]);
  return out;
}

// Languages: sites label tracks as "en", "eng", "English" or "English [CC]"; settings store a short code.
const NAMES = {
  en: ['english', 'eng'], hi: ['hindi', 'हिन्दी', 'hin'], ta: ['tamil', 'தமிழ்'], te: ['telugu', 'తెలుగు'], ml: ['malayalam'], kn: ['kannada'],
  bn: ['bengali', 'bangla', 'বাংলা'], mr: ['marathi'], gu: ['gujarati'], pa: ['punjabi', 'ਪੰਜਾਬੀ'], ur: ['urdu', 'اُردُو'],
  es: ['spanish', 'español', 'espanol', 'spa'], fr: ['french', 'français', 'francais', 'fre', 'fra'], de: ['german', 'deutsch', 'ger', 'deu'],
  it: ['italian', 'italiano'], pt: ['portuguese', 'português', 'portugues', 'por'], ru: ['russian', 'русский'], ar: ['arabic', 'العربية', 'اَلْعَرَبِيَّةُ', 'ara'],
  zh: ['chinese', '中文', 'chi', 'zho'], ja: ['japanese', '日本語', 'jpn'], ko: ['korean', '한국어', 'kor'], id: ['indonesian', 'bahasa indonesia', 'ind'],
  ms: ['malay', 'bahasa melayu'], tr: ['turkish', 'türkçe'], nl: ['dutch', 'nederlands'], pl: ['polish', 'polski'], sv: ['swedish', 'svenska'],
  th: ['thai', 'ไทย'], vi: ['vietnamese', 'tiếng việt'], fil: ['filipino', 'tagalog'], sw: ['swahili', 'kiswahili'],
};
export const LANGUAGE_NAMES = { en: 'English', hi: 'Hindi', ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', kn: 'Kannada', bn: 'Bengali', mr: 'Marathi', es: 'Spanish', fr: 'French', de: 'German', it: 'Italian', pt: 'Portuguese', ru: 'Russian', ar: 'Arabic', zh: 'Chinese', ja: 'Japanese', ko: 'Korean', id: 'Indonesian' };

/** Best guess at the short language code of a track from its language and label. '' if unknown. */
export function langOf(track) {
  const raw = `${track.lang || ''} ${track.label || ''}`.toLowerCase();
  const code = (track.lang || '').toLowerCase().split(/[-_]/)[0];
  if (code && NAMES[code]) return code;
  for (const [c, names] of Object.entries(NAMES)) {
    if (code === c) return c;
    if (names.some((n) => code === n || raw.includes(n))) return c;
  }
  return code.length === 2 ? code : '';
}

/** Pick the track for the profile's language (null if there's none in that language). */
export function pickTrack(tracks, lang) {
  const want = (lang || 'en').toLowerCase();
  const same = tracks.filter((t) => langOf(t) === want);
  if (!same.length) return null;
  // prefer ordinary subtitles over "forced"/"SDH" ones
  return same.find((t) => !/forced|sdh|\bcc\b|signs/i.test(t.label || '')) || same[0];
}

/** Subtitle look from Settings (size, background, position, timing). */
export const SUB_SIZES = { small: 0.8, medium: 1, large: 1.25, xl: 1.55 };
export const SUB_BACKGROUNDS = { none: 'None', shadow: 'Shadow', box: 'Dark box' };
export const SUB_POSITIONS = { bottom: 'Bottom', raised: 'Higher' };
export function subStyle(settings = {}) {
  return {
    size: SUB_SIZES[settings.subSize] ? settings.subSize : 'medium',
    bg: SUB_BACKGROUNDS[settings.subBg] ? settings.subBg : 'shadow',
    pos: SUB_POSITIONS[settings.subPos] ? settings.subPos : 'bottom',
    offset: Number.isFinite(settings.subOffset) ? settings.subOffset : 0,
  };
}

/** Read a subtitle file from a link. Fails with a plain reason if the link isn't readable from Film Club. */
export async function loadSubtitleUrl(url) {
  if (!/^https?:\/\//i.test(url.trim())) throw new Error('That isn’t a web link (it should start with http:// or https://).');
  let res;
  try { res = await fetch(url.trim(), { credentials: 'omit' }); } catch { throw new Error('Couldn’t open that link. The site may not allow other apps to read it.'); }
  if (!res.ok) throw new Error(`The link answered with an error (${res.status}).`);
  const cues = parseSubtitles(await res.text());
  if (!cues.length) throw new Error('That file doesn’t look like .srt or .vtt subtitles.');
  return cues;
}

/** Read a subtitle file picked from the computer or a USB drive. */
export function loadSubtitleFile(file) {
  return new Promise((resolve, reject) => {
    if (!file) { reject(new Error('No file chosen.')); return; }
    if (file.size > 5 * 1024 * 1024) { reject(new Error('That file is too big to be subtitles.')); return; }
    const r = new FileReader();
    r.onload = () => { const cues = parseSubtitles(String(r.result || '')); if (cues.length) resolve(cues); else reject(new Error('That file doesn’t look like .srt or .vtt subtitles.')); };
    r.onerror = () => reject(new Error('Couldn’t read that file.'));
    r.readAsText(file);
  });
}
