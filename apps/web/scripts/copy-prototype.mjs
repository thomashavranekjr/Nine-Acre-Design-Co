// Copies the approved v7 site prototype from /design into public/ so it is served at /
// (locally and on Vercel) until the Next.js rebuild of the marketing site replaces it.
// Generated files are gitignored; edit the sources in /design.
//
// Speed: the source images are full-resolution exports (some 10–18 MB). Every image the
// pages reference that is over 200 KB is resized to at most 2400px wide and re-encoded
// as WebP, and the copied HTML points at the WebP. Every <img> except the logo also gets
// loading="lazy", so off-screen images don't hold up the first screen.
// The site's "Client login" links are pointed at the real /login page.
//
// Mobile: on phones the browser toolbar collapses/expands while scrolling, which changes
// window.innerHeight on every scroll. The prototype sizes the hero and times its pinned
// sections from innerHeight, so they jumped mid-scroll. We inject a steady viewport height
// (window.__naVH = 100svh, re-measured only when the width changes, i.e. on rotation),
// point the pages' innerHeight reads at it, and pin full-height sections with svh.
import { cpSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const design = join(here, '../../../design');
const pub = join(here, '../public');

const PAGES = [
  ['Nine Acre Design Site v7.dc.html', 'index.html'],
  ['What We Do.dc.html', 'What We Do.dc.html'],
];
const MAX_WIDTH = 2400;
const MIN_BYTES = 200 * 1024;

rmSync(join(pub, 'assets'), { recursive: true, force: true });
cpSync(join(design, 'assets'), join(pub, 'assets'), { recursive: true });
// Client Portal.dc.html + colorAudit.js are loaded by the prototype's own (now unused) portal screen.
for (const f of ['support.js', 'image-slot.js', 'colorAudit.js', 'Client Portal.dc.html']) cpSync(join(design, f), join(pub, f));

const html = PAGES.map(([src]) => readFileSync(join(design, src), 'utf8'));
const refs = new Set(html.flatMap((s) => s.match(/assets\/[\w./-]+\.(?:png|jpe?g)/g) ?? []));

const swaps = new Map();
let before = 0, after = 0;
await Promise.all(
  [...refs].map(async (ref) => {
    const file = join(design, ref);
    let size;
    try { size = statSync(file).size; } catch { return; }
    if (size < MIN_BYTES) return;
    const outRef = ref.replace(/\.(png|jpe?g)$/, '.webp');
    const info = await sharp(file)
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(join(pub, outRef));
    before += size;
    after += info.size;
    swaps.set(ref, outRef);
  }),
);

// Steady viewport height, available before the prototype's scripts run.
const STABLE_VH = `<script>(function(){var w=-1;function m(){if(innerWidth===w&&window.__naVH)return;w=innerWidth;var d=document.createElement('div');d.style.cssText='position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none';document.documentElement.appendChild(d);window.__naVH=d.offsetHeight||innerHeight;d.remove();}m();addEventListener('resize',m);})();</script>`;

const ICONS = '<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-icon.png">';

PAGES.forEach(([, out], i) => {
  let s = html[i];
  s = s.split('window.innerHeight').join('(window.__naVH || window.innerHeight)');
  s = s.replace(/((?:min-|max-)?height:\s*)(\d+(?:\.\d+)?)vh\b/g, '$1$2svh');
  if (out === 'index.html') s = s.replace('<head>', '<head>\n' + STABLE_VH);
  // The site icon (app/icon.svg etc., built by make-icons.mjs; Next serves them at these paths).
  s = s.replace('<head>', '<head>\n' + ICONS);
  for (const [from, to] of swaps) s = s.split(from).join(to);
  s = s.replace(/<img (?![^>]*\bloading=)(?![^>]*logo-nineacre)/g, '<img loading="lazy" decoding="async" ');
  // "Client login" goes to the real sign-in (/login) instead of the prototype's mock screen.
  s = s.split('href="#/login" onClick="{{ goLogin }}"').join('href="/login"').split('href="#/login"').join('href="/login"');
  if (out === 'index.html') {
    // Google's OAuth branding review reads the home page's HTML (without running the prototype's
    // scripts): it needs the app's name and a link to the privacy policy there. The footer's
    // bottom line links Privacy Policy and Terms of Service, as the sign-in page does.
    s = s.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<title>Nine Acre Design Co.</title>\n<meta name="description" content="Elegant solutions for meaningful problems.">');
    const legal = '<span>© 2026 Nine Acre Design Co.</span>';
    if (!s.includes(legal)) throw new Error('copy-prototype: footer copyright line not found; update the legal-links step');
    s = s.replace(legal, '<span>© 2026 Nine Acre Design Co. · <a href="/privacy" style="color:inherit;text-decoration:underline;text-underline-offset:3px">Privacy Policy</a> · <a href="/terms" style="color:inherit;text-decoration:underline;text-underline-offset:3px">Terms of Service</a></span>');
  }
  writeFileSync(join(pub, out), s);
});

const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
console.log(`v7 prototype → public/ (served at /); ${swaps.size} images ${mb(before)} → ${mb(after)}`);
