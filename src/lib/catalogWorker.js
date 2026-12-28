// Runs off the main thread: downloads title lists from Cinemeta, reads the JSON and keeps only what the
// screens need, so the TV's UI thread never stalls on big downloads or parsing.
const keep = (m, type) => ({
  id: m.id, type: m.type || type, name: m.name, poster: m.poster, background: m.background, logo: m.logo,
  imdbRating: m.imdbRating, releaseInfo: m.releaseInfo || m.year, year: m.year,
  description: m.description ? String(m.description).slice(0, 260) : '',
  genres: m.genres || m.genre, moviedb_id: m.moviedb_id, imdb_id: m.imdb_id, runtime: m.runtime,
});

self.onmessage = async (e) => {
  const { id, url, kind, type, limit } = e.data;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    let data;
    if (kind === 'catalog') data = (json.metas || []).filter((m) => m && m.poster && m.name).slice(0, limit || 60).map((m) => keep(m, type));
    else data = json.meta || null;
    self.postMessage({ id, ok: true, data });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err && err.message || err) });
  }
};
