import type { ReactNode } from "react";

// Two tiny tokenizers, just enough for the demo's own snippets: card markup and a TSX quick start.

const MARKUP = /(<!--[\s\S]*?-->)|(<\/?)([a-z][\w-]*)|([\w-]+)(=)|("[^"]*")|(\/?>)|(\*\*[^*\n]+\*\*)|(`[^`\n]+`)/gi;

export function highlightMarkup(src: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  let inTag = false;
  for (const m of src.matchAll(MARKUP)) {
    const i = m.index ?? 0;
    if (i > last) out.push(src.slice(last, i));
    if (m[1]) out.push(<span key={k++} className="t-com">{m[1]}</span>);
    else if (m[2]) {
      inTag = true;
      out.push(<span key={k++} className="t-pun">{m[2]}</span>, <span key={k++} className="t-tag">{m[3]}</span>);
    } else if (m[4] && inTag) out.push(<span key={k++} className="t-attr">{m[4]}</span>, <span key={k++} className="t-pun">=</span>);
    else if (m[6] && inTag) out.push(<span key={k++} className="t-str">{m[6]}</span>);
    else if (m[7] && inTag) {
      inTag = false;
      out.push(<span key={k++} className="t-pun">{m[7]}</span>);
    } else if (m[8] && !inTag) out.push(<span key={k++} className="t-strong">{m[8]}</span>);
    else if (m[9] && !inTag) out.push(<span key={k++} className="t-code">{m[9]}</span>);
    else out.push(m[0]);
    last = i + m[0].length;
  }
  out.push(src.slice(last));
  return out;
}

const TSX =
  /(\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(import|from|export|const|let|function|return|await|async|new)\b|(<\/?)([A-Z][\w.]*)|([a-zA-Z]+)(?==\{)|(\/>)|\b([a-z]\w*)(?=\()/g;

export function highlightTsx(src: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of src.matchAll(TSX)) {
    const i = m.index ?? 0;
    if (i > last) out.push(src.slice(last, i));
    if (m[1]) out.push(<span key={k++} className="t-com">{m[1]}</span>);
    else if (m[2]) out.push(<span key={k++} className="t-str">{m[2]}</span>);
    else if (m[3]) out.push(<span key={k++} className="t-kw">{m[3]}</span>);
    else if (m[4]) out.push(<span key={k++} className="t-pun">{m[4]}</span>, <span key={k++} className="t-tag">{m[5]}</span>);
    else if (m[6]) out.push(<span key={k++} className="t-attr">{m[6]}</span>);
    else if (m[7]) out.push(<span key={k++} className="t-pun">{m[7]}</span>);
    else if (m[8]) out.push(<span key={k++} className="t-fn">{m[8]}</span>);
    last = i + m[0].length;
  }
  out.push(src.slice(last));
  return out;
}
