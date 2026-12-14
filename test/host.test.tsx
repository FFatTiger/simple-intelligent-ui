import { expect, it, vi } from "vitest";
import { renderToStaticMarkup as render } from "react-dom/server";
import { InlineCardMessage, CardView } from "../src/react/index.js";
it("SSR never fetches click-gated media or invokes unsafe markdown", () => {
  const renderMarkdown = vi.fn();
  const html = render(
    <InlineCardMessage
      imagePolicy="click"
      renderMarkdown={renderMarkdown}
      text={
        '<card>![one](https://img.test/a)\n<item title="A" thumb="https://img.test/b"/><callout>Two ![two](https://img.test/c)</callout></card>'
      }
    />,
  );
  expect(html).not.toMatch(/<img|src=|preload|https:/);
  expect(html.match(/Load image/g)).toHaveLength(3);
  expect(renderMarkdown).not.toHaveBeenCalled();
});
it("uses only declared valid initial values and disables replies separately", () => {
  const html = render(
    <CardView
      card={{
        body: {
          elements: [
            { tag: "slider", label: "N", name: "n" },
            { tag: "markdown", content: "result {n+2}" },
            { tag: "button", text: "Send" },
          ],
        },
      }}
      initialValues={{ n: 3, x: "unknown" }}
      disabledReason="  Offline  "
    />,
  );
  expect(html).toContain("result 5");
  expect(html).not.toContain("unknown");
  expect(html).toContain("Offline");
  expect(html).toMatch(/disabled="">Send/);
});
import { CardThemeProvider } from "../src/react/index.js";
it("merges provider and message slots and preserves semantic selectors", () => {
  const html = render(
    <CardThemeProvider value={{ styles: { primaryButton: { color: "red" } }, classNames: { root: "outer" } }}>
      <CardThemeProvider value={{ classNames: { root: "inner" } }}>
        <InlineCardMessage
          text={'<card title="Hi"><button primary>Go</button></card>'}
          cardClassName="instance"
          cardStyles={{ button: { color: "blue" } }}
          cardClassNames={{ primaryButton: "cta" }}
        />
      </CardThemeProvider>
    </CardThemeProvider>,
  );
  expect(html).toContain("instance outer inner");
  expect(html).toContain("color:blue");
  expect(html).toContain("hob-btn-primary cta");
  expect(html).toContain('data-siu-part="button" data-variant="primary"');
  expect(html).not.toContain('data-siu-part="message"');
});
import { portalVariables } from "../src/react/theme.js";
it("bridges only the allowed portal variables without sharing per-card results", () => {
  const bridge = (color: string) => {
    const copy = new Map<string, string>();
    const source = new Map([
      ["--siu-control", color],
      ["--siu-track", color],
      ["--share-c7", color],
      ["--host-only", "private"],
      ["--hc-surface", color],
    ]);
    portalVariables({ getPropertyValue: (k) => source.get(k) ?? "" }, (k, v) => {
      if (v) copy.set(k, v);
    });
    return copy;
  };
  const a = bridge("red"),
    b = bridge("blue");
  expect(a.get("--share-c7")).toBe("var(--siu-chart-7,red)");
  expect(b.get("--siu-control")).toBe("blue");
  expect(a.get("--siu-track")).toBe("red");
  expect(a.has("--host-only")).toBe(false);
  expect(b.get("--hc-surface")).toBe("var(--siu-surface,blue)");
});
