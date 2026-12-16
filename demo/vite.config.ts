import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const demoDir = fileURLToPath(new URL(".", import.meta.url));
const bundledTarget = fileURLToPath(new URL("../src/react/mermaid/bundled.ts", import.meta.url));
const mermaidDist =
  process.env.MERMAID_DIST ||
  fileURLToPath(new URL("../node_modules/mermaid/dist/mermaid.min.js", import.meta.url));

function mermaidBundledPlugin(): Plugin {
  return {
    name: "siu-mermaid-bundled",
    load(id) {
      const clean = id.split("?")[0];
      if (clean === bundledTarget && existsSync(mermaidDist)) {
        const js = readFileSync(mermaidDist, "utf8");
        return `export default ${JSON.stringify(js)};`;
      }
      return null;
    },
  };
}

export default defineConfig({
  root: demoDir,
  base: "./",
  plugins: [react(), mermaidBundledPlugin()],
  build: {
    rollupOptions: {
      input: {
        demo: `${demoDir}index.html`,
        motion: `${demoDir}motion.html`,
        diagrams: `${demoDir}diagrams.html`,
      },
    },
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
  },
});
