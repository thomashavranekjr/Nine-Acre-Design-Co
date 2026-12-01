// Copies the approved v7 site prototype from /design into public/prototype so it is
// served at /prototype (locally and on Vercel) as the visual reference during the rebuild.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const design = join(here, '../../../design');
const out = join(here, '../public/prototype');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(design, 'Nine Acre Design Site v7.dc.html'), join(out, 'index.html'));
for (const f of ['support.js', 'image-slot.js', 'What We Do.dc.html']) cpSync(join(design, f), join(out, f));
cpSync(join(design, 'assets'), join(out, 'assets'), { recursive: true });
console.log('prototype → public/prototype');
