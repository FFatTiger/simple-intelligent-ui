import type { MermaidLoader } from "./engine.js";

let cached: Promise<string> | undefined;

/**
 * Lazily loads the bundled Mermaid 12.4.1 runtime source text on first diagram render.
 * Ordinary chat messages without Mermaid fences never import or parse this chunk.
 */
export const defaultLoadMermaid: MermaidLoader = () => {
  if (!cached) {
    cached = import("./bundled.js")
      .then((mod) => {
        const code = typeof mod.default === "string" ? mod.default : "";
        if (!code.trim()) {
          throw new Error("Bundled Mermaid runtime is unavailable");
        }
        return code;
      })
      .catch((err) => {
        cached = undefined;
        throw err;
      });
  }
  return cached;
};
