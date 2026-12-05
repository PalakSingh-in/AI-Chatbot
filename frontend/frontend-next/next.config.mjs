
/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  reactStrictMode: true,
};

export default nextConfig;
