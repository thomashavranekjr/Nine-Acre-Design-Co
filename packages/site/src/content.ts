// The site's content as of the approved v7 prototype (design/Nine Acre Design Site v7.dc.html,
// design/What We Do.dc.html), copied verbatim. This is the starting content: once the site
// editor is live, pages are edited there and stored in the database, and this file is only
// the seed. Don't edit copy here to change the live site after that.
import type { SiteContent, SitePage, StoredSection } from './registry';

let n = 0;
const sec = (type: string, props: Record<string, unknown>): StoredSection => ({ id: `${type}-${++n}`, type, v: 1, props });
const img = (src: string, alt = '', placeholder = '') => ({ src, alt, placeholder });
const slot = (placeholder: string) => img('', '', placeholder);

const services = [
  { id: 'brand-identity', label: 'Brand identity', summary: 'A name, look, and voice people recognize and trust.', gets: ['Name and positioning direction', 'Logo suite with lockups for every use', 'Color, typography, and voice guidelines'], why: 'People decide whether to trust you in seconds. A clear identity makes that decision easy.' },
  { id: 'web-social', label: 'Web & social presence', summary: 'The site and channels where people first meet you.', gets: ['A fast, responsive website', 'Social profiles set up and on-brand', 'Launch-ready templates for posts and updates'], why: 'This is where most people meet you first, and it should feel like you.' },
  { id: 'design-system', label: 'Design system', summary: 'Reusable components that keep the brand consistent everywhere.', gets: ['A shared component library', 'Design tokens for color, type, and spacing', 'Usage guidance your whole team can follow'], why: 'Consistency at scale, without starting from scratch every time.' },
  { id: 'business-strategy', label: 'Business strategy', summary: 'Business model, positioning, and a path to success.', gets: ['Business model and revenue path', 'Positioning against real alternatives', 'A focused plan for the first year'], why: 'A great product with no clear path to success is still a risk.' },
  { id: 'product-strategy', label: 'Product strategy', summary: 'What to build, for whom, and in what order.', gets: ['A prioritized roadmap', 'Defined users and core jobs to be done', 'Success measures for each release'], why: 'Building the right thing first saves months of building the wrong one.' },
  { id: 'problem-solution-fit', label: 'Problem/solution fit', summary: 'Confirm the problem is real and the idea actually solves it.', gets: ['Interviews with the people who have the problem', 'A clear problem statement', 'Early concepts tested against real needs'], why: 'Confirming the problem early is the cheapest insurance a product can buy.' },
  { id: 'product-design', label: 'Product design', summary: 'Clear, usable UX and UI, grounded in the brand.', gets: ['User flows and wireframes', 'High-fidelity UX and UI', 'An interactive prototype'], why: 'Good design makes complex tools feel simple, and simple tools feel considered.' },
  { id: 'usability-testing', label: 'Usability testing', summary: 'Real users and real tasks, then fixes for what trips them up.', gets: ['Moderated sessions with real users', 'A prioritized list of findings', 'Design fixes, retested'], why: 'You can’t see your own blind spots. Real users find them in minutes.' },
  { id: 'engineering', label: 'Engineering', summary: 'AI-accelerated development, reviewed and owned by people.', gets: ['Production-ready, reviewed code', 'Clean architecture and documentation', 'A codebase your team can own'], why: 'Speed from AI, with experienced people accountable for every line.' },
  { id: 'launch', label: 'Launch', summary: 'Automated deployment, hosting, and domains, live in minutes.', gets: ['Automated deployment and hosting', 'Domains and DNS configured', 'Monitoring from day one'], why: 'Shipping should be routine, not a risky event.' },
  { id: 'company-setup', label: 'Company setup', summary: 'Incorporation and domains, ready to operate.', gets: ['Business formation guidance', 'Domains secured', 'Accounts and tools ready to operate'], why: 'Get the foundations right once, so nothing slows you down later.' },
  { id: 'product-market-fit', label: 'Product/market fit', summary: 'Prove enough people want it.', gets: ['Pricing and willingness-to-pay tests', 'Early adopter signals', 'Go-to-market experiments'], why: 'Proof that enough people want it before you scale.' },
  { id: 'growth', label: 'Growth', summary: 'Analytics and payments, ready from day one.', gets: ['Product analytics setup', 'Payments and subscriptions', 'Dashboards for the numbers that matter'], why: 'Decisions grounded in real usage, and revenue from day one.' },
];

const feature = (title: string, tags: string, src: string, alt = title) =>
  sec('feature', { title, tags, href: '', image: img(src, alt), variant: 'photo' });

const home: SitePage = {
  slug: '', title: 'Nine Acre Design Co.', description: 'Elegant solutions for meaningful problems.',
  sections: [
    sec('hero', {
      lines: ['Elegant solutions for', 'meaningful problems.'],
      body: 'We partner with founders and businesses to turn promising ideas into products people love to use. Strategy, brand, design, and engineering under one roof.',
      primary: { label: 'Start a project', href: '#contact' },
      secondary: { label: 'See the work', href: '/work' },
      tagline: 'Strategy · Brand · Design · Engineering',
    }),
    sec('what-we-do', {
      anchor: 'services',
      services,
      stack: ['Version control', 'AI-accelerated development', 'Data & backend', 'Secure sign-in', 'Deployment & hosting', 'Domains & DNS', 'Product analytics', 'Payments', 'Security'],
      engagements: [
        { id: 'brand', label: 'Brand', title: 'Brand Identity & Strategy', forWhom: 'For businesses that need a name, look, and voice people recognize and trust.', line: 'Pairs naturally with a New Product engagement when you’re ready to build.', services: ['brand-identity', 'web-social', 'design-system'] },
        { id: 'internal-tools', label: 'Internal Tools', title: 'Internal Product Development', forWhom: 'For teams building tools for their own people, and wanting them done right.', services: ['business-strategy', 'product-strategy', 'problem-solution-fit', 'design-system', 'product-design', 'usability-testing', 'engineering', 'launch'] },
        { id: 'new-product', label: 'New Product', title: 'New Product Introduction', forWhom: 'For founders and businesses bringing a new product to market.', line: 'The same process we use to build our own products.', cta: true, services: ['business-strategy', 'product-strategy', 'brand-identity', 'company-setup', 'web-social', 'problem-solution-fit', 'product-market-fit', 'design-system', 'product-design', 'usability-testing', 'engineering', 'launch', 'growth'] },
      ],
      connections: [['brand-identity', 'web-social'], ['brand-identity', 'design-system'], ['brand-identity', 'business-strategy'], ['design-system', 'product-design'], ['product-design', 'usability-testing'], ['business-strategy', 'product-strategy'], ['business-strategy', 'company-setup'], ['company-setup', 'web-social'], ['product-strategy', 'problem-solution-fit'], ['product-strategy', 'product-design'], ['problem-solution-fit', 'product-market-fit'], ['usability-testing', 'engineering'], ['engineering', 'launch'], ['launch', 'growth'], ['product-market-fit', 'growth']],
      stackTitle: 'Runs on a production-grade stack.',
      stackBody: 'Every tool and product we build sits on the same modern foundation, with experienced people owning every layer.',
      exploreTitle: 'Thirteen services, one connected practice.',
      exploreBody: 'Every engagement draws on the same system. Drag to orbit, then select any cube to see what it is and how it connects.',
      cta: { label: 'Start a project', href: 'mailto:hello@nineacredesign.com' },
    }),
    sec('section-header', { kicker: 'Selected work', title: 'Identities and products built around a story worth telling.', link: { label: 'All work →', href: '/work' } }),
    sec('product-showcase', {
      kicker: 'Nine Acre product', name: 'Zaptitude', tagline: 'Build a career path *that zaps.*',
      icon: img('/assets/work/zap-icon.png', 'Zaptitude app icon'),
      desktop: [img('/assets/work/zap-desk-students.png', 'Zaptitude for students'), img('/assets/work/zap-desk-schools.png', 'Zaptitude for schools')],
      phone: [img('/assets/work/zap-02.png'), img('/assets/work/zap-05.png'), img('/assets/work/zap-07.png')],
      chapters: [
        { label: 'Know the work', desktop: 0, phone: 0 },
        { label: 'Know yourself', desktop: 0, phone: 1 },
        { label: 'Know the stakes', desktop: 0, phone: 2 },
        { label: 'For schools', desktop: 1, phone: 2 },
      ],
      cta: { label: 'Visit zaptitude.io ↗', href: 'https://www.zaptitude.io/' },
    }),
    feature('Telli', 'Brand identity', '/assets/work/telli.png'),
    feature('Krista’s Kitchen', 'Brand identity · Packaging', '/assets/work/kristas-kitchen-boxes.png'),
    feature('Willowbrook Florals', 'Brand identity · Environmental', '/assets/work/willowbrook.png'),
    sec('feature', {
      title: 'Holy Trinity Anglican Zelienople', tags: 'Brand identity · Digital', href: '/work/htaz', variant: 'devices',
      image: img('/assets/work/htaz-interior.jpg'),
      laptop: img('/assets/work/htaz-site-2.png', 'Holy Trinity Anglican Zelienople website'),
      phone: img('/assets/work/htaz-site-mobile-2.png', 'Holy Trinity Anglican Zelienople mobile site'),
    }),
    feature('Masters of Maternity', 'Brand identity · Product Strategy', '/assets/work/mom.png'),
    feature('Carbon Cargo', 'Brand identity', '/assets/work/carbon-cargo.png'),
    sec('index-link', { kicker: 'Index', label: 'All work →', href: '/work' }),
    sec('marquee', { words: ['Strategy', 'Brand', 'Product design', 'Usability', 'Engineering', 'Launch'] }),
    sec('principles', {
      anchor: 'approach', kicker: 'Approach', side: 'Three principles behind everything we make.', title: 'Craft at every level.',
      items: [
        { title: 'Meaningful problems first', body: 'We start with the problem and the people who have it. Problem/solution fit and product/market fit come before features.' },
        { title: 'Elegant by design', body: 'Clear, considered products that feel right from the first use. Brand, interface, and usability testing work together.' },
        { title: 'Built to last', body: 'AI-accelerated tools let us build quickly. Experienced people own the architecture, security, and code quality.' },
      ],
    }),
  ],
};

const tile = (title: string, blurb: string, tags: string, cats: string[], span: number, ratio: string, image: ReturnType<typeof img>, href = '') =>
  ({ title, blurb, tags, cats, span, ratio, image, href });

const work: SitePage = {
  slug: 'work', title: 'Work · Nine Acre Design Co.',
  sections: [
    sec('page-title', { title: 'Work' }),
    sec('work-grid', {
      filters: [{ key: 'all', label: 'All' }, { key: 'product', label: 'Products' }, { key: 'brand', label: 'Brand identity' }, { key: 'strategy', label: 'Strategy' }],
      items: [
        tile('Groundwork', 'A Nine Acre product: client portals where brand and product work is built, reviewed, and handed off.', 'Nine Acre product · Build', ['product'], 12, '21/9', slot('Groundwork product hero'), '/work/groundwork'),
        tile('Telli', 'A bold, approachable identity for a health technology company.', 'Brand identity · Signage', ['brand'], 7, '4/3', img('/assets/work/telli.png', 'Telli')),
        tile('Fieldnote', 'Scheduling and dispatch for small trades teams.', 'Product strategy · UX/UI · Build', ['product', 'strategy'], 5, '20/21', slot('Fieldnote app screens'), '/work/fieldnote'),
        tile('Tallyhouse', 'Membership and giving for small congregations.', 'Product/market fit · UX/UI', ['product'], 5, '20/21', slot('Tallyhouse app screens'), '/work/tallyhouse'),
        tile('Harper Designs & Development', 'Identity and stationery for a residential builder.', 'Brand identity', ['brand'], 7, '4/3', img('/assets/work/harper.png', 'Harper Designs & Development')),
        tile('Krista’s Kitchen', 'A warm, playful identity for a personal chef.', 'Brand identity', ['brand'], 6, '1/1', img('/assets/work/kristas-kitchen-boxes.png', 'Krista’s Kitchen')),
        tile('Holy Trinity Anglican Zelienople', 'A stained-glass-inspired identity for a parish.', 'Brand identity · Strategy', ['brand', 'strategy'], 6, '1/1', img('/assets/work/htaz-05.jpg', 'Holy Trinity Anglican Zelienople'), '/work/htaz'),
        tile('Ledgerline', 'Invoicing and payments for independent clinics.', 'Business strategy · Build & deployment', ['product', 'strategy'], 7, '4/3', slot('Ledgerline product hero'), '/work/ledgerline'),
        tile('Optima Analytics', 'A fluid, data-inspired identity for an analytics firm.', 'Brand identity', ['brand'], 5, '20/21', img('/assets/work/optima.png', 'Optima Analytics')),
      ],
    }),
  ],
};

const back = { label: '← Work', href: '/work' };
const productCase = (slug: string, title: string, meta: string, lede: string, facts: [string, string, string, string], nextTitle: string, nextSlug: string): SitePage => ({
  slug: `work/${slug}`, title: `${title} · Nine Acre Design Co.`,
  sections: [sec('case-study', {
    back, title, meta, lede, hero: slot(`${title} hero image`),
    facts: [{ label: 'Client', value: facts[0] }, { label: 'Services', value: facts[1] }, { label: 'The problem', value: facts[2] }, { label: 'The solution', value: facts[3] }],
    images: [slot(`${title} detail`), slot(`${title} detail`)],
    next: { label: 'Next project', title: `${nextTitle} →`, href: `/work/${nextSlug}` },
  })],
});

const brandCase = (slug: string, title: string, lede: string, hero: string, images: string[], nextTitle: string, nextSlug: string): SitePage => ({
  slug: `work/${slug}`, title: `${title} · Nine Acre Design Co.`,
  sections: [sec('case-gallery', {
    back: { label: '← All work', href: '/work' }, kicker: 'Brand identity · Guidelines', title, lede,
    hero: img(hero, title), images: images.map((src) => img(src)),
    next: { label: 'Next project', title: `${nextTitle} →`, href: `/work/${nextSlug}` },
  })],
});

const brand: SitePage = {
  slug: 'brand', title: 'Brand · Nine Acre Design Co.',
  sections: [
    sec('brand-hero', { kicker: 'Brand identity & strategy', title: 'Every design\nhas a *story*\nto tell.', body: 'At Nine Acre Design our passion is creating memorable brand identities that tell the unique stories of our clients, and the products we build with them.' }),
    sec('qualities', {
      title: 'A successful identity tells your story while being…',
      items: [
        { title: 'Simple', body: 'Read at a glance.', art: 'simple' },
        { title: 'Memorable', body: 'Recalled after one look.', art: 'memorable' },
        { title: 'Original', body: 'Unmistakably yours.', art: 'original' },
        { title: 'Versatile', body: 'At home on every surface.', art: 'versatile' },
        { title: 'Scalable', body: 'Clear from favicon to billboard.', art: 'scalable' },
      ],
    }),
    sec('portal-story', {
      kicker: 'Living brand portals', title: 'A brand that lives, *not a PDF that sits.*',
      steps: [
        { title: '01 · Built in the open', body: 'Your portal is where the work lives while it’s happening. Every concept, revision, and decision sits in one place.' },
        { title: '02 · Shared with your team', body: 'Your team signs in to review, comment, and approve. No attachments, no version confusion.' },
        { title: '03 · Deployed to yours', body: 'At launch, the finished portal moves into your own environment, ready for staff, vendors, and volunteers.' },
      ],
    }),
    sec('cta-split', { title: 'Make your business *beautiful.*', body: 'We believe great design should be accessible to everyone. From startups and side hustles to national retailers and global enterprises, every business deserves great design.', link: { label: 'See brand work', href: '/work' } }),
  ],
};

export const SEED: SiteContent = {
  settings: {
    name: 'Nine Acre Design Co.',
    description: 'Elegant solutions for meaningful problems.',
    login: { label: 'Client login', href: '/login' },
    contact: {
      title: 'Have a meaningful problem?',
      body: 'Tell us about the market, the problem, and where you are today. We’ll tell you honestly how we can help.',
      email: 'hello@nineacredesign.com',
    },
    footer: {
      columns: [
        { title: 'Studio', items: [{ label: 'Approach', href: '/#approach' }, { label: 'Partnership', href: '/' }, { label: 'Services', href: '/#services' }, { label: 'Capabilities', href: '/#services' }] },
        { title: 'Explore', items: [{ label: 'Work', href: '/work' }, { label: 'Brand', href: '/brand' }, { label: 'Client login', href: '/login' }, { label: 'Instagram', href: 'https://www.instagram.com/nineacredesignco' }] },
        { title: 'Contact', items: [{ label: 'hello@nineacredesign.com', href: 'mailto:hello@nineacredesign.com' }, { label: '325 Mount Union Rd.\nPortersville, PA 16051', href: '' }] },
      ],
      wordmark: 'Nine Acre Design Co.',
      copyright: '© 2026 Nine Acre Design Co.',
      legal: [{ label: 'Privacy Policy', href: '/privacy' }, { label: 'Terms of Service', href: '/terms' }],
      tagline: 'Elegant solutions for meaningful problems.',
    },
  },
  pages: [
    home, work,
    productCase('groundwork', 'Groundwork', 'Nine Acre product · Placeholder case study', 'Client portals where brand and product work is built in the open, reviewed by the client team, and deployed to their environment at launch.',
      ['Nine Acre (own product)', 'Product strategy, UX/UI, Build & deployment', 'Brand and product work usually lives in email threads and attachments. Feedback scatters, versions multiply, and the final system ends up as a PDF nobody can find.', 'One portal per engagement. Work in progress, comments, and approvals live in one place; at launch the finished portal becomes the client’s living brand or product hub.'],
      'Fieldnote', 'fieldnote'),
    productCase('fieldnote', 'Fieldnote', 'Partner product · Placeholder case study', 'Scheduling and dispatch for small trades teams, built with a founder who spent fifteen years running crews.',
      ['Fieldnote (placeholder)', 'Product strategy, Problem/solution fit, UX/UI, Build', 'Small trades teams juggle jobs across whiteboards, texts, and spreadsheets. Existing tools are built for enterprises and priced to match.', 'A focused mobile-first app for the owner and the crew: today’s jobs, who’s where, and what’s needed, with invoicing one tap away.'],
      'Tallyhouse', 'tallyhouse'),
    productCase('tallyhouse', 'Tallyhouse', 'Partner product · Placeholder case study', 'Membership and giving for small congregations that have outgrown spreadsheets but not their budgets.',
      ['Tallyhouse (placeholder)', 'Product/market fit, Brand identity, UX/UI, Usability testing', 'Volunteer administrators manage members, giving, and communication across disconnected tools, with little time and less training.', 'A calm, simple system validated with twelve congregations before a line of production code, then refined through rounds of usability testing.'],
      'Ledgerline', 'ledgerline'),
    productCase('ledgerline', 'Ledgerline', 'Partner product · Placeholder case study', 'Invoicing and payments for independent clinics, designed to get practitioners paid without a billing department.',
      ['Ledgerline (placeholder)', 'Business strategy, Brand identity, Build & deployment, Payments', 'Independent clinics lose hours each week chasing payments and reconciling invoices by hand.', 'Automated invoicing, payment links, and a clear dashboard of what’s owed, running on a secure, production-grade stack from day one.'],
      'Groundwork', 'groundwork'),
    brandCase('fbcs', 'First Baptist Christian School', 'A rooted, growing mark and a bright, confident system for a school that is “rooted in faith, growing in grace.”',
      '/assets/work/fbcs-01.jpg', ['05', '09', '21', '22', '24', '27', '33'].map((k) => `/assets/work/fbcs-${k}.jpg`), 'Holy Trinity Anglican Zelienople', 'htaz'),
    brandCase('htaz', 'Holy Trinity Anglican Zelienople', 'A stained-glass-inspired mark and a warm, traditional system for an Anglican parish in Zelienople, Pennsylvania.',
      '/assets/work/htaz-05.jpg', ['01', '10', '14', '17', '21', '22'].map((k) => `/assets/work/htaz-${k}.jpg`), 'First Baptist Christian School', 'fbcs'),
    brand,
  ],
};
