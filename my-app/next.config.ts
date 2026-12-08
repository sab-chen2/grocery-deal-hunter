import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return ['/verify-email/:path*', '/reset-password/:path*', '/forgot-password/:path*'].map(source => ({ source, headers: [
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
    ] }));
  },
};

export default nextConfig;
