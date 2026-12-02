import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// Served from GitHub Pages at https://updownupdown.github.io/etymon/
const base = "/etymon/";

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/icon.svg", "icons/apple-touch-icon.png"],
      manifest: {
        name: "Etymon",
        short_name: "Etymon",
        description: "Learn English words through the roots they share.",
        lang: "en",
        start_url: base,
        scope: base,
        display: "standalone",
        orientation: "portrait",
        background_color: "#F6F7F9",
        theme_color: "#161A22",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "icons/icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        // App shell plus the generated word data bundle, so the app works offline.
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,json}"],
        navigateFallback: `${base}index.html`,
      },
    }),
  ],
  test: {
    environment: "jsdom",
    setupFiles: ["src/test-setup.ts"],
  },
});
