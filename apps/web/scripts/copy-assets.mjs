// Copies the site's images from /design/assets into public/assets (gitignored) on every dev
// and build. The originals are full-resolution exports (some 10–18 MB), so every PNG and JPEG
// is also written as WebP at most 2400px wide (name.webp) and 1200px wide (name-1200.webp);
// components/site/Img.tsx serves those with a srcset. Unchanged images are skipped.
import { copyFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '../../../design/assets');
const out = join(here, '../public/assets');

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const mtime = (f) => { try { return statSync(f).mtimeMs; } catch { return 0; } };

let made = 0, kept = 0;
await Promise.all(
  walk(src).map(async (file) => {
    const to = join(out, relative(src, file));
    mkdirSync(dirname(to), { recursive: true });
    const t = mtime(file);
    if (mtime(to) < t) copyFileSync(file, to);
    if (!/\.(png|jpe?g)$/i.test(file)) return;
    const base = to.replace(/\.(png|jpe?g)$/i, '');
    if (mtime(base + '.webp') >= t && mtime(base + '-1200.webp') >= t) { kept++; return; }
    await Promise.all([2400, 1200].map((w) =>
      sharp(file).resize({ width: w, withoutEnlargement: true }).webp({ quality: 80 }).toFile(base + (w === 2400 ? '.webp' : '-1200.webp'))));
    made++;
  }),
);
console.log(`design/assets → public/assets: ${made} images converted, ${kept} up to date`);
