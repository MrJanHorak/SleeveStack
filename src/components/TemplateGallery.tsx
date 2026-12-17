/**
 * Template gallery: full design templates (replace text/shapes, keep photos + drawings, carry the
 * title over) and plain photo layouts (only move photos). Both are one undo step.
 */
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useEditor } from '../state/editorContext';
import { LAYOUTS, layoutSlots, type LayoutId } from '../utils/layouts';
import { TEMPLATE_CATEGORIES, TEMPLATES, buildTemplate, type Template, type TemplateCategory } from '../utils/templates';
import { fittedHeight } from '../utils/textLayout';
import { TemplatePreview } from './TemplatePreview';

export function LayoutIcon({ id, className = 'h-5 w-5' }: { id: LayoutId; className?: string }) {
  return (
    <svg viewBox="0 0 1080 1080" className={`${className} shrink-0 rounded-sm bg-white/5`} aria-hidden>
      {layoutSlots(id).map((s, i) => (
        <rect
          key={i}
          x={s.x - s.width / 2}
          y={s.y - s.height / 2}
          width={s.width}
          height={s.height}
          transform={`rotate(${s.rotation} ${s.x} ${s.y})`}
          fill="rgba(30,215,96,0.12)"
          stroke="#1ed760"
          strokeWidth={36}
        />
      ))}
    </svg>
  );
}

function TemplateCard({ t, onPick }: { t: Template; onPick: (t: Template) => void }) {
  return (
    <button
      className="group rounded-lg border border-white/10 bg-black/20 p-2 text-left transition hover:-translate-y-0.5 hover:border-[#1ed760]/60 focus-visible:border-[#1ed760]"
      onClick={() => onPick(t)}
    >
      <TemplatePreview template={t} className="block aspect-square w-full rounded-md shadow-[0_6px_18px_rgba(0,0,0,0.35)]" />
      <span className="mt-2 block text-[13px] font-semibold text-neutral-100">{t.label}</span>
      <span className="block text-[11px] leading-snug text-neutral-500">
        {t.description}
        {t.slots.length > 0 && ` · ${t.slots.length} photo${t.slots.length === 1 ? '' : 's'}`}
      </span>
    </button>
  );
}

const GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4';

export function TemplateGallery({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useEditor();
  const [category, setCategory] = useState<TemplateCategory | 'all'>('all');
  const photoCount = state.doc.layers.filter((l) => l.type === 'image').length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const applyTemplate = (t: Template) => {
    const built = buildTemplate(t, state.doc, fittedHeight);
    dispatch({ type: 'applyTemplate', layout: t.slots.length ? t.id : null, canvas: built.canvas, layers: built.layers });
    onClose();
  };
  const applyLayout = (id: LayoutId | null) => {
    dispatch({ type: 'applyLayout', layout: id });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-6" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label="Templates"
        className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col rounded-xl border border-white/10 bg-[#1A1D21] shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/5 p-4">
          <div>
            <h2 className="text-base font-semibold">Templates</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-neutral-400">
              {photoCount
                ? `Your ${photoCount === 1 ? 'photo fills' : `${photoCount} photos fill`} the frames (extra photos are hidden, not deleted) and your title carries over. Everything stays editable — undo anytime.`
                : 'Pick a starting design, then add photos — they drop straight into the frames. Everything stays editable.'}
            </p>
          </div>
          <button className="icon-btn" title="Close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto p-4">
          <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Template categories">
            {[{ id: 'all' as const, label: `All ${TEMPLATES.length}` }, ...TEMPLATE_CATEGORIES].map((c) => (
              <button
                key={c.id}
                role="tab"
                aria-selected={category === c.id}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${category === c.id ? 'bg-[#1ed760] text-black' : 'bg-white/5 text-neutral-300 hover:bg-white/10'}`}
                onClick={() => setCategory(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
          {(category === 'all' ? TEMPLATE_CATEGORIES : TEMPLATE_CATEGORIES.filter((c) => c.id === category)).map((c) => (
            <section key={c.id} className="mb-5">
              {category === 'all' && <p className="label mb-2">{c.label}</p>}
              <div className={GRID}>
                {TEMPLATES.filter((t) => t.category === c.id).map((t) => (
                  <TemplateCard key={t.id} t={t} onPick={applyTemplate} />
                ))}
              </div>
            </section>
          ))}

          <p className="label mt-2 mb-1">Photo layouts</p>
          <p className="mb-2 text-[11px] text-neutral-500">Only arranges your photos; text, shapes and colours stay as they are.</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {LAYOUTS.map((l) => (
              <button
                key={l.id}
                className={`flex flex-col items-center gap-1.5 rounded-lg border p-2 text-[11px] transition hover:border-[#1ed760]/60 ${state.view.layout === l.id ? 'border-[#1ed760]/70' : 'border-white/10'}`}
                onClick={() => applyLayout(l.id)}
              >
                <LayoutIcon id={l.id} className="h-12 w-12" />
                {l.label}
              </button>
            ))}
            <button className="flex flex-col items-center gap-1.5 rounded-lg border border-white/10 p-2 text-[11px] transition hover:border-[#1ed760]/60" onClick={() => applyLayout(null)}>
              <span className="h-12 w-12 rounded-sm border border-dashed border-white/25" />
              Freeform
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
