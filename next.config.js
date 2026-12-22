/** @type {import('next').NextConfig} */
const path = require('path');
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseStoragePattern = supabaseUrl
  ? (() => {
      const url = new URL(supabaseUrl);
      return {
        protocol: url.protocol.slice(0, -1),
        hostname: url.hostname,
        port: url.port,
        pathname: '/storage/v1/object/public/**',
      };
    })()
  : {
      protocol: 'https',
      hostname: '**.supabase.co',
      pathname: '/storage/v1/object/public/**',
    };

const nextConfig = {
  // ...tumhari existing settings yahan rehne do...
  images: {
    remotePatterns: [supabaseStoragePattern],
  },
  turbopack: {
    root: path.join(__dirname),
  },
};

module.exports = nextConfig;
