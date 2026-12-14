import { mkdirSync, writeFileSync } from "node:fs";
import { CARD_GUIDE_EN, CARD_GUIDE_ZH } from "../src/prompt/guide.ts";
const dir = "skills/simple-intelligent-ui";
mkdirSync(`${dir}/references`, { recursive: true });
writeFileSync(
  `${dir}/SKILL.md`,
  `---
name: simple-intelligent-ui
description: Write inline cards for chat replies with scannable metrics, charts, local calculations, guided steps and interactive forms.
---

${CARD_GUIDE_EN}`,
);
writeFileSync(`${dir}/references/zh.md`, CARD_GUIDE_ZH);
