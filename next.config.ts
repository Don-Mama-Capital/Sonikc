import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Image Docker de production (phase 6) : sortie autonome, sans node_modules complet. Les tests gardent `next start`.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  serverExternalPackages: ['postgres'],
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: '2mb' } },
};

export default nextConfig;
