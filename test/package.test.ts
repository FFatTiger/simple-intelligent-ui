import { readFileSync } from "node:fs";
import { it, expect } from "vitest";
it("exposes separate compatible and layered styles as side effects", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  for (const file of ["styles.css", "styles.layer.css"]) {
    expect(pkg.exports[`./${file}`]).toBe(`./${file}`);
    expect(pkg.sideEffects).toContain(`./${file}`);
    expect(pkg.files).toContain(file);
  }
});
