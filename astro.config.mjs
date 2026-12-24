import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { createSettingsApiPlugin } from "./scripts/settings-api.plugin.mjs";

export default defineConfig({
  output: "static",
  outDir: "./dist",
  server: {
    host: "127.0.0.1",
    port: 4173,
  },
  vite: {
    plugins: [tailwindcss(), createSettingsApiPlugin()],
  },
});