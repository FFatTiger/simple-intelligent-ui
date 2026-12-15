import { mkdirSync, writeFileSync } from "node:fs";
import { CARD_GUIDE_EN, CARD_GUIDE_ZH } from "../src/prompt/guide.ts";
import { MERMAID_GUIDE_EN, MERMAID_GUIDE_ZH } from "../src/prompt/mermaid.ts";
const dir = "skills/simple-intelligent-ui";
mkdirSync(`${dir}/references`, { recursive: true });
writeFileSync(
  `${dir}/SKILL.md`,
  `---
name: simple-intelligent-ui
description: Write inline cards and Mermaid diagrams for chat replies with scannable metrics, charts, local calculations, guided steps and interactive forms.
---

${CARD_GUIDE_EN}`,
);
writeFileSync(`${dir}/references/zh.md`, CARD_GUIDE_ZH);
writeFileSync(`${dir}/references/mermaid.md`, MERMAID_GUIDE_EN);
writeFileSync(`${dir}/references/mermaid-zh.md`, MERMAID_GUIDE_ZH);
