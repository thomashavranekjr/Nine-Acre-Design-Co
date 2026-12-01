import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@nineacre/ui', '@nineacre/blocks', '@nineacre/color'],
  // Until the marketing site is rebuilt in Next.js, / serves the approved v7 prototype,
  // copied into public/ by scripts/copy-prototype.mjs.
  async rewrites() {
    return [{ source: '/', destination: '/index.html' }];
  },
  async redirects() {
    return [
      { source: '/index.html', destination: '/', permanent: false },
      { source: '/prototype/:path*', destination: '/', permanent: false },
      { source: '/prototype', destination: '/', permanent: false },
    ];
  },
};

export default config;
