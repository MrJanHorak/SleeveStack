/**
 * Template gallery: full design templates (replace text/shapes, keep photos + drawings, carry the
 * title over) and plain photo layouts (only move photos). Both are one undo step.
 */
import { BookmarkPlus, Check, Download, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { SavedTemplatesApi } from '../hooks/useSavedTemplates';
import { useEditor } from '../state/editorContext';
import { BUNDLE_EXT } from '../utils/projectBundle';
import { LAYOUTS, layoutSlots, type LayoutId } from '../utils/layouts';
import { keptLayerCount, MAX_LABEL } from '../utils/savedTemplates';
import { TEMPLATE_CATEGORIES, TEMPLATES, buildTemplate, type Template, type TemplateCategory, type UserTemplateId } from '../utils/templates';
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

/** A saved template card with a delete button (asks once before deleting). */
function SavedCard({ t, onPick, onDelete }: { t: Template; onPick: (t: Template) => void; onDelete: (id: UserTemplateId) => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="relative">
      <TemplateCard t={t} onPick={onPick} />
      {confirming ? (
        <div className="absolute inset-x-2 top-2 flex items-center justify-between gap-1 rounded-md bg-black/85 p-1.5 text-[11px] text-white backdrop-blur">
          <span className="pl-1">Delete?</span>
          <span className="flex gap-1">
            <button className="rounded bg-red-500 px-2 py-0.5 font-semibold" onClick={() => onDelete(t.id as UserTemplateId)}>
              Delete
            </button>
            <button className="rounded bg-white/15 px-2 py-0.5" onClick={() => setConfirming(false)}>
              Keep
            </button>
          </span>
        </div>
      ) : (
        <button
          className="absolute top-3 right-3 grid h-7 w-7 place-items-center rounded-md bg-black/60 text-neutral-200 opacity-80 backdrop-blur transition hover:bg-red-500 hover:text-white hover:opacity-100"
          title={`Delete “${t.label}”`}
          onClick={() => setConfirming(true)}
        >
          <Trash2 size={13} />
        </button>
      )}
    </div>
  );
}

/** "Save current design" card: names and stores the current design as a template. */
function SaveCard({ api, open, setOpen }: { api: SavedTemplatesApi; open: boolean; setOpen: (v: boolean) => void }) {
  const { state } = useEditor();
  const { photos, other } = keptLayerCount(state.doc);
  const empty = photos + other === 0;
  const [label, setLabel] = useState(() => (state.doc.name && state.doc.name !== 'Untitled cover' ? `${state.doc.name} style` : 'My style'));
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    void api.save(state.doc, label).then((t) => {
      setBusy(false);
      if (t) {
        setDone(t.label);
        setOpen(false);
      }
    });
  };

  if (!open) {
    return (
      <button
        className="flex aspect-[4/5] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 p-3 text-center text-neutral-300 transition hover:border-[#1ed760]/70 hover:text-white disabled:opacity-40"
        disabled={empty || api.full}
        onClick={() => {
          setDone(null);
          setOpen(true);
        }}
      >
        <span className="grid h-10 w-10 place-items-center rounded-full bg-[#1ed760]/15 text-[#1ed760]">{done ? <Check size={18} /> : <BookmarkPlus size={18} />}</span>
        <span className="text-[13px] font-semibold">{done ? `Saved \u201c${done}\u201d` : 'Save current design'}</span>
        <span className="text-[11px] leading-snug text-neutral-500">
          {empty ? 'Design something first.' : api.full ? 'Template limit reached \u2014 delete one first.' : 'Keep this style for your next playlists.'}
        </span>
      </button>
    );
  }
  return (
    <form className="flex aspect-[4/5] flex-col justify-center gap-2 rounded-lg border border-[#1ed760]/60 bg-[#1ed760]/[0.06] p-3" onSubmit={submit}>
      <label className="text-[11px] font-semibold text-neutral-300" htmlFor="save-template-name">
        Template name
      </label>
      <input
        id="save-template-name"
        autoFocus
        maxLength={MAX_LABEL}
        className="rounded-md border border-white/15 bg-black/30 px-2 py-1.5 text-sm text-white outline-none focus:border-[#1ed760]"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            setOpen(false);
          }
        }}
      />
      <p className="text-[11px] leading-snug text-neutral-400">
        Keeps the background, mood, text, shapes and drawings.{' '}
        {photos ? `Your ${photos === 1 ? 'photo becomes a frame' : `${photos} photos become frames`} for new photos.` : 'No photo frames.'}
      </p>
      <div className="flex gap-1.5">
        <button type="submit" className="btn-primary flex-1 justify-center py-1.5 text-xs" disabled={busy || !label.trim()}>
          Save
        </button>
        <button type="button" className="btn justify-center py-1.5 text-xs" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function TemplateGallery({
  onClose,
  saved,
  onExportTemplates,
  onImportTemplates,
}: {
  onClose: () => void;
  saved: SavedTemplatesApi;
  /** Download every saved template as a small templates-only .sleeve file. */
  onExportTemplates: () => void;
  /** Add the templates from a .sleeve file (never changes the current design). */
  onImportTemplates: (file: File) => void;
}) {
  const importRef = useRef<HTMLInputElement>(null);
  const { state, dispatch } = useEditor();
  const [category, setCategory] = useState<TemplateCategory | 'all'>('all');
  const [saving, setSaving] = useState(false);
  const mine = saved.templates;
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
          <div className="flex shrink-0 items-center gap-1">
            <button
              className="btn px-2.5 py-1 text-xs"
              title="Save the current design as your own template"
              onClick={() => {
                setCategory('mine');
                setSaving(true);
              }}
            >
              <BookmarkPlus size={14} /> <span className="hidden sm:inline">Save as template</span>
            </button>
            <button className="icon-btn" title="Close" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>
        <div className="min-h-0 overflow-y-auto p-4">
          <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Template categories">
            {[{ id: 'all' as const, label: `All ${TEMPLATES.length + mine.length}` }, { id: 'mine' as const, label: `My templates${mine.length ? ` ${mine.length}` : ''}` }, ...TEMPLATE_CATEGORIES].map((c) => (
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
          {saved.error && <p className="mb-3 rounded-md bg-red-500/15 px-3 py-2 text-xs text-red-200">{saved.error}</p>}
          {category === 'mine' && (
            <section className="mb-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <p className="mr-auto text-[11px] text-neutral-500">Kept in this browser. Move them with a {BUNDLE_EXT} file; “Clear local data” removes them.</p>
                <button className="btn px-2.5 py-1 text-xs" title="Add templates from a .sleeve file (your current design is not changed)" onClick={() => importRef.current?.click()}>
                  <Upload size={13} /> Import
                </button>
                <button className="btn px-2.5 py-1 text-xs" disabled={!mine.length} title="Download your templates as a small .sleeve file (no photos)" onClick={onExportTemplates}>
                  <Download size={13} /> Export all
                </button>
                <input
                  ref={importRef}
                  type="file"
                  hidden
                  accept={`${BUNDLE_EXT},.zip,application/zip`}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onImportTemplates(f);
                    e.target.value = '';
                  }}
                />
              </div>
              <div className={GRID}>
                <SaveCard api={saved} open={saving} setOpen={setSaving} />
                {mine.map((t) => (
                  <SavedCard key={t.id} t={t} onPick={applyTemplate} onDelete={(id) => void saved.remove(id)} />
                ))}
              </div>
            </section>
          )}
          {category === 'all' && mine.length > 0 && (
            <section className="mb-5">
              <p className="label mb-2">My templates</p>
              <div className={GRID}>
                {mine.map((t) => (
                  <SavedCard key={t.id} t={t} onPick={applyTemplate} onDelete={(id) => void saved.remove(id)} />
                ))}
              </div>
            </section>
          )}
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
