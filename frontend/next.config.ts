import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "plus.unsplash.com" },
      { protocol: "https", hostname: "images.pexels.com" },
    ],
  },
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/catalogue.html", destination: "/equipment", permanent: true },
      { source: "/heavy-construction-machinery.html", destination: "/equipment/heavy-construction-machinery", permanent: true },
      { source: "/concrete-equipment.html", destination: "/equipment/concrete-equipment", permanent: true },
      { source: "/power-tools.html", destination: "/equipment/power-tools", permanent: true },
      { source: "/surveying-measuring-equipment.html", destination: "/equipment/surveying-measuring-equipment", permanent: true },
      { source: "/generators-site-utilities.html", destination: "/equipment/generators-site-utilities", permanent: true },
      { source: "/road-construction-equipment.html", destination: "/equipment/road-construction-equipment", permanent: true },
      { source: "/cutting-drilling-equipment.html", destination: "/equipment/cutting-drilling-equipment", permanent: true },
      { source: "/category-light-equipment.html", destination: "/equipment", permanent: true },
      { source: "/category-site-support.html", destination: "/equipment", permanent: true },
    ];
  },
};

export default nextConfig;
