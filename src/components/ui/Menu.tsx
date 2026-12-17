import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Minimal accessible dropdown: closes on outside click, Escape, or item selection. */
export function Menu({ label, title, children, align = 'left' }: { label: ReactNode; title: string; children: (close: () => void) => ReactNode; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button className="btn" title={title} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {label}
      </button>
      {open && (
        <div role="menu" className={`absolute top-full z-40 mt-1 min-w-52 rounded-lg border border-white/10 bg-[#1A1D21] p-1 shadow-2xl ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ onSelect, children, danger, hint }: { onSelect: () => void; children: ReactNode; danger?: boolean; hint?: string }) {
  return (
    <button
      role="menuitem"
      className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] hover:bg-white/8 ${danger ? 'text-red-300 hover:bg-red-500/15' : 'text-neutral-200'}`}
      onClick={onSelect}
    >
      {children}
      {hint && <span className="ml-auto text-[11px] text-neutral-500">{hint}</span>}
    </button>
  );
}

export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onMouseDown={onCancel}>
      <div role="alertdialog" aria-label={title} className="w-full max-w-sm rounded-xl border border-white/10 bg-[#1A1D21] p-5 shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <h2 className="mb-2 text-base font-semibold">{title}</h2>
        <div className="mb-5 text-sm leading-relaxed text-neutral-400">{body}</div>
        <div className="flex justify-end gap-2">
          <button className="btn" onClick={onCancel} autoFocus>
            Cancel
          </button>
          <button className={danger ? 'btn !border-red-500/40 !bg-red-500/20 !text-red-200' : 'btn-primary'} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
