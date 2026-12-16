import { mkdirSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && specifier.endsWith(".js") && context.parentURL?.endsWith(".ts")) {
      try {
        return nextResolve(specifier.replace(/\.js$/, ".ts"), context);
      } catch {}
    }
    return nextResolve(specifier, context);
  },
});

const { CARD_GUIDE_EN, CARD_GUIDE_ZH } = await import("../src/prompt/guide.ts");
const { MERMAID_GUIDE_EN, MERMAID_GUIDE_ZH } = await import("../src/prompt/mermaid.ts");
const dir = "skills/simple-intelligent-ui";
mkdirSync(`${dir}/references`, { recursive: true });
writeFileSync(
  `${dir}/SKILL.md`,
  `---
name: simple-intelligent-ui
description: Write inline cards for chat replies with scannable metrics, charts, relational diagrams, local calculations, guided steps and interactive forms.
---

${CARD_GUIDE_EN}`,
);
writeFileSync(`${dir}/references/zh.md`, CARD_GUIDE_ZH);
writeFileSync(`${dir}/references/mermaid.md`, MERMAID_GUIDE_EN);
writeFileSync(`${dir}/references/mermaid-zh.md`, MERMAID_GUIDE_ZH);
