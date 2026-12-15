import { useRef, useState, useId, type ReactNode } from "react";
import { useBeforePaint, useMotion } from "./theme.js";
import { CardIcon } from "./icons.js";

function usePresence(open: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(open);
  const { interactions, speed } = useMotion();
  useBeforePaint(() => {
    if (open) return setMounted(true);
    if (!mounted) return;
    const el = ref.current;
    // Read the transition after CSS token resolution, including host --siu-t-mid.
    const duration = el && interactions.enabled ? getComputedStyle(el).transitionDuration.split(",")[0] : "0s";
    const ms = parseFloat(duration) * (duration.endsWith("ms") ? 1 : 1000);
    if (!(ms > 0)) return setMounted(false);
    const timer = setTimeout(() => setMounted(false), ms);
    return () => clearTimeout(timer);
  }, [open, mounted, speed, interactions.enabled, interactions.duration]);
  return { ref, present: open || mounted };
}

/** Expandable disclosure panel used for `<details>` inside cards. */
export function CardDisclosure({
  label,
  count,
  open,
  onToggle,
  children,
  className = "",
  disabled = false,
  keepMounted = false,
}: {
  label: ReactNode;
  count?: ReactNode;
  open: boolean;
  onToggle: () => void;
  children?: ReactNode | (() => ReactNode);
  className?: string;
  disabled?: boolean;
  keepMounted?: boolean;
}) {
  const id = useId();
  const { ref, present } = usePresence(open);
  const mounted = keepMounted || present;

  return (
    <div className={`disclosure${open ? " open" : ""}${className ? ` ${className}` : ""}`}>
      <button
        type="button"
        className="disclosure-row"
        aria-expanded={open}
        aria-controls={id}
        disabled={disabled}
        onClick={onToggle}
      >
        <span className="disclosure-label">{label}</span>
        <span className="disclosure-end">
          {count !== undefined ? <span className="disclosure-count">{count}</span> : null}
          <CardIcon name="down" size={14} className="disclosure-arrow" />
        </span>
      </button>
      {children !== undefined ? (
        <div ref={ref} id={id} className={`expand${open ? " open" : ""}`} inert={!open}>
          {mounted ? <div>{typeof children === "function" ? children() : children}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
