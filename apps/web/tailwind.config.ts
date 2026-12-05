import type { Config } from 'tailwindcss';
import { colors, radii, shadows } from '@nineacre/ui/tokens';

// Tokens live in packages/ui/src/tokens.ts. No ad-hoc hex values in components.
export default {
  content: ['./app/**/*.{ts,tsx}', '../../packages/*/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: colors.primary,
        ink: colors.ink,
        deep: colors.deep,
        mist: colors.mist,
        frost: colors.frost,
        surface: colors.surface,
        status: colors.status,
        fg: colors.fg,
        line: colors.line,
        wash: colors.wash,
        tint: colors.tint,
        mark: colors.mark,
      },
      borderRadius: radii,
      boxShadow: shadows,
      fontFamily: {
        display: ['var(--font-fraunces)', 'serif'],
        sans: ['var(--font-instrument)', 'sans-serif'],
        label: ['var(--font-josefin)', 'sans-serif'],
      },
    },
  },
} satisfies Config;
