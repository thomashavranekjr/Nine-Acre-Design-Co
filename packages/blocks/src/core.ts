// The core blocks every project can use. Version 1 is the shape the portal shipped with:
// list items are tuples, matching the prototypes' data.
import { z } from 'zod';
import { defineBlock } from './define';

const none = z.object({});

export const hero = defineBlock({ type: 'hero', label: 'Hero', scope: 'core', version: 1, schema: none });
export const activity = defineBlock({ type: 'activity', label: 'Activity', scope: 'core', version: 1, schema: none });
export const team = defineBlock({ type: 'team', label: 'Team', scope: 'core', version: 1, schema: none });
export const review = defineBlock({ type: 'review', label: 'Review request', blurb: 'Ask for approval', scope: 'core', version: 1, schema: none });

export const timeline = defineBlock({
  type: 'timeline', label: 'Timeline', blurb: 'Milestones', scope: 'core', version: 1,
  schema: z.object({
    /** [title, description, when, state: 0 upcoming · 1 current · 2 done] */
    items: z.array(z.tuple([z.string(), z.string(), z.string(), z.union([z.literal(0), z.literal(1), z.literal(2)])])).default([]),
  }),
});

export const readout = defineBlock({
  type: 'readout', label: 'Readout', blurb: 'Long-form audit', scope: 'core', version: 1,
  schema: z.object({ variant: z.string().optional(), revision: z.number().optional() }),
});

export const doc = defineBlock({
  type: 'doc', label: 'Document', scope: 'core', version: 1,
  schema: z.object({
    sections: z.array(z.object({ h: z.string(), p: z.array(z.string()).default([]), quote: z.string().optional() })).default([]),
  }),
});

const theme = z.object({
  id: z.string(), name: z.string(), approach: z.string(), summary: z.string(), tags: z.array(z.string()),
  colors: z.array(z.object({ key: z.string(), name: z.string(), hex: z.string(), role: z.string(), share: z.number().optional() })),
  accents: z.array(z.object({ name: z.string(), hex: z.string(), use: z.string() })),
  preview: z.object({
    header: z.string(), headerText: z.string(), rule: z.string(), bg: z.string(), text: z.string(), muted: z.string(),
    button: z.string(), buttonText: z.string(), tag: z.string(), tagText: z.string(),
  }),
  pairs: z.array(z.tuple([z.string(), z.string(), z.string()])),
  core: z.object({ blue: z.string(), gold: z.string() }),
  rationale: z.object({ theory: z.array(z.string()), equity: z.array(z.string()), usage: z.array(z.string()), tradeoffs: z.array(z.string()) }),
});

const element = z.object({ id: z.string(), key: z.string(), kind: z.string(), name: z.string(), value: z.record(z.string(), z.unknown()) });

export const palette = defineBlock({
  type: 'palette', label: 'Palette', blurb: 'Color swatches', scope: 'core', version: 1,
  schema: z.object({
    /** [name, hex, role] swatches. */
    items: z.array(z.tuple([z.string(), z.string().regex(/^#[0-9A-Fa-f]{6}$/), z.string()])).default([]),
    /** Present on an exploration: several directions compared side by side. */
    themes: z.array(theme).optional(),
    intro: z.string().optional(),
    variant: z.string().optional(),
    /** Brand elements this palette shows (Addendum A5). When present, swatches come from them. */
    elementIds: z.array(z.string()).optional(),
    /** Their values, resolved on every draft save and frozen into the Version on publish. */
    elements: z.array(element).optional(),
  }),
});

export const type = defineBlock({
  type: 'type', label: 'Type specimen', blurb: 'Fonts & scale', scope: 'core', version: 1,
  schema: z.object({
    /** [name, role, sample, font family, weight, size, letter-spacing, specs] */
    items: z.array(z.tuple([z.string(), z.string(), z.string(), z.string(), z.number(), z.string(), z.string(), z.string()])).default([]),
  }),
});

export const files = defineBlock({
  type: 'files', label: 'Files', blurb: 'Downloads', scope: 'core', version: 1,
  schema: z.object({ /** [name, extension, meta] */ items: z.array(z.tuple([z.string(), z.string(), z.string()])).default([]) }),
});

/** A file in the page-files bucket, shown inline: a PDF in the browser's viewer, a self-contained
 *  web page (an interactive deck) in a sandboxed frame, or a PNG image. All offer a download.
 *  v2 (2026-12-15) adds PNG; every v1 file is still valid, so the migration is the identity. */
export const viewer = defineBlock({
  type: 'viewer', label: 'File viewer', blurb: 'PDF, web page or PNG, inline', scope: 'core', version: 2,
  schema: z.object({
    /** path: `<project>/<page>/<file id>/<name>` in page-files. Null until a file is uploaded. */
    file: z.object({ path: z.string(), name: z.string(), type: z.enum(['application/pdf', 'text/html', 'image/png']), size: z.number() }).nullable().default(null),
  }),
  migrate: (props) => props,
});

export const gallery = defineBlock({
  type: 'gallery', label: 'Gallery', blurb: 'Images & mockups', scope: 'core', version: 1,
  schema: z.object({
    /** [caption, meta, background or null when not ready, image mode] */
    items: z.array(z.tuple([z.string(), z.string(), z.string().nullable(), z.number()])).default([]),
    minW: z.string().default('240px'),
  }),
});

export const text = defineBlock({
  type: 'text', label: 'Text', blurb: 'Rich text', scope: 'core', version: 1,
  schema: z.object({ body: z.string().optional() }),
});

export const embed = defineBlock({ type: 'embed', label: 'Embed', blurb: 'Figma, Loom, live data', scope: 'core', version: 1, schema: none });
export const video = defineBlock({ type: 'video', label: 'Video', blurb: 'Walkthroughs', scope: 'core', version: 1, schema: none });
