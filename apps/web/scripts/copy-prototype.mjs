// Copies the approved v7 site prototype from /design into public/ so it is served at /
// (locally and on Vercel) until the Next.js rebuild of the marketing site replaces it.
// Generated files are gitignored; edit the sources in /design.
import { cpSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const design = join(here, '../../../design');
const pub = join(here, '../public');

rmSync(join(pub, 'assets'), { recursive: true, force: true });
cpSync(join(design, 'Nine Acre Design Site v7.dc.html'), join(pub, 'index.html'));
for (const f of ['support.js', 'image-slot.js', 'What We Do.dc.html']) cpSync(join(design, f), join(pub, f));
cpSync(join(design, 'assets'), join(pub, 'assets'), { recursive: true });
console.log('v7 prototype → public/ (served at /)');
