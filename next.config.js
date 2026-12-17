/** @type {import('next').NextConfig} */
const path = require('path');

const nextConfig = {
  // ...tumhari existing settings yahan rehne do...
  turbopack: {
    root: path.join(__dirname),
  },
};

module.exports = nextConfig;
