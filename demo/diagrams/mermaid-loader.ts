let cachedBundle: Promise<string> | null = null;

/**
 * Loads the Mermaid runtime source text from the trusted inline script bundle
 * emitted by scripts/diagram-preview.mjs. Never fetches from CDN or model input.
 */
export function loadMermaid(): Promise<string> {
  if (cachedBundle) return cachedBundle;
  cachedBundle = Promise.resolve().then(() => {
    const node =
      typeof document !== 'undefined'
        ? document.getElementById('siu-mermaid-bundle')
        : null;
    const source = node?.textContent;
    if (!source || !source.trim()) {
      cachedBundle = null;
      throw new Error('Embedded Mermaid bundle (#siu-mermaid-bundle) is unavailable.');
    }
    return source;
  });
  return cachedBundle;
}
