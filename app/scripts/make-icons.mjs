// Draws Film Club's app icon (a golden film reel on a dark rounded square) as a 1024px PNG,
// with no image libraries. Output: build-resources/icon.png (used for Windows and macOS installers).
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const N = 1024;
const px = Buffer.alloc(N * N * 4);

const mix = (a, b, t) => a + (b - a) * t;
function put(x, y, r, g, b, a) {
  const i = (y * N + x) * 4;
  const A = a / 255;
  const inv = 1 - A;
  px[i] = Math.round(r * A + px[i] * inv);
  px[i + 1] = Math.round(g * A + px[i + 1] * inv);
  px[i + 2] = Math.round(b * A + px[i + 2] * inv);
  px[i + 3] = Math.min(255, Math.round(a + px[i + 3] * inv));
}
// soft edge coverage for a signed distance (negative = inside)
const cover = (d) => Math.max(0, Math.min(1, 0.5 - d));

const R = 180; // corner radius of the tile
const cx = N / 2;
const cy = N / 2;
const reelR = 360;
const holes = [0, 72, 144, 216, 288].map((a) => [cx + 200 * Math.sin((a * Math.PI) / 180), cy - 200 * Math.cos((a * Math.PI) / 180)]);

for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    // rounded square tile
    const qx = Math.max(Math.abs(x + 0.5 - cx) - (N / 2 - R), 0);
    const qy = Math.max(Math.abs(y + 0.5 - cy) - (N / 2 - R), 0);
    const dTile = Math.hypot(qx, qy) - R;
    const tile = cover(dTile);
    if (tile <= 0) continue;
    const t = y / N;
    put(x, y, mix(28, 11, t), mix(22, 12, t), mix(16, 14, t), 255 * tile);

    // golden reel with a diagonal gradient
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    let reel = cover(d - reelR);
    if (reel > 0) {
      const g = (x + y) / (2 * N);
      let hole = cover(Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - 70);
      for (const [hx, hy] of holes) hole = Math.max(hole, cover(Math.hypot(x + 0.5 - hx, y + 0.5 - hy) - 80));
      reel *= 1 - hole;
      put(x, y, mix(255, 224, g), mix(217, 144, g), mix(138, 47, g), 255 * reel * tile);
    }
  }
}

function png(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

mkdirSync(join(root, 'build-resources'), { recursive: true });
writeFileSync(join(root, 'build-resources', 'icon.png'), png(N, N, px));
console.log('Wrote build-resources/icon.png');
