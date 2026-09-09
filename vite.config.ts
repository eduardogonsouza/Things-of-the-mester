import path from "node:path";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalizedId = id.replaceAll("\\", "/");
          if (
            normalizedId.includes("/node_modules/react/") ||
            normalizedId.includes("/node_modules/react-dom/") ||
            normalizedId.includes("/node_modules/scheduler/")
          ) {
            return "react";
          }
          if (
            normalizedId.includes("/node_modules/konva/") ||
            normalizedId.includes("/node_modules/react-konva/")
          ) {
            return "canvas";
          }
          if (
            normalizedId.includes("/node_modules/@supabase/") ||
            normalizedId.includes("/node_modules/@supabase-cache-helpers/")
          ) {
            return "supabase";
          }

        },
      },
    },
  },
});
