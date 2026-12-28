/**
 * Generates an original deterministic 128x128 convex squircle normal map PNG
 * used by the Chromium-gated SVG optical refraction filter (#veyra-glass-refract).
 * R channel = X normal, G channel = Y normal, B channel = Z normal.
 * Run with: node scripts/generate-normal-map.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZE = 128;
const raw = Buffer.alloc(SIZE * (1 + SIZE * 4));

for (let y = 0; y < SIZE; y++) {
  const rowOffset = y * (1 + SIZE * 4);
  raw[rowOffset] = 0; // PNG filter type: None
  for (let x = 0; x < SIZE; x++) {
    const u = (x / (SIZE - 1)) * 2 - 1;
    const v = (y / (SIZE - 1)) * 2 - 1;
    // Smooth superellipse edge bevel (squircle n=4)
    const r4 = Math.pow(Math.abs(u), 4) + Math.pow(Math.abs(v), 4);
    const r = Math.pow(r4, 0.25);
    const edge = Math.max(0, Math.min(1, (r - 0.62) / 0.38));
    const curve = edge * edge * (3 - 2 * edge);
    const len = Math.hypot(u, v) || 1;
    const nx = -(u / len) * curve * 0.72;
    const ny = -(v / len) * curve * 0.72;
    const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));

    const px = rowOffset + 1 + x * 4;
    raw[px] = Math.round((nx * 0.5 + 0.5) * 255);
    raw[px + 1] = Math.round((ny * 0.5 + 0.5) * 255);
    raw[px + 2] = Math.round((nz * 0.5 + 0.5) * 255);
    raw[px + 3] = 255;
  }
}

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) {
    c ^= byte;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const idat = zlib.deflateSync(raw, { level: 9 });
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', idat),
  chunk('IEND', Buffer.alloc(0)),
]);

const outPath = path.resolve(process.cwd(), 'public/glass/veyra_squircle_normal_128.png');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, png);
console.log(`Generated ${outPath} (${png.length} bytes)`);
