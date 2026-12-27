// Tests which sources answer from the network this runs on, and writes public/reachability.json.
// Run it from a home connection in India (Jio, Airtel, ACT...) to refresh the "works without a VPN"
// starting data that ships with the app. The app also re-checks on every device by itself.
// Usage: node scripts/check-reachability.mjs "IN · Jio"
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { DIRECT_PLAYERS } from '../src/data/registry.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const label = process.argv[2] || 'unknown network';

async function probe(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, { redirect: 'follow', signal: ctrl.signal, headers: { 'User-Agent': 'Mozilla/5.0' } });
    return res.status < 500 || res.status === 503; // 403/503 are usually bot walls, the site is up
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function pool(items, size, fn) {
  const results = [];
  let i = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (i < items.length) { const n = i++; results[n] = await fn(items[n]); }
  }));
  return results;
}

const sources = JSON.parse(await readFile(join(root, 'public', 'sources.json'), 'utf8'));
const origins = new Set();
for (const p of DIRECT_PLAYERS) for (const s of p.servers) origins.add(new URL(s).origin);
for (const site of sources.sites) for (const s of site.servers) { try { origins.add(new URL(s.url).origin); } catch {} }
const list = [...origins];
const ok = await pool(list, 16, probe);
const hosts = {};
list.forEach((o, n) => { hosts[new URL(o).hostname] = ok[n]; });
const doc = { network: label, checkedAt: new Date().toISOString(), hosts };
await writeFile(join(root, 'public', 'reachability.json'), JSON.stringify(doc, null, 1) + '\n');
const good = Object.values(hosts).filter(Boolean).length;
console.log(`${good}/${list.length} sources answered on ${label}`);
