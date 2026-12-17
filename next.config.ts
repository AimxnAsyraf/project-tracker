import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Every page shows live, per-user data, so pages render on each request (no Cache Components).
  // PGlite loads its WASM from disk at runtime and must not be bundled.
  serverExternalPackages: ['@electric-sql/pglite'],
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
