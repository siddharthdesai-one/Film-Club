// Parses FMHY's video page (the Markdown source behind fmhy.net/video) into a list of
// streaming websites, each with its mirror domains ("servers") and feature tags.
// Pure ES module with no dependencies so both the app and the Node update script use it.

export const FMHY_SOURCE_URL = 'https://raw.githubusercontent.com/fmhy/edit/main/docs/video.md';

// Sections of fmhy.net/video that hold sites which can play movies / TV shows.
export const PLAYABLE_SECTIONS = {
  'Stream Aggregators': 'aggregator',
  'P-Stream Forks': 'pstream',
  'Dedicated-Server': 'dedicated',
  'Multi-Server': 'multi',
  'Anime Streaming': 'anime',
  'Drama Streaming': 'drama',
  'Cartoon Streaming': 'cartoon',
};

const MIRROR_LABEL = /^(\d+|beta|mirror|backup|alt|new)$/i;
const SKIP_HOSTS = /(reddit\.com|github\.com|discord\.(gg|com)|t\.me|telegram\.me|rentry\.co|cse\.google\.com|fmhy\.net)/i;

function cleanText(s) {
  return s.replace(/[​⁠]/g, '').replace(/\*\*/g, '').trim();
}

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// Split "prefix - features" at the first " - " that isn't inside [...] or (...)
function splitLine(line) {
  let depth = 0;
  for (let i = 0; i < line.length - 2; i++) {
    const c = line[i];
    if (c === '[' || c === '(') depth++;
    else if (c === ']' || c === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && line.startsWith(' - ', i)) return [line.slice(0, i), line.slice(i + 3)];
  }
  return [line, ''];
}

function parseFeatures(text) {
  const plain = text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
  const tags = plain.split('/').map((t) => cleanText(t)).filter(Boolean);
  const f = {
    quality: null,
    dualAudio: false,
    subtitles: false,
    adToggle: false,
    popupFree: false,
    signup: false,
    sources: null,
    tags: [],
  };
  for (const t of tags) {
    const lower = t.toLowerCase();
    const q = lower.match(/\b(4k|2160p|1080p|720p|480p)\b/);
    if (q && !f.quality) f.quality = q[1] === '2160p' ? '4K' : q[1].toUpperCase().replace('P', 'p');
    if (lower.includes('dual audio')) f.dualAudio = true;
    if (lower.includes('subs')) f.subtitles = true;
    if (lower.includes('ad-toggle')) f.adToggle = true;
    if (/pop ?up \+ redirect free/.test(lower)) f.popupFree = true;
    if (/sign[- ]?up|invite code/.test(lower)) f.signup = true;
    const src = lower.match(/(\d+)\s+sources/);
    if (src) f.sources = Number(src[1]);
    if (!/^(discord|telegram|subreddit|github|status|mirrors|clones|note|guide|x|twitter)$/i.test(t) && t.length < 40) f.tags.push(t);
  }
  return f;
}

function parseEntry(line, section) {
  const body = line.replace(/^\s*\*\s*/, '');
  let star = 0;
  let rest = body;
  if (rest.startsWith('🌟')) { star = 2; rest = rest.slice(2).trim(); }
  else if (rest.startsWith('⭐')) { star = 1; rest = rest.slice(1).trim(); }
  if (/^\*\*note\*\*/i.test(rest)) return [];

  const [prefix, featuresText] = splitLine(rest);
  const links = [...prefix.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)].map((m) => ({ label: cleanText(m[1]), url: m[2] }));
  if (!links.length) return [];

  const features = parseFeatures(featuresText);
  const sites = [];
  for (const link of links) {
    if (SKIP_HOSTS.test(link.url) || !/^https?:\/\//.test(link.url)) continue;
    const host = hostOf(link.url);
    if (!host) continue;
    const prev = sites[sites.length - 1];
    if (prev && MIRROR_LABEL.test(link.label)) {
      prev.servers.push({ label: `Server ${prev.servers.length + 1}`, url: link.url, host });
      continue;
    }
    sites.push({
      id: slug(link.label) || slug(host),
      name: link.label.replace(/\.$/, ''),
      section,
      star,
      features,
      servers: [{ label: 'Server 1', url: link.url, host }],
    });
  }
  return sites;
}

/** Parse the Markdown of fmhy.net/video. Returns { sites, sections, parsedAt }. */
export function parseFmhyVideo(markdown) {
  const lines = markdown.split(/\r?\n/);
  let current = null;
  const sites = [];
  const seen = new Set();
  const sectionCounts = {};
  for (const raw of lines) {
    const h = raw.match(/^#{1,3}\s*[►▷]?\s*(?:\[([^\]]+)\]\([^)]*\)|(.+))$/);
    if (h) {
      const title = cleanText(h[1] || h[2] || '');
      current = PLAYABLE_SECTIONS[title] ? title : null;
      continue;
    }
    if (!current || !/^\s*\*\s/.test(raw)) continue;
    for (const site of parseEntry(raw, PLAYABLE_SECTIONS[current])) {
      let id = site.id;
      let n = 2;
      while (seen.has(id)) id = `${site.id}-${n++}`;
      site.id = id;
      seen.add(id);
      sites.push(site);
      sectionCounts[current] = (sectionCounts[current] || 0) + 1;
    }
  }
  return { sites, sections: sectionCounts, parsedAt: new Date().toISOString() };
}
