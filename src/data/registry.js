// How Film Club opens a title on each source.
//
// Placeholders in URL templates:
//   {tmdb} TMDB id   {imdb} IMDb id   {s} season   {e} episode   {t} start time in seconds   {lang} subtitle language
//
// "Direct players" take a title id and play it straight away inside Film Club, which is what makes
// automatic playback possible. FMHY websites are full sites; the ones listed in SITE_TEMPLATES can be
// opened straight on the right title, the rest open on their home page as a manual backup.

export const DIRECT_PLAYERS = [
  {
    id: 'vidlink', name: 'VidLink', quality: '1080p', subtitles: true, progressEvents: true,
    servers: ['https://vidlink.pro'],
    movie: '/movie/{tmdb}?primaryColor=e50914&autoplay=true&startAt={t}',
    tv: '/tv/{tmdb}/{s}/{e}?primaryColor=e50914&autoplay=true&nextbutton=false&startAt={t}',
  },
  {
    id: 'vidfast', name: 'VidFast', quality: '4K', subtitles: true, progressEvents: true,
    servers: ['https://vidfast.vc', 'https://vidfast.pro'],
    movie: '/movie/{tmdb}?autoPlay=true&theme=E50914&startAt={t}',
    tv: '/tv/{tmdb}/{s}/{e}?autoPlay=true&theme=E50914&nextButton=false&autoNext=false&startAt={t}',
  },
  {
    id: 'videasy', name: 'Videasy', quality: '4K', subtitles: true, progressEvents: true,
    servers: ['https://player.videasy.net'],
    movie: '/movie/{tmdb}?color=E50914&progress={t}',
    tv: '/tv/{tmdb}/{s}/{e}?color=E50914&nextEpisode=false&episodeSelector=false&progress={t}',
  },
  {
    id: '111movies', name: '111Movies', quality: '1080p', subtitles: true,
    servers: ['https://111movies.com'],
    movie: '/movie/{tmdb}', tv: '/tv/{tmdb}/{s}/{e}',
  },
  {
    id: 'vidrock', name: 'VidRock', quality: '1080p', subtitles: true,
    servers: ['https://vidrock.net'],
    movie: '/movie/{tmdb}', tv: '/tv/{tmdb}/{s}/{e}',
  },
  {
    id: 'vidup', name: 'VidUp', quality: '1080p', subtitles: true,
    servers: ['https://vidup.to'],
    movie: '/movie/{tmdb}', tv: '/tv/{tmdb}/{s}/{e}',
  },
  {
    id: 'vidsrc-cc', name: 'VidSrc CC', quality: '1080p', subtitles: true,
    servers: ['https://vidsrc.cc'],
    movie: '/v2/embed/movie/{tmdb}?autoPlay=true', tv: '/v2/embed/tv/{tmdb}/{s}/{e}?autoPlay=true',
  },
  {
    id: 'vidsrc', name: 'VidSrc', quality: '1080p', subtitles: true,
    servers: ['https://vidsrc.xyz', 'https://vidsrc.net', 'https://vidsrc.in', 'https://vidsrc.pm'],
    movie: '/embed/movie?tmdb={tmdb}&ds_lang={lang}',
    tv: '/embed/tv?tmdb={tmdb}&season={s}&episode={e}&ds_lang={lang}',
  },
  {
    id: 'vidsrc-wtf', name: 'VidSrc WTF', quality: '1080p', subtitles: true,
    servers: ['https://vidsrc.wtf/api/1', 'https://vidsrc.wtf/api/2', 'https://vidsrc.wtf/api/3'],
    movie: '/movie/?id={tmdb}', tv: '/tv/?id={tmdb}&s={s}&e={e}',
  },
  {
    id: 'embedsu', name: 'EmbedSu', quality: '1080p', subtitles: true,
    servers: ['https://embed.su'],
    movie: '/embed/movie/{tmdb}', tv: '/embed/tv/{tmdb}/{s}/{e}',
  },
  {
    id: 'filmu', name: 'Filmu', quality: '1080p', subtitles: false,
    servers: ['https://embed.filmu.fun'],
    movie: '/movie/{tmdb}', tv: '/tv/{tmdb}/{s}/{e}',
  },
  {
    id: 'autoembed', name: 'AutoEmbed', quality: '1080p', subtitles: true,
    servers: ['https://player.autoembed.cc'],
    movie: '/embed/movie/{tmdb}', tv: '/embed/tv/{tmdb}/{s}/{e}',
  },
  {
    id: '2embed', name: '2Embed', quality: '1080p', subtitles: false,
    servers: ['https://www.2embed.cc'],
    movie: '/embed/{imdb}', tv: '/embedtv/{imdb}&s={s}&e={e}',
  },
  {
    id: 'multiembed', name: 'MultiEmbed', quality: '1080p', subtitles: false,
    servers: ['https://multiembed.mov'],
    movie: '/?video_id={imdb}', tv: '/?video_id={imdb}&s={s}&e={e}',
  },
];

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
