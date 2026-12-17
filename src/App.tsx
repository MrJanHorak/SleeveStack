import type Konva from 'konva';
import { Eye, ImageDown, Info, Layers, Palette, SlidersHorizontal, X, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { CanvasStage } from './components/CanvasStage';
import { ExportDialog } from './components/ExportDialog';
import { Inspector } from './components/Inspector';
import { LeftPanel } from './components/LeftPanel';
import { HelpDialog } from './components/HelpDialog';
import { SpotifyPreviewRail } from './components/SpotifyPreviewRail';
import { StartScreen } from './components/StartScreen';
import { TemplateGallery } from './components/TemplateGallery';
import { useSavedTemplates } from './hooks/useSavedTemplates';
import { Toolbar } from './components/Toolbar';
import { useImageImport } from './hooks/useImageImport';
import { isTypingTarget, useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useLocalPersistence } from './hooks/useLocalPersistence';
import { assetCache } from './state/assetCache';
import { EditorContext, useEditor } from './state/editorContext';
import { createInitialState, editorReducer, referencedAssetIds } from './state/editorStore';
import { imageFilesFrom } from './utils/imageLoader';
import { BUNDLE_EXT } from './utils/projectBundle';
import { sampleFiles } from './utils/sampleArt';
import { buildTemplate, templateById } from './utils/templates';
import { fittedHeight } from './utils/textLayout';

const COMPACT_QUERY = '(max-width: 899px)';

/** Below 900px the editor switches to the phone layout: canvas first, panels in bottom sheets. */
function useCompactLayout(): boolean {
  const [compact, setCompact] = useState(() => window.matchMedia(COMPACT_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(COMPACT_QUERY);
    const on = () => setCompact(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return compact;
}

type SheetTab = 'layers' | 'edit' | 'canvas' | 'preview';
const SHEET_TABS: { id: SheetTab; label: string; icon: LucideIcon }[] = [
  { id: 'layers', label: 'Layers', icon: Layers },
  { id: 'edit', label: 'Edit', icon: SlidersHorizontal },
  { id: 'canvas', label: 'Canvas', icon: Palette },
  { id: 'preview', label: 'Preview', icon: Eye },
];

function Workspace() {
  const { state } = useEditor();
  const stageRef = useRef<Konva.Stage>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const { importFiles, busy, errors, clearErrors } = useImageImport();
  const persistence = useLocalPersistence();
  const compact = useCompactLayout();
  const [sheet, setSheet] = useState<SheetTab | null>('layers');
  const [galleryOpen, setGalleryOpen] = useState(false);
  const savedTemplates = useSavedTemplates();
  const [helpOpen, setHelpOpen] = useState(false);
  const { dispatch } = useEditor();
  useKeyboardShortcuts();

  // "?" opens help (ignored while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '?' && !isTypingTarget(e.target)) setHelpOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /** Sample cover: apply a template, then generated photos drop into its frames. */
  const trySample = async () => {
    const t = templateById('polaroid-trio');
    if (!t) return;
    const built = buildTemplate(t, state.doc, fittedHeight);
    dispatch({ type: 'applyTemplate', layout: t.id, canvas: built.canvas, layers: built.layers });
    await importFiles(await sampleFiles());
  };
  const showStart = state.doc.layers.length === 0 && persistence.status !== 'restoring';
  const startScreen = showStart && (
    <StartScreen onImportFiles={(f) => void importFiles(f)} onOpenTemplates={() => setGalleryOpen(true)} onOpenHelp={() => setHelpOpen(true)} onTrySample={trySample} />
  );

  // Crop and draw mode keep their Done/Cancel controls in the Edit sheet: open it for them.
  const modeId = state.cropId ?? state.drawId;
  const [prevModeId, setPrevModeId] = useState(modeId);
  if (modeId !== prevModeId) {
    setPrevModeId(modeId);
    if (modeId && compact) setSheet('edit');
  }

  // Free decoded bitmaps / object URLs no longer reachable from the doc or undo history.
  useEffect(() => {
    assetCache.retainOnly(referencedAssetIds(state));
  }, [state]);

  // Clipboard paste of images (Ctrl/Cmd+V).
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const files = imageFilesFrom(e.clipboardData);
      if (files.length) {
        e.preventDefault();
        void importFiles(files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [importFiles]);

  return (
    <div
      className="flex h-full flex-col"
      onDragOver={(e) => {
        if (![...e.dataTransfer.types].includes('Files')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const backup = [...e.dataTransfer.files].find((f) => f.name.toLowerCase().endsWith(BUNDLE_EXT));
        if (backup) void persistence.importBackup(backup, savedTemplates.merge);
        else void importFiles(imageFilesFrom(e.dataTransfer));
      }}
    >
      <Toolbar
        compact={compact}
        onExport={() => setExportOpen(true)}
        saveStatus={persistence.status}
        savedAt={persistence.savedAt}
        savedTemplateCount={savedTemplates.saved.length}
        onExportBackup={(withTemplates) => void persistence.exportBackup(withTemplates ? savedTemplates.saved : [])}
        onImportBackup={(f) => void persistence.importBackup(f, savedTemplates.merge)}
        onClearLocalData={() => void persistence.clearAll().then(savedTemplates.reload)}
        onOpenTemplates={() => setGalleryOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
      />
      {compact ? (
        <>
          <main className="relative flex min-h-0 flex-1 flex-col bg-[#0d0f11]">
            <CanvasStage stageRef={stageRef} />
            {startScreen}
          </main>
          {sheet && (
            <section className="panel h-[44dvh] shrink-0 overflow-y-auto overscroll-contain border-t" aria-label={SHEET_TABS.find((t) => t.id === sheet)?.label}>
              {sheet === 'layers' && <LeftPanel embedded onImportFiles={(f) => void importFiles(f)} importing={busy} />}
              {sheet === 'edit' && <Inspector part="layer" />}
              {sheet === 'canvas' && <Inspector part="canvas" />}
              {sheet === 'preview' && <SpotifyPreviewRail embedded stageRef={stageRef} />}
            </section>
          )}
          <nav className="panel grid shrink-0 grid-cols-4 border-t pb-[env(safe-area-inset-bottom)]" aria-label="Panels">
            {SHEET_TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                aria-pressed={sheet === id}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${sheet === id ? 'text-[#1ed760]' : 'text-neutral-400'}`}
                onClick={() => setSheet((s) => (s === id ? null : id))}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}
          </nav>
        </>
      ) : (
        <div className="flex min-h-0 flex-1">
          <LeftPanel onImportFiles={(f) => void importFiles(f)} importing={busy} />
          <main className="relative flex min-w-0 flex-1 flex-col bg-[#0d0f11]">
            <CanvasStage stageRef={stageRef} />
            {startScreen}
          </main>
          <aside className="panel flex w-[344px] shrink-0 flex-col border-l">
            <div className="min-h-0 flex-1 overflow-y-auto">
              <Inspector />
            </div>
            <SpotifyPreviewRail stageRef={stageRef} />
          </aside>
        </div>
      )}

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-40 grid place-items-center bg-[#1ed760]/10 ring-4 ring-inset ring-[#1ed760]/60">
          <div className="flex items-center gap-3 rounded-xl bg-[#1A1D21] px-5 py-3 text-sm shadow-2xl">
            <ImageDown size={18} className="text-[#1ed760]" /> Drop images to add layers
          </div>
        </div>
      )}

      {errors.length > 0 && (
        <div className="fixed bottom-4 left-1/2 z-50 w-[min(32rem,90vw)] max-[899px]:bottom-20 -translate-x-1/2 rounded-lg border border-red-500/30 bg-[#2a1416] p-3 text-xs text-red-200 shadow-xl">
          <div className="flex items-start gap-2">
            <ul className="flex-1 space-y-1">
              {errors.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
            <button className="icon-btn h-6 w-6" onClick={clearErrors} title="Dismiss">
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {persistence.message && (
        <div className="fixed bottom-4 left-1/2 z-50 w-[min(32rem,90vw)] max-[899px]:bottom-20 -translate-x-1/2 rounded-lg border border-white/10 bg-[#1A1D21] p-3 text-xs text-neutral-200 shadow-xl" role="status">
          <div className="flex items-start gap-2">
            <Info size={14} className="mt-0.5 shrink-0 text-[#1ed760]" />
            <p className="flex-1">{persistence.message}</p>
            <button className="icon-btn h-6 w-6" onClick={persistence.clearMessage} title="Dismiss">
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {galleryOpen && <TemplateGallery
          onClose={() => setGalleryOpen(false)}
          saved={savedTemplates}
          onExportTemplates={() => void persistence.exportTemplates(savedTemplates.saved)}
          onImportTemplates={(f) => void persistence.importBackup(f, savedTemplates.merge, true)}
        />}
      {helpOpen && <HelpDialog touch={window.matchMedia('(pointer: coarse)').matches} onClose={() => setHelpOpen(false)} onOpenTemplates={() => setGalleryOpen(true)} />}
      {exportOpen && <ExportDialog stageRef={stageRef} projectName={state.doc.name} onClose={() => setExportOpen(false)} />}
    </div>
  );
}

export function App() {
  const [state, dispatch] = useReducer(editorReducer, undefined, () => createInitialState());
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return (
    <EditorContext.Provider value={value}>
      <Workspace />
    </EditorContext.Provider>
  );
}
