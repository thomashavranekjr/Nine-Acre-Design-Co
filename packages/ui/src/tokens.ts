// Design tokens, taken from the approved prototypes in /design.
// Single source of truth: Tailwind (apps/web/tailwind.config.ts) reads from here.
// Don't add ad-hoc hex values in components; add a token here instead.

export const colors = {
  primary: { DEFAULT: '#44799A', hover: '#2F5F7E' },
  ink: '#22313D',
  deep: '#1C2933',
  mist: '#A9C4D6',
  frost: '#DCE6EE',
  surface: '#F4F6F7',
  white: '#FFFFFF',
  // Text, line and surface grays used across the portal and studio designs.
  fg: { 2: '#3E4C58', 3: '#4A5763', muted: '#6B7883', subtle: '#8C969F', faint: '#9AA4AD', rail: '#C9D6DF' },
  line: { DEFAULT: '#EEF1F3', soft: '#F1F3F5', 2: '#E6EAEE', 3: '#DDE3E8', control: '#B9C3CB', off: '#C9D3DB' },
  wash: { DEFAULT: '#F7F9FA', 2: '#F1F4F6', 3: '#E9EDF0', 4: '#EEF3F7' },
  // Chip / badge tints: background + its text color.
  tint: {
    blue: '#EAF1F6', 'blue-fg': '#2F5F7E', amber: '#FBEFD9', 'amber-fg': '#8A5A0B',
    green: '#E3F1EA', 'green-fg': '#23704B', red: '#F7E3E1', 'red-fg': '#A23B2C', gray: '#EEF1F3', 'gray-fg': '#4A5763',
  },
  // Inline comment highlights in the portal: resting, and the thread being read or written.
  mark: { DEFAULT: '#F8EBC8', active: '#F1D387', pin: '#E0A93B' },
  status: {
    published: '#3F9B6E',
    changes: '#E0B25A',
    draft: '#9AA4AD', // rendered hollow
    internal: '#7F93A3',
  },
} as const;

export const radii = {
  sm: '10px',
  md: '14px',
  lg: '18px',
  xl: '22px',
  pill: '999px',
} as const;

export const shadows = {
  card: '0 0 0 1px rgba(34,49,61,.05), 0 1px 2px rgba(34,49,61,.04), 0 14px 34px -16px rgba(34,49,61,.18)',
  soft: '0 0 0 1px rgba(34,49,61,.05), 0 10px 26px -18px rgba(34,49,61,.3)',
  ring: '0 0 0 1px rgba(34,49,61,.08)',
  thumb: '0 1px 2px rgba(34,49,61,.14), 0 0 0 .5px rgba(34,49,61,.06)',
  knob: '0 1px 2px rgba(28,41,51,.25)',
  // The comment thread being read or written (border in mark.pin).
  thread: '0 0 0 1.5px #E0A93B, 0 10px 28px -14px rgba(34,49,61,.35)',
  chip: '0 0 0 1px rgba(34,49,61,.08), 0 2px 6px -2px rgba(34,49,61,.12)',
  pop: '0 0 0 1px rgba(34,49,61,.08), 0 24px 48px -20px rgba(34,49,61,.35)',
  panel: '0 0 0 1px rgba(34,49,61,.06), 0 2px 4px rgba(34,49,61,.04), 0 24px 48px -16px rgba(34,49,61,.16)',
  modal: '0 40px 80px -30px rgba(28,41,51,.6)',
  cta: '0 8px 18px -10px rgba(47,95,126,.9)',
  hero: '0 1px 2px rgba(34,49,61,.1), 0 24px 48px -20px rgba(47,95,126,.6)',
} as const;

export const ease = {
  out: 'cubic-bezier(.2,.8,.2,1)',
} as const;
