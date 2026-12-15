import { MERMAID_LIMITS } from "./engine-limits.js";

export type MermaidErrorCode = "invalid" | "blocked" | "limit" | "unavailable";

export interface MermaidRenderResult {
  svg: SVGSVGElement;
  family: string;
}

export type MermaidRenderFn = (
  source: string,
  options: { dark: boolean; id: string; signal?: AbortSignal },
) => Promise<MermaidRenderResult>;

export interface MermaidScheduleInput {
  source: string;
  dark: boolean;
  streaming: boolean;
}

export type MermaidSchedulerStatus =
  | "idle"
  | "empty"
  | "rendering"
  | "ready"
  | "failed";

export interface MermaidSchedulerSnapshot {
  status: MermaidSchedulerStatus;
  svg: SVGSVGElement | null;
  family: string;
  renderedSource: string;
  renderedDark: boolean;
  errorCode: MermaidErrorCode | null;
  settled: boolean;
}

export const MAX_MERMAID_SOURCE_CHARS = MERMAID_LIMITS.maxSourceChars;

interface PendingRequest {
  candidate: string;
  dark: boolean;
  streaming: boolean;
  key: string;
}

interface CompletedAttempt {
  key: string;
  ok: boolean;
  errorCode: MermaidErrorCode | null;
}

export function normalizeMermaidErrorCode(err: unknown): MermaidErrorCode {
  if (err && typeof err === "object" && "code" in err) {
    const code = (err as { code?: unknown }).code;
    if (
      code === "invalid" ||
      code === "blocked" ||
      code === "limit" ||
      code === "unavailable"
    ) {
      return code;
    }
  }
  return "unavailable";
}

function isAbortError(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === "object" &&
      ((err as { name?: unknown }).name === "AbortError" ||
        (err as { code?: unknown }).code === "ABORT_ERR"),
  );
}

function makeKey(dark: boolean, source: string): string {
  return `${dark ? "1" : "0"}:${source}`;
}

export function createMermaidScheduler(options: {
  id: string;
  render: MermaidRenderFn;
  onUpdate: (snapshot: MermaidSchedulerSnapshot) => void;
}) {
  const { id, render, onUpdate } = options;

  let disposed = false;
  let runToken = 0;
  let latestInput: MermaidScheduleInput = {
    source: "",
    dark: false,
    streaming: false,
  };
  let inFlight: {
    token: number;
    key: string;
    candidate: string;
    dark: boolean;
    controller: AbortController;
  } | null = null;
  let pending: PendingRequest | null = null;
  let lastCompleted: CompletedAttempt | null = null;

  let state: MermaidSchedulerSnapshot = {
    status: "idle",
    svg: null,
    family: "",
    renderedSource: "",
    renderedDark: false,
    errorCode: null,
    settled: false,
  };

  const emit = (next: MermaidSchedulerSnapshot) => {
    if (
      next.status === state.status &&
      next.svg === state.svg &&
      next.family === state.family &&
      next.renderedSource === state.renderedSource &&
      next.renderedDark === state.renderedDark &&
      next.errorCode === state.errorCode &&
      next.settled === state.settled
    ) {
      return;
    }
    state = next;
    if (!disposed) onUpdate(state);
  };

  const abortInFlight = () => {
    if (!inFlight) return;
    const current = inFlight;
    inFlight = null;
    current.controller.abort();
  };

  const startRender = (req: PendingRequest) => {
    if (disposed) return;
    pending = null;
    const token = ++runToken;
    const controller = new AbortController();
    inFlight = {
      token,
      key: req.key,
      candidate: req.candidate,
      dark: req.dark,
      controller,
    };

    if (state.svg === null) {
      emit({
        ...state,
        status: "rendering",
        errorCode: null,
        settled: false,
      });
    }

    void render(req.candidate, {
      dark: req.dark,
      id,
      signal: controller.signal,
    }).then(
      (result) => {
        if (disposed || token !== runToken || controller.signal.aborted) return;
        inFlight = null;
        lastCompleted = { key: req.key, ok: true, errorCode: null };

        const currentNorm = latestInput.source.replace(/\r\n?/g, "\n");
        const stillMatchesDiagram =
          currentNorm === req.candidate ||
          currentNorm.startsWith(req.candidate) ||
          !latestInput.streaming;

        if (!stillMatchesDiagram && pending) {
          // Current result is for an older switched/rolled-back source; jump straight to pending.
          startRender(pending);
          return;
        }

        const hasQueuedNewer = Boolean(pending && pending.key !== req.key);
        emit({
          status: "ready",
          svg: result.svg,
          family: result.family,
          renderedSource: req.candidate,
          renderedDark: req.dark,
          errorCode: null,
          settled: !latestInput.streaming && !hasQueuedNewer,
        });

        if (hasQueuedNewer && pending) {
          startRender(pending);
        } else {
          pending = null;
        }
      },
      (err) => {
        if (
          disposed ||
          token !== runToken ||
          controller.signal.aborted ||
          isAbortError(err)
        ) {
          return;
        }
        inFlight = null;
        const errorCode = normalizeMermaidErrorCode(err);
        lastCompleted = { key: req.key, ok: false, errorCode };

        const queued = pending && pending.key !== req.key ? pending : null;
        if (queued) {
          if (errorCode === "blocked" || errorCode === "limit") {
            state = {
              ...state,
              svg: null,
              family: "",
              renderedSource: "",
            };
          }
          startRender(queued);
          return;
        }
        pending = null;

        const currentNorm = latestInput.source.replace(/\r\n?/g, "\n");
        const canHoldPrevious =
          latestInput.streaming &&
          errorCode === "invalid" &&
          state.svg !== null &&
          currentNorm.startsWith(state.renderedSource);

        if (canHoldPrevious) {
          emit({
            ...state,
            status: "ready",
            errorCode: null,
            settled: false,
          });
          return;
        }

        if (latestInput.streaming && errorCode === "invalid") {
          emit({
            status: "idle",
            svg: null,
            family: "",
            renderedSource: "",
            renderedDark: req.dark,
            errorCode: null,
            settled: false,
          });
          return;
        }

        emit({
          status: "failed",
          svg: null,
          family: "",
          renderedSource: "",
          renderedDark: req.dark,
          errorCode,
          settled: !latestInput.streaming,
        });
      },
    );
  };

  return {
    getSnapshot(): MermaidSchedulerSnapshot {
      return state;
    },

    /** Pre-seed a synchronously transferred frame (e.g. across CardInstance handoff). */
    seedReady(seed: {
      source: string;
      dark: boolean;
      svg: SVGSVGElement;
      family: string;
      streaming: boolean;
    }) {
      if (disposed) return;
      const norm = seed.source.replace(/\r\n?/g, "\n");
      lastCompleted = {
        key: makeKey(seed.dark, norm),
        ok: true,
        errorCode: null,
      };
      latestInput = { source: seed.source, dark: seed.dark, streaming: seed.streaming };
      state = {
        status: "ready",
        svg: seed.svg,
        family: seed.family,
        renderedSource: norm,
        renderedDark: seed.dark,
        errorCode: null,
        settled: !seed.streaming,
      };
    },

    update(input: MermaidScheduleInput) {
      if (disposed) return;
      latestInput = input;
      const norm = input.source.replace(/\r\n?/g, "\n");

      if (norm.length > MAX_MERMAID_SOURCE_CHARS) {
        abortInFlight();
        pending = null;
        lastCompleted = null;
        emit({
          status: "failed",
          svg: null,
          family: "",
          renderedSource: "",
          renderedDark: input.dark,
          errorCode: "limit",
          settled: true,
        });
        return;
      }

      const candidate = (input.streaming
        ? (() => {
            const nl = norm.lastIndexOf("\n");
            return nl >= 0 ? norm.slice(0, nl) : "";
          })()
        : norm
      ).replace(/\n+$/, "");

      if (!candidate.trim()) {
        // A replacement stream with no complete line must cancel any older request.
        abortInFlight();
        pending = null;
        lastCompleted = null;
        emit({
          status: input.streaming ? "idle" : "empty",
          svg: null,
          family: "",
          renderedSource: "",
          renderedDark: input.dark,
          errorCode: null,
          settled: !input.streaming,
        });
        return;
      }

      // Clear stale SVG if diagram switched or rolled back to an incompatible prefix.
      if (
        state.svg !== null &&
        !norm.startsWith(state.renderedSource) &&
        !(input.streaming === false && candidate === state.renderedSource)
      ) {
        lastCompleted = null;
        emit({
          status: "rendering",
          svg: null,
          family: "",
          renderedSource: "",
          renderedDark: input.dark,
          errorCode: null,
          settled: false,
        });
      }

      const key = makeKey(input.dark, candidate);

      if (inFlight) {
        if (inFlight.key === key) {
          pending = null;
          return;
        }
        pending = {
          candidate,
          dark: input.dark,
          streaming: input.streaming,
          key,
        };
        const shouldAbort =
          inFlight.dark !== input.dark ||
          !candidate.startsWith(inFlight.candidate) ||
          !input.streaming;

        if (shouldAbort) {
          abortInFlight();
          startRender(pending);
        } else if (state.svg === null && state.status !== "rendering") {
          emit({
            ...state,
            status: "rendering",
            errorCode: null,
            settled: false,
          });
        }
        return;
      }

      if (lastCompleted && lastCompleted.key === key) {
        if (lastCompleted.ok && state.svg !== null) {
          emit({
            ...state,
            settled: !input.streaming,
          });
          return;
        }
        if (!lastCompleted.ok && lastCompleted.errorCode) {
          if (
            input.streaming &&
            lastCompleted.errorCode === "invalid" &&
            state.svg !== null &&
            norm.startsWith(state.renderedSource)
          ) {
            emit({
              ...state,
              status: "ready",
              errorCode: null,
              settled: false,
            });
            return;
          }
          if (!input.streaming || lastCompleted.errorCode !== "invalid") {
            emit({
              status: "failed",
              svg: null,
              family: "",
              renderedSource: "",
              renderedDark: input.dark,
              errorCode: lastCompleted.errorCode,
              settled: !input.streaming,
            });
            return;
          }
        }
      }

      startRender({
        candidate,
        dark: input.dark,
        streaming: input.streaming,
        key,
      });
    },

    reset() {
      if (disposed) return;
      abortInFlight();
      pending = null;
      lastCompleted = null;
      state = {
        status: "idle",
        svg: null,
        family: "",
        renderedSource: "",
        renderedDark: false,
        errorCode: null,
        settled: false,
      };
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      abortInFlight();
      pending = null;
    },
  };
}
