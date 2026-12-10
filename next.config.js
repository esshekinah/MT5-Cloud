/** @type {import('next').NextConfig} */
const nextConfig = {
  // Custom server handles HTTP – Next.js must NOT start its own listener
  // (next() in server.js calls prepare(); httpServer.listen() is ours)
  reactStrictMode: true,

  // Disable Next.js build cache to avoid stale cache issues on Render
  generateBuildId: async () => `build-${Date.now()}`,

  // The browser talks to the SAME origin, so no cross-origin needed
  // NEXT_PUBLIC_SERVER_URL is empty → socket.io-client uses window.location
  env: {
    NEXT_PUBLIC_SERVER_URL: "",
  },
};

module.exports = nextConfig;
