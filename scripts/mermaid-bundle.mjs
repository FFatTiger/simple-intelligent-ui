import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const distPath = process.env.MERMAID_DIST || join(root, "node_modules/mermaid/dist/mermaid.min.js");
const pkgRoot = resolve(dirname(distPath), "..");
const meta = JSON.parse(readFileSync(join(pkgRoot, "package.json"), "utf8"));
if (meta.name !== "mermaid" || meta.version !== "12.4.1") {
  throw new Error(`Expected mermaid@12.4.1, got ${meta.name}@${meta.version}`);
}
const license = readFileSync(join(pkgRoot, "LICENSE"), "utf8").replace(/\*\//g, "* /").trim();
const js = readFileSync(distPath, "utf8");
const target = join(root, "dist/react/mermaid/bundled.js");
writeFileSync(
  target,
  `/*\n * Bundled Mermaid ${meta.version} runtime (lazy-loaded on demand).\n *\n${license
    .split("\n")
    .map((line) => (line ? ` * ${line}` : " *"))
    .join("\n")}\n */\nconst bundledMermaidSource = ${JSON.stringify(js)};\nexport default bundledMermaidSource;\n`,
);
rmSync(`${target}.map`, { force: true });
