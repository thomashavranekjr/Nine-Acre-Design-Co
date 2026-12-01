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
} as const;

export const ease = {
  out: 'cubic-bezier(.2,.8,.2,1)',
} as const;
