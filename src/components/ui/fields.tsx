import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

/** Numeric input that edits a draft locally and commits on Enter/blur (one undo step). */
export function NumberField({
  label,
  value,
  onCommit,
  step = 1,
  suffix,
}: {
  label: string;
  value: number;
  onCommit: (v: number) => void;
  step?: number;
  suffix?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? String(Math.round(value * 100) / 100);
  const commit = () => {
    if (draft !== null) {
      const v = Number(draft);
      if (Number.isFinite(v) && v !== value) onCommit(v);
    }
    setDraft(null);
  };
  return (
    <label className="flex items-center gap-1 rounded-md border border-white/10 bg-black/25 px-1.5 focus-within:border-[#1ed760]">
      <span className="w-3 text-[10px] font-semibold text-neutral-500">{label}</span>
      <input
        className="w-full min-w-0 bg-transparent py-1 text-xs tabular-nums outline-none"
        inputMode="decimal"
        value={shown}
        step={step}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            setDraft(null);
            e.currentTarget.blur();
          }
        }}
      />
      {suffix && <span className="text-[10px] text-neutral-500">{suffix}</span>}
    </label>
  );
}

/** Colour input: streams transient updates while the picker is open, commits on the native `change`. */
export function ColorField({ value, onChange, onCommit, title }: { value: string; onChange: (v: string) => void; onCommit: () => void; title: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const commitRef = useRef(onCommit);
  useEffect(() => {
    commitRef.current = onCommit;
  }, [onCommit]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fire = () => commitRef.current();
    el.addEventListener('change', fire);
    return () => el.removeEventListener('change', fire);
  }, []);
  return (
    <input
      ref={ref}
      type="color"
      title={title}
      aria-label={title}
      className="h-7 w-9 shrink-0 cursor-pointer rounded border border-white/10 bg-transparent p-0.5"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-2 py-0.5 text-xs text-neutral-300" title={hint}>
      {label}
      <span className="relative inline-flex">
        <input id={id} type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-4 w-7 rounded-full bg-white/15 transition peer-checked:bg-[#1ed760] peer-focus-visible:ring-2 peer-focus-visible:ring-[#1ed760]/60" />
        <span className="absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-white transition peer-checked:translate-x-3" />
      </span>
    </label>
  );
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="space-y-2.5 border-b border-white/5 p-3">
      <div className="flex h-6 items-center justify-between">
        <span className="label">{title}</span>
        {action}
      </div>
      {children}
    </section>
  );
}
