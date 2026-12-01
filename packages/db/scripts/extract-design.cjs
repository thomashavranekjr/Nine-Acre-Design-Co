// Pulls the copy and content baked into design/Client Portal.dc.html (page sections,
// reviews, activity, brand-language readout) into src/design-content.json so the seed
// matches the approved design exactly. Re-run after the design changes:
//   node packages/db/scripts/extract-design.cjs
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '../../../design/Client Portal.dc.html');
const html = fs.readFileSync(file, 'utf8');
const m = /data-dc-script[^>]*>(class Component extends DCLogic \{[\s\S]*)<\/script>/.exec(html);
if (!m) throw new Error('No DC script found in ' + file);
global.window = {}; global.document = {}; global.localStorage = { getItem: () => null };
class DCLogic { constructor() { this.props = {}; this.state = {}; } }
const C = new Function('DCLogic', 'React', m[1] + '\nreturn Component;')(DCLogic, { createElement: () => null });
const c = new C();
const out = path.join(__dirname, '../src/design-content.json');
fs.writeFileSync(out, JSON.stringify({ projects: c.data(), languageReadout: c.roData() }, null, 1) + '\n');
console.log('wrote', path.relative(process.cwd(), out));
