// The marketing site's section types (design/Nine Acre Design Site v7 + What We Do).
// Text fields marked "rich" accept two marks: *words* in the accent color and a line break
// (\n) where the design breaks a line. Images are paths under /assets or full URLs; an empty
// src renders the design's gray placeholder tile with its caption.
import { z } from 'zod';
import { defineSection } from './define';

const str = (d = '') => z.string().default(d);
export const link = z.object({ label: str(), href: str() });
export const image = z.object({ src: str(), alt: str(), placeholder: str() });
const linkD = (label = '', href = '') => link.default({ label, href });
const imageD = () => image.default({ src: '', alt: '', placeholder: '' });
export type Link = z.output<typeof link>;
export type Image = z.output<typeof image>;

/** Home: the centered headline that fades in on load. */
export const hero = defineSection({
  type: 'hero', label: 'Hero', blurb: 'Headline, lede and two buttons', version: 1,
  schema: z.object({
    lines: z.array(z.string()).default([]),
    body: str(),
    primary: linkD(),
    secondary: linkD(),
    tagline: str(),
  }),
});

const service = z.object({
  id: z.string(), label: z.string(), summary: str(),
  gets: z.array(z.string()).default([]), why: str(),
});
const engagement = z.object({
  id: z.string(), label: z.string(), title: str(), forWhom: str(), line: str(),
  cta: z.boolean().default(false), services: z.array(z.string()).default([]),
});

/** Home: the scroll-snapped Rubik's-cube engagements section and its "system" view. The cube
 *  has 13 service positions and a 9-cube back face for the stack. */
export const whatWeDo = defineSection({
  type: 'what-we-do', label: 'What we do', blurb: 'Engagements cube with services and stack', version: 1,
  schema: z.object({
    anchor: str('services'),
    services: z.array(service).max(13).default([]),
    stack: z.array(z.string()).max(9).default([]),
    engagements: z.array(engagement).max(3).default([]),
    /** Pairs of service ids drawn as lines in the system view. */
    connections: z.array(z.tuple([z.string(), z.string()])).default([]),
    stackTitle: str(), stackBody: str(),
    exploreTitle: str(), exploreBody: str(),
    cta: linkD(),
  }),
});

/** A kicker, a large heading and an optional link on the right. */
export const sectionHeader = defineSection({
  type: 'section-header', label: 'Section header', blurb: 'Kicker, heading and a link', version: 1,
  schema: z.object({ kicker: str(), title: str(), link: linkD() }),
});

/** Home: a full-screen product with rotating desktop and phone screens. */
export const productShowcase = defineSection({
  type: 'product-showcase', label: 'Product showcase', blurb: 'Full-screen product with rotating screens', version: 1,
  schema: z.object({
    kicker: str(), name: str(), tagline: str() /* rich */, icon: imageD(),
    desktop: z.array(image).default([]), phone: z.array(image).default([]),
    /** One per step of the 5-second rotation: which desktop and phone screen it shows. */
    chapters: z.array(z.object({ label: z.string(), desktop: z.number().int().min(0).default(0), phone: z.number().int().min(0).default(0) })).default([]),
    cta: linkD(),
  }),
});

/** Home: a full-bleed project image with a parallax and its name revealed on scroll. */
export const feature = defineSection({
  type: 'feature', label: 'Feature row', blurb: 'Full-bleed project image', version: 1,
  schema: z.object({
    title: str(), tags: str(), href: str(),
    image: imageD(),
    /** 'devices' sets a laptop and a phone over the image (the Holy Trinity row). */
    variant: z.enum(['photo', 'devices']).default('photo'),
    laptop: imageD(), phone: imageD(),
  }),
});

/** A full-width link row with a kicker and a large label. */
export const indexLink = defineSection({
  type: 'index-link', label: 'Index link', blurb: 'Large full-width link', version: 1,
  schema: z.object({ kicker: str(), label: str(), href: str() }),
});

export const marquee = defineSection({
  type: 'marquee', label: 'Marquee', blurb: 'Scrolling words', version: 1,
  schema: z.object({ words: z.array(z.string()).default([]) }),
});

/** Home: numbered principles beside a side label. */
export const principles = defineSection({
  type: 'principles', label: 'Principles', blurb: 'Numbered columns with a heading', version: 1,
  schema: z.object({
    anchor: str(), kicker: str(), side: str(), title: str(),
    items: z.array(z.object({ title: str(), body: str() })).default([]),
  }),
});

/** A page's oversized title (Work). */
export const pageTitle = defineSection({
  type: 'page-title', label: 'Page title', blurb: 'Oversized page title', version: 1,
  schema: z.object({ title: str() }),
});

/** Work: the filterable project grid. Spans are columns of 12 at full width. */
export const workGrid = defineSection({
  type: 'work-grid', label: 'Work grid', blurb: 'Filterable project tiles', version: 1,
  schema: z.object({
    filters: z.array(z.object({ key: z.string(), label: z.string() })).default([]),
    items: z.array(z.object({
      title: str(), blurb: str(), tags: str(), href: str(), image: imageD(),
      cats: z.array(z.string()).default([]),
      span: z.number().int().min(1).max(12).default(6),
      ratio: str('4/3'),
    })).default([]),
  }),
});

const next = z.object({ label: str(), title: str(), href: str() });

/** A product case study: title, lede, hero, facts and two detail images. */
export const caseStudy = defineSection({
  type: 'case-study', label: 'Case study', blurb: 'Product case: facts and images', version: 1,
  schema: z.object({
    back: linkD(), title: str(), meta: str(), lede: str(), hero: imageD(),
    facts: z.array(z.object({ label: str(), value: str() })).default([]),
    images: z.array(image).default([]),
    next: next.default({ label: '', title: '', href: '' }),
  }),
});

/** A brand case study: kicker, title, lede, hero and an image grid. */
export const caseGallery = defineSection({
  type: 'case-gallery', label: 'Case gallery', blurb: 'Brand case: image grid', version: 1,
  schema: z.object({
    back: linkD(), kicker: str(), title: str(), lede: str(), hero: imageD(),
    images: z.array(image).default([]),
    next: next.default({ label: '', title: '', href: '' }),
  }),
});

/** Brand: the opening statement. */
export const brandHero = defineSection({
  type: 'brand-hero', label: 'Statement', blurb: 'Kicker, large heading and lede', version: 1,
  schema: z.object({ kicker: str(), title: str() /* rich */, body: str() }),
});

export const QUALITY_ART = ['simple', 'memorable', 'original', 'versatile', 'scalable'] as const;

/** Brand: five qualities, each with a drawn mark. */
export const qualities = defineSection({
  type: 'qualities', label: 'Qualities', blurb: 'Heading over drawn tiles', version: 1,
  schema: z.object({
    title: str(),
    items: z.array(z.object({ title: str(), body: str(), art: z.enum(QUALITY_ART).default('simple') })).default([]),
  }),
});

/** Brand: a pinned three-step story beside a client-portal mock. */
export const portalStory = defineSection({
  type: 'portal-story', label: 'Portal story', blurb: 'Pinned three-step story', version: 1,
  schema: z.object({
    kicker: str(), title: str() /* rich */,
    steps: z.array(z.object({ title: str(), body: str() })).max(3).default([]),
  }),
});

/** A large heading beside a paragraph and a button. */
export const ctaSplit = defineSection({
  type: 'cta-split', label: 'Call to action', blurb: 'Heading, paragraph and button', version: 1,
  schema: z.object({ title: str() /* rich */, body: str(), link: linkD() }),
});
