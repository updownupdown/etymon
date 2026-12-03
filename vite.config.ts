import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { execSync } from "node:child_process";
import pkg from "./package.json" with { type: "json" };

function commit(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync("git rev-parse --short HEAD").toString().trim();
  } catch {
    return "dev";
  }
}

// Served from GitHub Pages at https://updownupdown.github.io/etymon/
const base = "/etymon/";

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(`${pkg.version}+${commit()}`),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    VitePWA({
      // "prompt": a new version waits until the learner reloads from Settings or the banner.
      registerType: "prompt",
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
        importScripts: ["sw-transition.js"],
        // The word bundle can pass Workbox's 2 MiB default; keep it precached.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        // Only the Latin font subsets are needed offline.
        globIgnores: ["**/*-cyrillic*", "**/*-vietnamese*"],
        navigateFallback: `${base}index.html`,
      },
    }),
  ],
  test: {
    environment: "jsdom",
    setupFiles: ["src/test-setup.ts"],
  },
});
