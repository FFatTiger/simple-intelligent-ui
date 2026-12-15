import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const demoDir = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: demoDir,
  base: "./",
  plugins: [react()],
  build: {
    rollupOptions: { input: { demo: `${demoDir}index.html`, motion: `${demoDir}motion.html` } },
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
  },
});
