import { readFileSync, writeFileSync } from "node:fs";
const css = readFileSync("styles.css", "utf8");
writeFileSync("styles.layer.css", `@layer siu {\n${css}}\n`);
