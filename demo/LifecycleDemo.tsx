import { useEffect, useMemo, useRef, useState } from "react";
import {
  applyCardAction,
  applyCardValues,
  cardAnswerText,
  cardPhase,
  cardRepairPrompt,
  freezeCard,
  parseReply,
  prepareCardActions,
  repairReply,
  type Card,
  type CardActionRequest,
  type CardAnswerLocale,
  type CardPhase,
  type CardState,
  type ReplySegment,
} from "../src/index.js";
import { InlineCardMessage, ZH_CARD_MESSAGES } from "../src/react/index.js";
import { DemoMarkdown } from "./markdown.js";
import { param, type Lang } from "./strings.js";

type Track = "journey" | "repair";
type JourneyStep = "streaming" | "editable" | "draft" | "submitted" | "frozen";
type RepairStage = "degraded" | "holding" | "repaired";

const REPLIES: Record<Lang, { full: string; streamCutoff: number; broken: string; repairedCard: string; sampleOwner: string; sampleSlot: string; freezeReason: string }> = {
  en: {
    full: `Here are the two candidate maintenance windows.

<card title="Maintenance Window" badge="Needs decision" tone="warning">
<stat label="Estimated Downtime" value="12 min" tone="good" />
<choice name="window" label="Pick a slot" options="Sat 02:00 UTC|Sun 04:00 UTC" default="Sat 02:00 UTC" display="chips" required />
<input name="owner" label="On-call owner" placeholder="e.g. Maya Lin" />
<toggle name="notify" label="Post status update beforehand" checked />
<button primary submit action="schedule">Confirm window</button>
<button action="defer">Postpone</button>
</card>`,
    streamCutoff: 245,
    broken: `Here are the two candidate maintenance windows.

<card title="Maintenance Window" badge="Needs decision" tone="warning">
<stat label="Estimated Downtime" value="12 min" tone="good" />
<choice name="window" label="Pick a slot" options="Sat 02:00 UTC|Sun 04:00 UTC`,
    repairedCard: `<card title="Maintenance Window" badge="Needs decision" tone="warning">
<stat label="Estimated Downtime" value="12 min" tone="good" />
<choice name="window" label="Pick a slot" options="Sat 02:00 UTC|Sun 04:00 UTC" default="Sat 02:00 UTC" required />
<toggle name="notify" label="Post status update beforehand" checked />
<button primary submit action="schedule">Confirm window</button>
</card>`,
    sampleOwner: "Maya Lin",
    sampleSlot: "Sun 04:00 UTC",
    freezeReason: "User replied directly in chat",
  },
  zh: {
    full: `以下是两个候选维护窗口，请确认时段。

<card title="维护窗口确认" badge="待确认" tone="warning">
<stat label="预计停机" value="12 分钟" tone="good" />
<choice name="window" label="选择时段" options="周六 02:00|周日 04:00" default="周六 02:00" display="chips" required />
<input name="owner" label="值班负责人" placeholder="例如：林岚" />
<toggle name="notify" label="提前发布维护公告" checked />
<button primary submit action="schedule">确认时段</button>
<button action="defer">延后处理</button>
</card>`,
    streamCutoff: 196,
    broken: `以下是两个候选维护窗口，请确认时段。

<card title="维护窗口确认" badge="待确认" tone="warning">
<stat label="预计停机" value="12 分钟" tone="good" />
<choice name="window" label="选择时段" options="周六 02:00|周日 04:00`,
    repairedCard: `<card title="维护窗口确认" badge="待确认" tone="warning">
<stat label="预计停机" value="12 分钟" tone="good" />
<choice name="window" label="选择时段" options="周六 02:00|周日 04:00" default="周六 02:00" required />
<toggle name="notify" label="提前发布维护公告" checked />
<button primary submit action="schedule">确认时段</button>
</card>`,
    sampleOwner: "林岚",
    sampleSlot: "周日 04:00",
    freezeReason: "用户直接在对话中文字回复，卡片已冻结",
  },
};

const COPY = {
  en: {
    title: "Card lifecycle",
    lede: "Walk one card through streaming, silent drafts, submission, model answer text, freezing, and in-place repair using the core lifecycle helpers.",
    tracks: { journey: "Full lifecycle", repair: "Repair broken card" },
    steps: [
      { id: "streaming" as const, label: "1. Streaming", helper: "parseReply({ streaming: true })", note: "While the reply streams, the card renders progressively and stays read-only with no record yet." },
      { id: "editable" as const, label: "2. Editable", helper: "prepareCardActions()", note: "Once the turn closes, create an open CardState keyed by segment.digest. Edit the card directly or click the next step." },
      { id: "draft" as const, label: "3. Save draft", helper: "applyCardValues()", note: "Silent field edits update record.values and bump version without waking the model." },
      { id: "submitted" as const, label: "4. Submit", helper: "applyCardAction()", note: "Pressing an action button validates fields, locks status to \"done\", and produces model-facing answer text." },
      { id: "frozen" as const, label: "5. Freeze", helper: "freezeCard()", note: "If the user replies in chat instead of clicking the card, freeze the open record with an unavailable reason." },
    ],
    nextStep: "Next step",
    reset: "Reset",
    phaseLabel: "cardPhase",
    helperLabel: "Active helper",
    answerTitle: "Next-turn text for model",
    recordTitle: "CardState record",
    noRecord: "// No CardState record yet (card is still streaming)",
    noRecordDegraded: "// No CardState record yet (card is degraded until repaired)",
    expandCard: "Full JSON",
    compactCard: "Compact JSON",
    repairBtn: "Run repairReply(reply, ask)",
    repairing: "Holding card & calling ask()…",
    repairReset: "Reset broken card",
    repairNotes: {
      degraded: "A cut-off attribute quote left the card degraded (card_cut). parseReply marks segment.degraded = true and cardPhase returns \"degraded\".",
      holding: "While repairReply runs a hidden rewrite turn, pass holdCards={[0]} to keep the card in its streaming skeleton out of sight.",
      repaired: "repairReply validated the rewritten card with repairedCardSource, spliced it into segment.range, and dropped holdCards — the card is now live.",
    },
    repairPromptLabel: "Prompt sent to ask(prompt, 0)",
    holdLabel: "holdCards",
    repairedLabel: "repaired",
    issuesLabel: "issues",
    errorPrefix: "Validation",
  },
  zh: {
    title: "卡片生命周期",
    lede: "用核心生命周期函数完整走一遍：流式生成、静默草稿、提交、生成给模型的下一轮文字、冻结，以及损坏卡片的原地修复。",
    tracks: { journey: "完整流转", repair: "损坏卡片原地修复" },
    steps: [
      { id: "streaming" as const, label: "1. 流式生成中", helper: "parseReply({ streaming: true })", note: "回复还在输出时，卡片逐步生长并保持只读，尚未创建 CardState 记录。" },
      { id: "editable" as const, label: "2. 可编辑", helper: "prepareCardActions()", note: "回复结束后按 segment.digest 创建 open 记录。你可以直接操作卡片，或点击下一步。" },
      { id: "draft" as const, label: "3. 填写草稿", helper: "applyCardValues()", note: "修改字段静默写入 record.values 并递增 version，不会触发模型下一轮。" },
      { id: "submitted" as const, label: "4. 提交", helper: "applyCardAction()", note: "点击按钮后校验字段、转为 done 并写入 result，同时生成下一轮喂给模型的文字。" },
      { id: "frozen" as const, label: "5. 冻结", helper: "freezeCard()", note: "如果用户没点卡片而是直接文字回复，调用 freezeCard 冻结 open 记录并展示原因。" },
    ],
    nextStep: "下一步",
    reset: "重置",
    phaseLabel: "cardPhase",
    helperLabel: "当前调用",
    answerTitle: "模型下一轮看到的文字",
    recordTitle: "CardState 记录",
    noRecord: "// 尚未创建 CardState（卡片仍在流式生成中）",
    noRecordDegraded: "// 尚未创建 CardState（卡片已降级，修复后创建）",
    expandCard: "完整 JSON",
    compactCard: "精简 JSON",
    repairBtn: "调用 repairReply(reply, ask)",
    repairing: "保持流式占位并调用 ask()…",
    repairReset: "恢复写坏的卡片",
    repairNotes: {
      degraded: "属性引号写到一半断掉触发 card_cut，parseReply 将 segment.degraded 标为 true，cardPhase 返回 \"degraded\"。",
      holding: "后台调用 repairReply 期间传入 holdCards={[0]}，卡片维持流式骨架状态，用户无感知。",
      repaired: "repairReply 用 repairedCardSource 校验重写结果并按 segment.range 原地替换，撤掉 holdCards 后卡片立即可交互。",
    },
    repairPromptLabel: "传给 ask(prompt, 0) 的修复提示",
    holdLabel: "holdCards",
    repairedLabel: "repaired",
    issuesLabel: "issues",
    errorPrefix: "校验提示",
  },
} as const;

type CardSeg = Extract<ReplySegment, { type: "card" }>;

function firstCardSegment(text: string, streaming = false): CardSeg | undefined {
  return parseReply(text, { streaming }).segments.find((s): s is CardSeg => s.type === "card");
}

function createOpenRecord(text: string, itemId = "turn-demo"): CardState | undefined {
  const seg = firstCardSegment(text, false);
  if (!seg || seg.degraded) return undefined;
  const { card, actions } = prepareCardActions(seg.card);
  return {
    card,
    actions,
    source: { itemId, cardIndex: 0, digest: seg.digest },
    status: "open",
    version: 0,
  };
}

function summarizeRecord(record: CardState | undefined, expanded: boolean): unknown {
  if (!record) return null;
  if (expanded) return record;
  return {
    status: record.status,
    version: record.version,
    source: record.source,
    ...(record.values !== undefined ? { values: record.values } : {}),
    ...(record.valuesUpdatedAt ? { valuesUpdatedAt: record.valuesUpdatedAt } : {}),
    ...(record.result ? { result: record.result } : {}),
    ...(record.feedback ? { feedback: record.feedback } : {}),
    ...(record.updatedAt ? { updatedAt: record.updatedAt } : {}),
    card: `<Card "${record.card.header?.title ?? ""}" · ${record.card.body.elements.length} elements>`,
  };
}

function parseInitialState(): { track: Track; step: JourneyStep; repair: RepairStage } {
  const q = typeof window !== "undefined" ? param("lifecycle")?.toLowerCase() : null;
  if (q === "streaming" || q === "editable" || q === "draft" || q === "submitted" || q === "frozen") {
    return { track: "journey", step: q, repair: "degraded" };
  }
  if (q === "degraded" || q === "repaired") {
    return { track: "repair", step: "editable", repair: q };
  }
  return { track: "journey", step: "editable", repair: "degraded" };
}

export function LifecycleDemo({ lang }: { lang: Lang }) {
  const c = COPY[lang];
  const preset = REPLIES[lang];
  const init = useMemo(parseInitialState, []);

  const [track, setTrack] = useState<Track>(init.track);
  const [step, setStep] = useState<JourneyStep>(init.step);
  const [record, setRecord] = useState<CardState | undefined>(() => buildJourneyRecord(init.step, lang));
  const [lastHelper, setLastHelper] = useState<string>(() => stepHelper(init.step));
  const [answerLocale, setAnswerLocale] = useState<CardAnswerLocale>(lang);
  const [actionError, setActionError] = useState<string>("");
  const [expandJson, setExpandJson] = useState(false);
  const [resetKey, setResetKey] = useState(0);

  // Repair track state
  const [repairStage, setRepairStage] = useState<RepairStage>(init.repair);
  const [repairText, setRepairText] = useState<string>(() =>
    init.repair === "repaired"
      ? preset.broken.slice(0, firstCardSegment(preset.broken)?.range[0] ?? preset.broken.length) + preset.repairedCard
      : preset.broken,
  );
  const [repairRecord, setRepairRecord] = useState<CardState | undefined>(() =>
    init.repair === "repaired" ? createOpenRecord(preset.repairedCard, "turn-repair") : undefined,
  );
  const [repairedIndices, setRepairedIndices] = useState<number[]>(() => (init.repair === "repaired" ? [0] : []));
  const [repairPromptText, setRepairPromptText] = useState<string>(() => {
    const seg = firstCardSegment(preset.broken);
    return seg ? cardRepairPrompt(seg, 0) : "";
  });
  const repairTimer = useRef(0);
  const prevLang = useRef(lang);

  useEffect(() => () => clearTimeout(repairTimer.current), []);

  useEffect(() => {
    if (prevLang.current === lang) return;
    prevLang.current = lang;
    setAnswerLocale(lang);
    setActionError("");
    setRecord(buildJourneyRecord(step, lang));
    const nextPreset = REPLIES[lang];
    const brokenSeg = firstCardSegment(nextPreset.broken);
    setRepairPromptText(brokenSeg ? cardRepairPrompt(brokenSeg, 0) : "");
    if (repairStage === "repaired") {
      const fixed =
        nextPreset.broken.slice(0, brokenSeg?.range[0] ?? nextPreset.broken.length) + nextPreset.repairedCard;
      setRepairText(fixed);
      setRepairRecord(createOpenRecord(fixed, "turn-repair"));
    } else {
      clearTimeout(repairTimer.current);
      setRepairStage("degraded");
      setRepairText(nextPreset.broken);
      setRepairRecord(undefined);
      setRepairedIndices([]);
    }
  }, [lang, step, repairStage]);

  function stepHelper(s: JourneyStep): string {
    return COPY[lang].steps.find((item) => item.id === s)?.helper ?? "cardPhase()";
  }

  function buildJourneyRecord(target: JourneyStep, l: Lang): CardState | undefined {
    const p = REPLIES[l];
    if (target === "streaming") return undefined;
    const open = createOpenRecord(p.full, "turn-lifecycle");
    if (!open) return undefined;
    if (target === "editable") return open;
    const draftRes = applyCardValues(open, open.card, {
      version: open.version,
      values: { window: p.sampleSlot, owner: p.sampleOwner, notify: true },
    });
    const draft = "record" in draftRes ? draftRes.record : open;
    if (target === "draft") return draft;
    if (target === "frozen") return freezeCard(draft, p.freezeReason);
    const submitAction = draft.actions?.find((a) => a.kind === "button" && a.actionName === "schedule");
    const submitRes = applyCardAction(draft, draft.card, {
      action: { tag: "button", action: "schedule" },
      action_id: submitAction?.id,
      button_text: submitAction?.label,
      form_value: draft.values,
      version: draft.version,
    });
    return "record" in submitRes ? submitRes.record : draft;
  }

  function jumpToStep(target: JourneyStep) {
    setActionError("");
    setStep(target);
    setLastHelper(stepHelper(target));
    setResetKey((k) => k + 1);
    if (target === "streaming") {
      setRecord(undefined);
      return;
    }
    if (target === "editable") {
      setRecord(createOpenRecord(preset.full, "turn-lifecycle"));
      return;
    }
    if (target === "draft") {
      const base = record && record.status === "open" ? record : createOpenRecord(preset.full, "turn-lifecycle");
      if (!base) return;
      const out = applyCardValues(base, base.card, {
        version: base.version,
        values: { window: preset.sampleSlot, owner: preset.sampleOwner, notify: true },
      });
      if ("record" in out) setRecord(out.record);
      return;
    }
    if (target === "submitted") {
      const base = record && record.status === "open" ? record : buildJourneyRecord("draft", lang);
      if (!base) return;
      const submitAction = base.actions?.find((a) => a.kind === "button" && a.actionName === "schedule");
      const out = applyCardAction(base, base.card, {
        action: { tag: "button", action: "schedule" },
        action_id: submitAction?.id,
        button_text: submitAction?.label,
        form_value: base.values,
        version: base.version,
      });
      if ("record" in out) setRecord(out.record);
      return;
    }
    if (target === "frozen") {
      const base = record && record.status === "open" ? record : buildJourneyRecord("draft", lang);
      if (!base) return;
      setRecord(freezeCard(base, preset.freezeReason));
    }
  }

  function handleLiveValues(delta: Record<string, unknown>, { card }: { cardIndex: number; card: Card }) {
    setActionError("");
    if (track === "journey") {
      const base = record ?? createOpenRecord(preset.full, "turn-lifecycle");
      if (!base) return;
      const out = applyCardValues(base, card, { values: delta, version: base.version });
      if ("record" in out) {
        setRecord(out.record);
        setStep("draft");
        setLastHelper("applyCardValues()");
      }
    } else {
      if (!repairRecord) return;
      const out = applyCardValues(repairRecord, card, { values: delta, version: repairRecord.version });
      if ("record" in out) setRepairRecord(out.record);
    }
  }

  function handleLiveAction(req: CardActionRequest, { card }: { cardIndex: number; card: Card }) {
    setActionError("");
    if (track === "journey") {
      const base = record ?? createOpenRecord(preset.full, "turn-lifecycle");
      if (!base) return;
      const out = applyCardAction(base, card, { ...req, version: base.version });
      if ("record" in out) {
        setRecord(out.record);
        setStep("submitted");
        setLastHelper("applyCardAction()");
        return { ok: true as const };
      }
      if ("error" in out) {
        setActionError(out.error);
        return { ok: false as const, message: out.error };
      }
      return { ok: false as const, message: "Card state changed", conflictRecord: out.conflict };
    } else {
      if (!repairRecord) return;
      const out = applyCardAction(repairRecord, card, { ...req, version: repairRecord.version });
      if ("record" in out) {
        setRepairRecord(out.record);
        return { ok: true as const };
      }
      if ("error" in out) {
        setActionError(out.error);
        return { ok: false as const, message: out.error };
      }
      return { ok: false as const, message: "Card state changed", conflictRecord: out.conflict };
    }
  }

  async function runRepair() {
    if (repairStage !== "degraded") return;
    setActionError("");
    setRepairStage("holding");
    const sourceText = preset.broken;
    const rewritten = preset.repairedCard;
    const result = await repairReply(sourceText, async (prompt) => {
      setRepairPromptText(prompt);
      await new Promise<void>((resolve) => {
        repairTimer.current = window.setTimeout(resolve, 600);
      });
      return rewritten;
    });
    setRepairText(result.reply);
    setRepairedIndices(result.repaired);
    setRepairRecord(createOpenRecord(result.reply, "turn-repair"));
    setRepairStage("repaired");
  }

  function resetRepair() {
    clearTimeout(repairTimer.current);
    setActionError("");
    setRepairStage("degraded");
    setRepairText(preset.broken);
    setRepairRecord(undefined);
    setRepairedIndices([]);
    const seg = firstCardSegment(preset.broken);
    setRepairPromptText(seg ? cardRepairPrompt(seg, 0) : "");
  }

  // Derive active text, parsed segment, digest-keyed records, and real cardPhase
  const activeStreaming = track === "journey" && step === "streaming";
  const activeText =
    track === "journey"
      ? activeStreaming
        ? preset.full.slice(0, preset.streamCutoff)
        : preset.full
      : repairText;
  const activeHoldCards = track === "repair" && repairStage === "holding" ? [0] : undefined;
  const parsed = useMemo(() => parseReply(activeText, { streaming: activeStreaming }), [activeText, activeStreaming]);
  const activeSegment = parsed.segments.find((s): s is CardSeg => s.type === "card");
  const activeRecord = track === "journey" ? record : repairRecord;
  const recordsByDigest = useMemo(() => {
    if (!activeRecord?.source?.digest) return undefined;
    return { [activeRecord.source.digest]: activeRecord };
  }, [activeRecord]);

  const phase: CardPhase = cardPhase(activeSegment, activeRecord, {
    streaming: activeStreaming,
    holdCards: activeHoldCards,
    cardIndex: 0,
  });

  const answerText = useMemo(() => {
    if (phase !== "submitted" || !activeRecord) return "";
    return cardAnswerText(activeRecord.card, activeRecord, { locale: answerLocale });
  }, [phase, activeRecord, answerLocale]);

  const journeyOrder: JourneyStep[] = ["streaming", "editable", "draft", "submitted", "frozen"];
  const nextJourneyStep = journeyOrder[(journeyOrder.indexOf(step) + 1) % journeyOrder.length];
  const currentStepMeta = c.steps.find((item) => item.id === step)!;

  const activeHelperName =
    track === "journey"
      ? lastHelper
      : repairStage === "degraded"
        ? "parseReply() → segment.degraded"
        : repairStage === "holding"
          ? "repairReply() + holdCards={[0]}"
          : repairRecord?.status === "done"
            ? "applyCardAction()"
            : "repairReply() → repairedCardSource()";

  const activeNote = track === "journey" ? currentStepMeta.note : c.repairNotes[repairStage];

  return (
    <section className="d-section d-lifecycle" id="lifecycle">
      <header className="d-lc-head">
        <div>
          <h2>{c.title}</h2>
          <p className="d-lc-lede">{c.lede}</p>
        </div>
        <div className="d-palettes d-lc-tracks" role="tablist" aria-label={c.title}>
          <button
            type="button"
            role="tab"
            aria-selected={track === "journey"}
            aria-pressed={track === "journey"}
            onClick={() => {
              setTrack("journey");
              setActionError("");
            }}
          >
            {c.tracks.journey}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={track === "repair"}
            aria-pressed={track === "repair"}
            onClick={() => {
              setTrack("repair");
              setActionError("");
            }}
          >
            {c.tracks.repair}
          </button>
        </div>
      </header>

      {track === "journey" ? (
        <div className="d-lc-bar">
          <div className="d-lc-steps" role="group" aria-label={c.tracks.journey}>
            {c.steps.map((item) => (
              <button
                key={item.id}
                type="button"
                className="d-lc-step"
                aria-pressed={step === item.id}
                onClick={() => jumpToStep(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="d-lc-actions">
            <button type="button" className="d-lc-btn-primary" onClick={() => jumpToStep(nextJourneyStep)}>
              {c.nextStep} →
            </button>
            <button type="button" className="d-lc-btn-ghost" onClick={() => jumpToStep("streaming")}>
              {c.reset}
            </button>
          </div>
        </div>
      ) : (
        <div className="d-lc-bar">
          <div className="d-lc-actions">
            <button
              type="button"
              className="d-lc-btn-primary"
              disabled={repairStage !== "degraded"}
              onClick={runRepair}
            >
              {repairStage === "holding" ? c.repairing : c.repairBtn}
            </button>
            <button type="button" className="d-lc-btn-ghost" onClick={resetRepair}>
              {c.repairReset}
            </button>
          </div>
          <div className="d-lc-repair-meta">
            <span><code>{c.holdLabel}</code>: {activeHoldCards ? "[0]" : "[]"}</span>
            <span><code>{c.repairedLabel}</code>: [{repairedIndices.join(", ")}]</span>
            <span><code>{c.issuesLabel}</code>: {parsed.issues.length}</span>
          </div>
        </div>
      )}

      <p className="d-lc-note">{activeNote}</p>

      <div className="d-lc-grid">
        <div className="d-lc-stage" id="lifecycle-preview">
          <div className="d-reply" aria-busy={activeStreaming || repairStage === "holding"}>
            <InlineCardMessage
              key={`${lang}-${track}-${track === "journey" ? resetKey : repairStage}`}
              text={activeText}
              streaming={activeStreaming}
              holdCards={activeHoldCards}
              records={recordsByDigest}
              messages={lang === "zh" ? ZH_CARD_MESSAGES : undefined}
              onValuesChange={handleLiveValues}
              onAction={handleLiveAction}
              renderText={(t) => <DemoMarkdown className="d-text" text={t} />}
              renderMarkdown={({ text: t, className, inline }) => (
                <DemoMarkdown className={className} text={t} inline={inline} />
              )}
            />
          </div>
          {actionError && (
            <p className="d-lc-error" role="alert">
              {c.errorPrefix}: {actionError}
            </p>
          )}
        </div>

        <aside className="d-lc-inspector" aria-label={c.recordTitle}>
          <div className="d-lc-status-row">
            <div className="d-lc-kv">
              <span className="d-lc-k">{c.phaseLabel}</span>
              <code className="d-lc-phase" data-phase={phase}>
                &quot;{phase}&quot;
              </code>
            </div>
            <div className="d-lc-kv">
              <span className="d-lc-k">{c.helperLabel}</span>
              <code className="d-lc-helper">{activeHelperName}</code>
            </div>
          </div>

          {phase === "submitted" && answerText && (
            <div className="d-lc-answer">
              <div className="d-lc-box-head">
                <span>
                  {c.answerTitle} · <code>cardAnswerText</code>
                </span>
                <div className="d-lang" role="group" aria-label="cardAnswerText locale">
                  <button
                    type="button"
                    aria-pressed={answerLocale === "zh"}
                    onClick={() => setAnswerLocale("zh")}
                  >
                    zh
                  </button>
                  <span aria-hidden="true">/</span>
                  <button
                    type="button"
                    aria-pressed={answerLocale === "en"}
                    onClick={() => setAnswerLocale("en")}
                  >
                    en
                  </button>
                </div>
              </div>
              <pre className="d-lc-answer-text">{answerText}</pre>
            </div>
          )}

          {track === "repair" && repairPromptText && (
            <details className="d-lc-prompt-box" open={repairStage === "degraded"}>
              <summary>{c.repairPromptLabel}</summary>
              <pre>{repairPromptText}</pre>
            </details>
          )}

          <div className="d-lc-json-box">
            <div className="d-lc-box-head">
              <span>{c.recordTitle}</span>
              {activeRecord && (
                <button
                  type="button"
                  className="d-lc-toggle"
                  onClick={() => setExpandJson((v) => !v)}
                >
                  {expandJson ? c.compactCard : c.expandCard}
                </button>
              )}
            </div>
            <pre className="d-lc-json">
              <code>
                {activeRecord
                  ? JSON.stringify(summarizeRecord(activeRecord, expandJson), null, 2)
                  : phase === "degraded"
                    ? c.noRecordDegraded
                    : c.noRecord}
              </code>
            </pre>
          </div>
        </aside>
      </div>
    </section>
  );
}
