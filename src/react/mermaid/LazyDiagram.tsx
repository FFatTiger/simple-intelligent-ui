import { useEffect, useState, type ComponentType } from "react";
import type { MermaidDiagramProps } from "./Diagram.js";
import { getMermaidMessages } from "./messages.js";

let cachedDiagram: ComponentType<MermaidDiagramProps> | null = null;
let loadPromise: Promise<ComponentType<MermaidDiagramProps>> | null = null;

function loadDiagramComponent(): Promise<ComponentType<MermaidDiagramProps>> {
  if (!loadPromise) {
    loadPromise = import("./Diagram.js")
      .then((mod) => {
        cachedDiagram = mod.MermaidDiagram;
        return mod.MermaidDiagram;
      })
      .catch((err) => {
        loadPromise = null;
        throw err;
      });
  }
  return loadPromise;
}

/**
 * Client-only lazy wrapper around MermaidDiagram so hosts that never render a
 * Mermaid fence avoid loading the diagram engine, sanitizer, motion, and viewer
 * into their initial React bundle, while staying SSR-safe without Suspense.
 */
export function LazyMermaidDiagram(props: MermaidDiagramProps) {
  const [Component, setComponent] = useState<ComponentType<MermaidDiagramProps> | null>(
    () => cachedDiagram,
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (cachedDiagram) {
      if (Component !== cachedDiagram) setComponent(() => cachedDiagram);
      return;
    }
    let active = true;
    loadDiagramComponent().then(
      (Loaded) => {
        if (active) setComponent(() => Loaded);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [Component]);

  if (Component) {
    return <Component {...props} />;
  }

  if (failed && !props.streaming) {
    return (
      <figure className={props.className ? `siu-mmd siu-mmd-failed ${props.className}` : "siu-mmd siu-mmd-failed"} data-state="failed">
        <pre className="siu-mmd-src" tabIndex={0}>
          <code>{props.source}</code>
        </pre>
      </figure>
    );
  }

  if (!props.streaming && !props.source.trim()) return null;

  const msg = getMermaidMessages(props.lang === "zh" ? "zh" : "en");
  const themeAttr = typeof props.dark === "boolean" ? (props.dark ? "dark" : "light") : undefined;

  return (
    <figure
      className={props.className ? `siu-mmd ${props.className}` : "siu-mmd"}
      style={props.style}
      data-theme={themeAttr}
      data-state={props.streaming ? "idle" : "rendering"}
      data-streaming={props.streaming ? "true" : undefined}
      aria-busy="true"
      aria-label={props.title || msg.diagramLabel}
    >
      {props.title ? <figcaption className="siu-mmd-title">{props.title}</figcaption> : null}
      <div className="siu-mmd-canvas">
        <div className="siu-mmd-entry">
          <div className="siu-mmd-placeholder" data-loading="true" aria-hidden="true">
            <div className="siu-mmd-skeleton">
              <span className="siu-mmd-skel-node" />
              <span className="siu-mmd-skel-edge" />
              <span className="siu-mmd-skel-node is-wide" />
              <span className="siu-mmd-skel-edge" />
              <span className="siu-mmd-skel-node" />
            </div>
            <span className="siu-mmd-placeholder-label">
              <span className="siu-mmd-spinner" />
              <span>{msg.rendering}</span>
            </span>
          </div>
        </div>
      </div>
    </figure>
  );
}
