import type { NextConfig } from "next";

// A static site: `npm run build` writes plain HTML/JS/CSS to out/, which any static host serves
// (Vercel, Netlify, GitHub Pages). No server, no API.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
