import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@nineacre/ui', '@nineacre/blocks', '@nineacre/color'],
  // The approved v7 prototype is copied into public/prototype by scripts/copy-prototype.mjs.
  async rewrites() {
    return [{ source: '/prototype', destination: '/prototype/index.html' }];
  },
};

export default config;
