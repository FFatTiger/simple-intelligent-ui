import { MERMAID_LIMITS, MermaidEngineError } from "./engine-limits.js";
import { buildMermaidConfig } from "./engine-theme.js";

export interface IframeRenderOutcome {
  svg: string;
  family: string;
  rawRenderId: string;
}

interface PendingRequest {
  reqId: number;
  resolve: (outcome: IframeRenderOutcome) => void;
  reject: (err: MermaidEngineError) => void;
  timer: ReturnType<typeof setTimeout>;
  rawRenderId: string;
}

function randomHexToken(): string {
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i]!.toString(16).padStart(2, "0");
  }
  return out;
}

function buildSrcdoc(nonce: string, sessionToken: string): string {
  const csp = [
    "default-src 'none'",
    `script-src 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'unsafe-inline'",
    "img-src 'none'",
    "connect-src 'none'",
    "font-src 'none'",
    "object-src 'none'",
    "media-src 'none'",
    "child-src 'none'",
    "frame-src 'none'",
    "worker-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
  ].join("; ");

  const bootstrapScript = `(function(){
  var TOKEN = ${JSON.stringify(sessionToken)};
  var NONCE = ${JSON.stringify(nonce)};
  var channel = new MessageChannel();
  var port = channel.port1;
  var initialized = false;
  var lightCfg = null;
  var darkCfg = null;
  var lastDark = null;

  function classifyError(err) {
    var name = err && err.name ? String(err.name) : "";
    var msg = err && err.message ? String(err.message) : String(err || "");
    if (name === "EncodingError") return "blocked";
    if (/maxTextSize|Maximum\\s+(?:edges|text\\s+size)|exceeded/i.test(msg)) return "limit";
    return "invalid";
  }

  function cleanupDom(renderId) {
    try {
      var d = document.getElementById("d" + renderId);
      if (d && d.parentNode) d.parentNode.removeChild(d);
      var s = document.getElementById(renderId);
      if (s && s.parentNode) s.parentNode.removeChild(s);
    } catch (_) {}
  }

  // Mermaid draws every date on a schedule's axis, even when they run into each other.
  function thinTicks(svg) {
    var box = document.createElement("div");
    box.innerHTML = svg;
    document.body.appendChild(box);
    box.querySelectorAll(".grid").forEach(function(axis) {
      var end = -Infinity;
      axis.querySelectorAll(".tick text").forEach(function(label) {
        var r = label.getBoundingClientRect();
        if (r.left < end + 6) label.remove(); else end = r.right;
      });
    });
    var out = new XMLSerializer().serializeToString(box.firstElementChild);
    box.remove();
    return out;
  }

  port.onmessage = async function(ev) {
    var msg = ev && ev.data;
    if (!msg || typeof msg !== "object") return;

    if (msg.type === "init") {
      if (initialized) return;
      initialized = true;
      lightCfg = msg.lightConfig;
      darkCfg = msg.darkConfig;
      var blobUrl = null;
      try {
        blobUrl = URL.createObjectURL(new Blob([String(msg.code || "")], { type: "text/javascript" }));
        var script = document.createElement("script");
        script.nonce = NONCE;
        script.src = blobUrl;
        script.onload = function() {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          var ok = !!(globalThis.mermaid && typeof globalThis.mermaid.render === "function" && typeof globalThis.mermaid.parse === "function");
          port.postMessage({ type: "ready", ok: ok });
        };
        script.onerror = function() {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          port.postMessage({ type: "ready", ok: false });
        };
        (document.head || document.documentElement).appendChild(script);
      } catch (_) {
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        port.postMessage({ type: "ready", ok: false });
      }
      return;
    }

    if (msg.type === "render") {
      var reqId = msg.reqId;
      var renderId = String(msg.renderId || "");
      var source = String(msg.source || "");
      var dark = !!msg.dark;
      var m = globalThis.mermaid;
      if (!m || typeof m.render !== "function") {
        port.postMessage({ type: "result", reqId: reqId, ok: false, errorCode: "unavailable" });
        return;
      }
      try {
        if (lastDark !== dark) {
          m.initialize(dark ? darkCfg : lightCfg);
          lastDark = dark;
        }
        var parsed = await m.parse(source, { suppressErrors: true });
        if (!parsed) {
          port.postMessage({ type: "result", reqId: reqId, ok: false, errorCode: "invalid" });
          return;
        }
        var rendered = await m.render(renderId, source);
        var family = (rendered && rendered.diagramType) || (parsed && parsed.diagramType) || (typeof m.detectType === "function" ? m.detectType(source) : "unknown");
        cleanupDom(renderId);
        if (!rendered || typeof rendered.svg !== "string" || family === "error") {
          port.postMessage({ type: "result", reqId: reqId, ok: false, errorCode: "invalid" });
          return;
        }
        port.postMessage({ type: "result", reqId: reqId, ok: true, svg: family === "gantt" ? thinTicks(rendered.svg) : rendered.svg, family: String(family) });
      } catch (err) {
        cleanupDom(renderId);
        port.postMessage({ type: "result", reqId: reqId, ok: false, errorCode: classifyError(err) });
      }
    }
  };

  window.parent.postMessage({ type: "siu-mermaid-boot", token: TOKEN }, "*", [channel.port2]);
})();`;

  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"></head><body><script nonce="${nonce}">${bootstrapScript}</script></body></html>`;
}

export class SandboxedMermaidIframe {
  private iframe: HTMLIFrameElement | null = null;
  private port: MessagePort | null = null;
  private bootPromise: Promise<void> | null = null;
  private pending: PendingRequest | null = null;
  private nextReqId = 0;
  private disposed = false;
  private cleanupBootListener: (() => void) | null = null;

  get isAlive(): boolean {
    return !this.disposed && this.iframe !== null && this.iframe.isConnected;
  }

  boot(mermaidCode: string): Promise<void> {
    return this.ensureBooted(mermaidCode);
  }

  private ensureBooted(mermaidCode: string): Promise<void> {
    if (this.disposed) {
      return Promise.reject(new MermaidEngineError("unavailable", "Mermaid engine has been disposed"));
    }
    if (this.bootPromise && this.iframe && this.iframe.isConnected) {
      return this.bootPromise;
    }

    this.teardown();

    const mountTarget = document.body ?? document.documentElement;
    if (!mountTarget) {
      return Promise.reject(new MermaidEngineError("unavailable", "Document is not ready for rendering"));
    }

    const nonce = randomHexToken();
    const sessionToken = randomHexToken();
    const iframe = document.createElement("iframe");
    iframe.setAttribute("sandbox", "allow-scripts");
    iframe.setAttribute("referrerpolicy", "no-referrer");
    iframe.setAttribute("aria-hidden", "true");
    iframe.tabIndex = -1;
    iframe.style.cssText =
      "position:fixed;left:-9999px;top:-9999px;width:1200px;height:900px;border:0;visibility:hidden;pointer-events:none;opacity:0;";
    iframe.srcdoc = buildSrcdoc(nonce, sessionToken);
    this.iframe = iframe;

    this.bootPromise = new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        this.teardown();
        reject(new MermaidEngineError("unavailable", "Mermaid sandbox timed out while initializing"));
      }, MERMAID_LIMITS.bootTimeoutMs);

      const finishReject = (err: MermaidEngineError) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.teardown();
        reject(err);
      };

      const onMessage = (event: MessageEvent) => {
        if (this.disposed || this.iframe !== iframe) return;
        if (event.source !== iframe.contentWindow) return;
        if (event.origin !== "null") return;
        const data = event.data as { type?: unknown; token?: unknown } | null;
        if (!data || data.type !== "siu-mermaid-boot" || data.token !== sessionToken) return;
        if (!event.ports || event.ports.length < 1) return;

        window.removeEventListener("message", onMessage);
        this.cleanupBootListener = null;

        const port = event.ports[0]!;
        this.port = port;
        port.onmessage = (portEv: MessageEvent) => {
          const msg = portEv.data as
            | { type: "ready"; ok: boolean }
            | { type: "result"; reqId: number; ok: boolean; svg?: string; family?: string; errorCode?: "invalid" | "blocked" | "limit" | "unavailable" }
            | null;
          if (!msg || typeof msg !== "object") return;

          if (msg.type === "ready") {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (msg.ok) {
              resolve();
            } else {
              this.teardown();
              reject(new MermaidEngineError("unavailable", "Failed to initialize Mermaid in sandbox"));
            }
            return;
          }

          if (msg.type === "result") {
            const active = this.pending;
            if (!active || active.reqId !== msg.reqId) return;
            this.pending = null;
            clearTimeout(active.timer);
            if (msg.ok && typeof msg.svg === "string" && typeof msg.family === "string") {
              active.resolve({ svg: msg.svg, family: msg.family, rawRenderId: active.rawRenderId });
            } else {
              const code =
                msg.errorCode === "blocked" || msg.errorCode === "limit" || msg.errorCode === "invalid"
                  ? msg.errorCode
                  : "invalid";
              active.reject(
                new MermaidEngineError(
                  code,
                  code === "limit"
                    ? "Diagram exceeds rendering limits"
                    : code === "blocked"
                      ? "Diagram contains blocked directives or unsafe content"
                      : "Invalid Mermaid diagram syntax",
                ),
              );
            }
          }
        };

        port.postMessage({
          type: "init",
          code: mermaidCode,
          lightConfig: buildMermaidConfig(false),
          darkConfig: buildMermaidConfig(true),
        });
      };

      window.addEventListener("message", onMessage);
      this.cleanupBootListener = () => window.removeEventListener("message", onMessage);

      try {
        mountTarget.appendChild(iframe);
      } catch {
        finishReject(new MermaidEngineError("unavailable", "Failed to mount Mermaid sandbox iframe"));
      }
    });

    return this.bootPromise;
  }

  async render(mermaidCode: string, source: string, dark: boolean): Promise<IframeRenderOutcome> {
    await this.ensureBooted(mermaidCode);
    if (this.disposed || !this.port) {
      throw new MermaidEngineError("unavailable", "Mermaid sandbox is unavailable");
    }

    const reqId = ++this.nextReqId;
    const rawRenderId = `siur${reqId}`;

    return new Promise<IframeRenderOutcome>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending && this.pending.reqId === reqId) {
          this.pending = null;
          // Recycle the hung iframe so future renders are unaffected.
          this.teardown();
          reject(new MermaidEngineError("limit", "Diagram rendering timed out"));
        }
      }, MERMAID_LIMITS.renderTimeoutMs);

      this.pending = { reqId, resolve, reject, timer, rawRenderId };
      try {
        this.port!.postMessage({
          type: "render",
          reqId,
          renderId: rawRenderId,
          source,
          dark,
        });
      } catch {
        clearTimeout(timer);
        this.pending = null;
        this.teardown();
        reject(new MermaidEngineError("unavailable", "Failed to communicate with Mermaid sandbox"));
      }
    });
  }

  teardown(): void {
    if (this.cleanupBootListener) {
      this.cleanupBootListener();
      this.cleanupBootListener = null;
    }
    if (this.pending) {
      clearTimeout(this.pending.timer);
      const active = this.pending;
      this.pending = null;
      active.reject(new MermaidEngineError("unavailable", "Mermaid render cancelled"));
    }
    if (this.port) {
      try {
        this.port.onmessage = null;
        this.port.close();
      } catch {}
      this.port = null;
    }
    if (this.iframe) {
      try {
        this.iframe.remove();
      } catch {}
      this.iframe = null;
    }
    this.bootPromise = null;
  }

  dispose(): void {
    this.disposed = true;
    this.teardown();
  }
}
