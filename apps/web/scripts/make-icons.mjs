// Builds the site's icons from the brand wordmark (design/assets/logo-nineacre-blue.svg):
// the wordmark in white on a brand-blue circle. Next.js serves the outputs in app/ as
// /icon.svg, /apple-icon.png and /favicon.ico and links them from every app page;
// copy-prototype.mjs links the same files from the static site at /.
// Run after changing the logo: node apps/web/scripts/make-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '../app');
const logo = readFileSync(join(here, '../../../design/assets/logo-nineacre-blue.svg'), 'utf8');

const BLUE = '#4d7999'; // the wordmark's own fill
const [vx, vy, vw, vh] = logo.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
const paths = (logo.match(/<path\b[^>]*>(?:<\/path>)?/g) ?? []).map((p) => p.replace(new RegExp(`fill="${BLUE}"`, 'gi'), 'fill="#fff"'));
if (paths.length < 10 || paths.some((p) => !p.includes('fill="#fff"'))) throw new Error('make-icons: unexpected logo SVG');

// 1080 canvas; the wordmark spans 80% of it, centred.
const S = 1080, scale = (S * 0.8) / vw, x = (S - vw * scale) / 2, y = (S - vh * scale) / 2;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}"><circle cx="${S / 2}" cy="${S / 2}" r="${S / 2}" fill="${BLUE}"/>` +
  `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale.toFixed(4)}) translate(${-vx} ${-vy})">${paths.join('')}</g></svg>\n`;
writeFileSync(join(app, 'icon.svg'), svg);

const png = (size, opts = {}) => sharp(Buffer.from(svg), { density: 72 * (size / S) * 4 }).resize(size, size).flatten(opts.bg ? { background: opts.bg } : false).png().toBuffer();

// iOS masks its own corners and shows transparency as black: fill the square with the blue.
writeFileSync(join(app, 'apple-icon.png'), await sharp(Buffer.from(svg.replace('<circle', `<rect width="${S}" height="${S}" fill="${BLUE}"/><circle`)), { density: 72 * (180 / S) * 4 }).resize(180, 180).png().toBuffer());

// favicon.ico: 16, 32 and 48px PNGs in one file.
const sizes = [16, 32, 48], imgs = await Promise.all(sizes.map((n) => png(n)));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let off = head.length;
sizes.forEach((n, i) => {
  const e = 6 + 16 * i;
  head.writeUInt8(n, e); head.writeUInt8(n, e + 1); head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3);
  head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(imgs[i].length, e + 8); head.writeUInt32LE(off, e + 12);
  off += imgs[i].length;
});
writeFileSync(join(app, 'favicon.ico'), Buffer.concat([head, ...imgs]));
console.log('icons: app/icon.svg, app/apple-icon.png, app/favicon.ico');
