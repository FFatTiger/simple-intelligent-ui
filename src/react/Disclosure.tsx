import { useEffect, useState, useId, type ReactNode } from "react";
import { CardIcon } from "./icons.js";

function usePresence(open: boolean, ms: number): boolean {
  const [mounted, setMounted] = useState(open);
  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    const timer = setTimeout(() => setMounted(false), ms);
    return () => clearTimeout(timer);
  }, [open, ms]);
  return open || mounted;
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
  const present = usePresence(open, 180);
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
        <div id={id} className={`expand${open ? " open" : ""}`} inert={!open}>
          {mounted ? <div>{typeof children === "function" ? children() : children}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
