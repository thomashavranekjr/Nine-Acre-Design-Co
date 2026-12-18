import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@nineacre/ui', '@nineacre/blocks', '@nineacre/color', '@nineacre/site'],
  // The marketing site is app/(site); these are leftovers of the static v7 prototype it replaced.
  async redirects() {
    return [
      { source: '/index.html', destination: '/', permanent: false },
      { source: '/prototype/:path*', destination: '/', permanent: false },
      { source: '/prototype', destination: '/', permanent: false },
    ];
  },
};

export default config;
