import type Konva from 'konva';
import { ImageDown, Info, MonitorSmartphone, X } from 'lucide-react';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { CanvasStage } from './components/CanvasStage';
import { ExportDialog } from './components/ExportDialog';
import { Inspector } from './components/Inspector';
import { LeftPanel } from './components/LeftPanel';
import { SpotifyPreviewRail } from './components/SpotifyPreviewRail';
import { Toolbar } from './components/Toolbar';
import { useImageImport } from './hooks/useImageImport';
import { isTypingTarget, useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useLocalPersistence } from './hooks/useLocalPersistence';
import { assetCache } from './state/assetCache';
import { EditorContext, useEditor } from './state/editorContext';
import { createInitialState, editorReducer, referencedAssetIds } from './state/editorStore';
import { imageFilesFrom } from './utils/imageLoader';
import { BUNDLE_EXT } from './utils/projectBundle';

const NARROW_QUERY = '(max-width: 899px)';

/** Desktop-first editor: on narrow screens, explain instead of rendering a cramped UI. */
function useNarrowScreen(): boolean {
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(NARROW_QUERY);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return narrow;
}

function MobileNotice({ onContinue }: { onContinue: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#111315] p-6 text-center">
      <div className="max-w-sm">
        <MonitorSmartphone size={36} className="mx-auto mb-4 text-[#1ed760]" />
        <h1 className="mb-2 text-lg font-semibold">SleeveStack works best on a laptop or desktop</h1>
        <p className="mb-6 text-sm leading-relaxed text-neutral-400">
          Layering, cropping and precise resizing need a wider screen and a pointer. Open this page on a larger screen, or widen the window.
        </p>
        <button className="btn" onClick={onContinue}>
          Continue anyway
        </button>
      </div>
    </div>
  );
}

function Workspace() {
  const { state } = useEditor();
  const stageRef = useRef<Konva.Stage>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const { importFiles, busy, errors, clearErrors } = useImageImport();
  const persistence = useLocalPersistence();
  const narrow = useNarrowScreen();
  const [dismissedNarrow, setDismissedNarrow] = useState(false);
  useKeyboardShortcuts();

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
        if (backup) void persistence.importBackup(backup);
        else void importFiles(imageFilesFrom(e.dataTransfer));
      }}
    >
      <Toolbar
        onExport={() => setExportOpen(true)}
        saveStatus={persistence.status}
        savedAt={persistence.savedAt}
        onExportBackup={() => void persistence.exportBackup()}
        onImportBackup={(f) => void persistence.importBackup(f)}
        onClearLocalData={() => void persistence.clearAll()}
      />
      <div className="flex min-h-0 flex-1">
        <LeftPanel onImportFiles={(f) => void importFiles(f)} importing={busy} />
        <main className="relative flex min-w-0 flex-1 flex-col bg-[#0d0f11]">
          <CanvasStage stageRef={stageRef} />
        </main>
        <aside className="panel flex w-[344px] shrink-0 flex-col border-l">
          <div className="min-h-0 flex-1 overflow-y-auto">
            <Inspector />
          </div>
          <SpotifyPreviewRail stageRef={stageRef} />
        </aside>
      </div>

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-40 grid place-items-center bg-[#1ed760]/10 ring-4 ring-inset ring-[#1ed760]/60">
          <div className="flex items-center gap-3 rounded-xl bg-[#1A1D21] px-5 py-3 text-sm shadow-2xl">
            <ImageDown size={18} className="text-[#1ed760]" /> Drop images to add layers
          </div>
        </div>
      )}

      {errors.length > 0 && (
        <div className="fixed bottom-4 left-1/2 z-50 w-[min(32rem,90vw)] -translate-x-1/2 rounded-lg border border-red-500/30 bg-[#2a1416] p-3 text-xs text-red-200 shadow-xl">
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
        <div className="fixed bottom-4 left-1/2 z-50 w-[min(32rem,90vw)] -translate-x-1/2 rounded-lg border border-white/10 bg-[#1A1D21] p-3 text-xs text-neutral-200 shadow-xl" role="status">
          <div className="flex items-start gap-2">
            <Info size={14} className="mt-0.5 shrink-0 text-[#1ed760]" />
            <p className="flex-1">{persistence.message}</p>
            <button className="icon-btn h-6 w-6" onClick={persistence.clearMessage} title="Dismiss">
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {narrow && !dismissedNarrow && <MobileNotice onContinue={() => setDismissedNarrow(true)} />}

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
