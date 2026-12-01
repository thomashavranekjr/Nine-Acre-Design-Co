import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@nineacre/ui', '@nineacre/blocks', '@nineacre/color'],
  // The approved v7 prototype is copied into public/prototype by scripts/copy-prototype.mjs.
  // Redirect (not rewrite) so the prototype's relative asset paths resolve under /prototype/.
  async redirects() {
    return [{ source: '/prototype', destination: '/prototype/index.html', permanent: false }];
  },
};

export default config;
