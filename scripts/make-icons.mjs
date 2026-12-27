// Draws Film Club's app icon (a golden film reel on a dark rounded square) as a 1024px PNG,
// with no image libraries. Output: build-resources/icon.png (used for Windows and macOS installers).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { iconPng } from './icon-art.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'build-resources'), { recursive: true });
writeFileSync(join(root, 'build-resources', 'icon.png'), iconPng(1024, 'square'));
console.log('Wrote build-resources/icon.png');
