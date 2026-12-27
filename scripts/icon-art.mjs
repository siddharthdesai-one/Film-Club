// Film Club's app icon (a golden film reel on a dark tile), drawn pixel by pixel with no image libraries.
// Used for the Windows/macOS installers (make-icons.mjs) and the Android TV / Fire TV launcher icons
// (android-tv-patch.mjs).
import { deflateSync } from 'node:zlib';

const mix = (a, b, t) => a + (b - a) * t;
// soft edge coverage for a signed distance (negative = inside)
const cover = (d) => Math.max(0, Math.min(1, 0.5 - d));

/**
 * shape: 'square' (rounded square tile), 'round' (circle tile), or 'foreground'
 * (transparent, reel only, sized for Android's adaptive-icon safe zone).
 * Returns RGBA pixels for an N x N image.
 */
export function drawIcon(N, shape = 'square') {
  const px = Buffer.alloc(N * N * 4);
  const put = (x, y, r, g, b, a) => {
    const i = (y * N + x) * 4;
    const A = a / 255;
    const inv = 1 - A;
    px[i] = Math.round(r * A + px[i] * inv);
    px[i + 1] = Math.round(g * A + px[i + 1] * inv);
    px[i + 2] = Math.round(b * A + px[i + 2] * inv);
    px[i + 3] = Math.min(255, Math.round(a + px[i + 3] * inv));
  };
  const s = N / 1024; // everything below is designed at 1024 px
  const cx = N / 2;
  const cy = N / 2;
  const fg = shape === 'foreground';
  // the adaptive icon is cropped to the middle ~61%, so the reel is smaller there
  const k = fg ? 0.62 : 1;
  const reelR = 360 * s * k;
  const holeR = 80 * s * k;
  const hubR = 70 * s * k;
  const ring = 200 * s * k;
  const R = 180 * s;
  const holes = [0, 72, 144, 216, 288].map((a) => [cx + ring * Math.sin((a * Math.PI) / 180), cy - ring * Math.cos((a * Math.PI) / 180)]);

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let tile = 1;
      if (!fg) {
        let dTile;
        if (shape === 'round') dTile = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - N / 2;
        else {
          const qx = Math.max(Math.abs(x + 0.5 - cx) - (N / 2 - R), 0);
          const qy = Math.max(Math.abs(y + 0.5 - cy) - (N / 2 - R), 0);
          dTile = Math.hypot(qx, qy) - R;
        }
        tile = cover(dTile);
        if (tile <= 0) continue;
        const t = y / N;
        put(x, y, mix(28, 11, t), mix(22, 12, t), mix(16, 14, t), 255 * tile);
      }
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      let reel = cover(d - reelR);
      if (reel > 0) {
        const g = (x + y) / (2 * N);
        let hole = cover(d - hubR);
        for (const [hx, hy] of holes) hole = Math.max(hole, cover(Math.hypot(x + 0.5 - hx, y + 0.5 - hy) - holeR));
        reel *= 1 - hole;
        put(x, y, mix(255, 224, g), mix(217, 144, g), mix(138, 47, g), 255 * reel * tile);
      }
    }
  }
  return px;
}

export function png(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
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

export const iconPng = (N, shape) => png(N, N, drawIcon(N, shape));
