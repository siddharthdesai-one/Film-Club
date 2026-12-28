// How Film Club opens a title on each source.
//
// Placeholders in URL templates:
//   {tmdb} TMDB id   {imdb} IMDb id   {s} season   {e} episode   {t} start time in seconds   {lang} subtitle language
//
// Video servers (servers.json) take a title id and play it straight away, which is what makes
// automatic playback possible. FMHY websites are full sites; the ones listed in SITE_TEMPLATES can be
// opened straight on the right title, the rest open on their home page as a manual backup.

import serverConfig from './servers.json';

// The video servers now live in one editable file: src/data/servers.json (name, URL, mode, priority, on/off).
export const SERVERS = serverConfig.servers;
export const DIRECT_PLAYERS = SERVERS.map((p) => ({ ...p, servers: p.urls }));

// Deep links for FMHY websites, matched by domain (or by FMHY section for whole families of sites).
// Patterns marked estimated were not confirmed against the live site and are demoted if they fail.
export const SITE_TEMPLATES = [
  { match: /(^|\.)mapple\./, movie: '/watch/movie/{tmdb}', tv: '/watch/tv/{tmdb}-{s}-{e}', estimated: true },
  { match: /rivestream\.|corsflix\./, movie: '/watch?type=movie&id={tmdb}', tv: '/watch?type=tv&id={tmdb}&season={s}&episode={e}', estimated: true },
  { section: 'pstream', movie: '/media/tmdb-movie-{tmdb}', tv: '/media/tmdb-tv-{tmdb}', episodeLevel: false, estimated: true },
];

export function siteTemplateFor(site, host) {
  return SITE_TEMPLATES.find((t) => (t.match && t.match.test(host)) || (t.section && t.section === site.section)) || null;
}

export function fillTemplate(base, template, vars) {
  let path = template;
  for (const [k, v] of Object.entries(vars)) path = path.split(`{${k}}`).join(v == null ? '' : String(v));
  // drop empty query parameters such as startAt=
  const url = new URL(base.replace(/\/$/, '') + path);
  for (const [k, v] of [...url.searchParams.entries()]) if (v === '') url.searchParams.delete(k);
  return url.toString();
}
