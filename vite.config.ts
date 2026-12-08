import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

import { accademViteBase } from "./src/lib/app-base";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  base: accademViteBase(mode),
  server: {
    host: "::",
    port: 8082,
    strictPort: true,
    origin: "http://localhost:3000",
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
