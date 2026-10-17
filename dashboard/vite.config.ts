import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  // Relative base: the dashboard is shipped inside the sms-bridge npm package
  // and can be mounted at any path (e.g. /portal, /admin/sms), so all asset
  // URLs must resolve relative to wherever index.html is served from.
  base: "./",
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      // The dashboard API lives under the dashboard's own mount point.
      // The dev server proxies /api/* to the mounted instance at /portal.
      "/api": {
        target: "http://localhost:3000/portal",
        changeOrigin: true,
      },
    },
  },
});
