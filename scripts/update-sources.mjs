// Refreshes public/sources.json from FMHY's video page.
// Usage: node scripts/update-sources.mjs            (downloads the latest list)
//        node scripts/update-sources.mjs file.md    (parses a local copy)
// GitHub Actions runs this every day (see .github/workflows/update-sources.yml).
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseFmhyVideo, FMHY_SOURCE_URL } from '../src/lib/fmhyParser.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'sources.json');

async function main() {
  const local = process.argv[2];
  let markdown;
  if (local) markdown = await readFile(local, 'utf8');
  else {
    const res = await fetch(FMHY_SOURCE_URL, { headers: { 'User-Agent': 'film-club-updater' } });
    if (!res.ok) throw new Error(`FMHY download failed: HTTP ${res.status}`);
    markdown = await res.text();
  }
  const parsed = parseFmhyVideo(markdown);
  if (parsed.sites.length < 20) throw new Error(`Only ${parsed.sites.length} sites parsed; FMHY's format may have changed.`);

  let previous = null;
  try { previous = JSON.parse(await readFile(out, 'utf8')); } catch {}
  const doc = { source: 'https://fmhy.net/video', updatedAt: parsed.parsedAt, sections: parsed.sections, sites: parsed.sites };
  const same = previous && JSON.stringify(previous.sites) === JSON.stringify(doc.sites);
  if (same) {
    console.log(`No changes on FMHY (${doc.sites.length} sites).`);
    return;
  }
  await writeFile(out, JSON.stringify(doc, null, 1) + '\n');
  console.log(`Wrote ${doc.sites.length} sites to public/sources.json`, parsed.sections);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
