import { AlertTriangle, Check, CircleHelp, Download, FilePlus2, FolderOpen, LayoutTemplate, Loader2, MoreHorizontal, Redo2, Save, Trash2, Undo2 } from 'lucide-react';
import { useRef, useState } from 'react';
import type { SaveStatus } from '../hooks/useLocalPersistence';
import { useEditor } from '../state/editorContext';
import { BUNDLE_EXT } from '../utils/projectBundle';
import { ConfirmDialog, Menu, MenuItem } from './ui/Menu';

function SaveIndicator({ status, savedAt }: { status: SaveStatus; savedAt: number | null }) {
  const time = savedAt ? new Date(savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  const tip = 'Autosaved only in this browser (IndexedDB). Nothing is uploaded.';
  if (status === 'restoring' || status === 'saving')
    return (
      <span className="flex items-center gap-1.5 text-xs text-neutral-500" title={tip}>
        <Loader2 size={12} className="animate-spin" /> {status === 'restoring' ? 'Restoring…' : 'Saving…'}
      </span>
    );
  if (status === 'error')
    return (
      <span className="flex items-center gap-1.5 text-xs text-amber-400" title={tip}>
        <AlertTriangle size={12} /> Not saved
      </span>
    );
  if (status === 'idle') return null;
  return (
    <span className="flex items-center gap-1.5 text-xs text-neutral-500" title={tip}>
      <Check size={12} className="text-[#1ed760]" /> Saved locally in browser{time && ` · ${time}`}
    </span>
  );
}

type Pending = 'new' | 'clear' | 'save' | null;

export function Toolbar({
  onExport,
  saveStatus,
  savedAt,
  onExportBackup,
  onImportBackup,
  onClearLocalData,
  onOpenTemplates,
  onOpenHelp,
  savedTemplateCount = 0,
  compact = false,
}: {
  /** Phone layout: one overflow menu instead of the full button row. */
  compact?: boolean;
  onExport: () => void;
  saveStatus: SaveStatus;
  savedAt: number | null;
  /** Saved templates in this browser; when > 0, Save backup asks whether to include them. */
  savedTemplateCount?: number;
  onExportBackup: (includeTemplates: boolean) => void;
  onImportBackup: (file: File) => void;
  onClearLocalData: () => void;
  onOpenTemplates: () => void;
  onOpenHelp: () => void;
}) {
  const { state, dispatch } = useEditor();
  const [draftName, setDraftName] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [withTemplates, setWithTemplates] = useState(true);
  const saveBackup = () => (savedTemplateCount > 0 ? setPending('save') : onExportBackup(false));
  const openRef = useRef<HTMLInputElement>(null);
  const name = draftName ?? state.doc.name;
  const hasLayers = state.doc.layers.length > 0;

  const commitName = () => {
    if (draftName !== null) dispatch({ type: 'renameProject', name: draftName.trim() || 'Untitled cover' });
    setDraftName(null);
  };

  const nameInput = (
    <input
      aria-label="Project name"
      className={`${compact ? 'min-w-0 flex-1' : 'w-48'} rounded-md border border-transparent bg-transparent px-2 py-1 text-sm text-neutral-200 outline-none hover:border-white/10 focus:border-[#1ed760]`}
      value={name}
      onChange={(e) => setDraftName(e.target.value)}
      onBlur={commitName}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setDraftName(null);
          e.currentTarget.blur();
        }
      }}
    />
  );
  const undoRedo = (
    <>
      <button className="icon-btn" title="Undo (Ctrl+Z)" disabled={!state.past.length && !state.pendingBase} onClick={() => dispatch({ type: 'undo' })}>
        <Undo2 size={16} />
      </button>
      <button className="icon-btn" title="Redo (Ctrl+Shift+Z)" disabled={!state.future.length} onClick={() => dispatch({ type: 'redo' })}>
        <Redo2 size={16} />
      </button>
    </>
  );
  const fileInput = (
    <input
      ref={openRef}
      type="file"
      accept={`${BUNDLE_EXT},.zip,application/zip`}
      hidden
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) onImportBackup(f);
        e.target.value = '';
      }}
    />
  );
  const dialogs = (
    <>
      {pending === 'new' && (
        <ConfirmDialog
          title="Start a new blank cover?"
          body="The current cover will be replaced (and the local autosave with it). Save a backup first if you want to keep it."
          confirmLabel="Start new"
          onCancel={() => setPending(null)}
          onConfirm={() => {
            dispatch({ type: 'newProject' });
            setPending(null);
          }}
        />
      )}
      {pending === 'save' && (
        <ConfirmDialog
          title="Save backup"
          body={
            <>
              <p>Downloads a {BUNDLE_EXT} file with your editable layers and original photos.</p>
              <label className="mt-3 flex cursor-pointer items-start gap-2 rounded-lg bg-white/5 p-2.5 text-neutral-200">
                <input type="checkbox" className="mt-0.5 accent-[#1ed760]" checked={withTemplates} onChange={(e) => setWithTemplates(e.target.checked)} />
                <span>
                  Include my saved templates ({savedTemplateCount})
                  <span className="block text-xs text-neutral-500">Opening the file adds them to My templates on any device.</span>
                </span>
              </label>
            </>
          }
          confirmLabel="Save backup"
          onCancel={() => setPending(null)}
          onConfirm={() => {
            onExportBackup(withTemplates);
            setPending(null);
          }}
        />
      )}
      {pending === 'clear' && (
        <ConfirmDialog
          danger
          title="Clear local data?"
          body="Deletes the autosaved draft, all stored images and your saved templates from this browser’s IndexedDB and resets the editor. This can’t be undone. Exported covers and .sleeve backups you downloaded are not affected."
          confirmLabel="Clear everything"
          onCancel={() => setPending(null)}
          onConfirm={() => {
            onClearLocalData();
            setPending(null);
          }}
        />
      )}
    </>
  );
  const startNew = () => (hasLayers ? setPending('new') : dispatch({ type: 'newProject' }));

  if (compact) {
    return (
      <header className="panel flex h-12 shrink-0 items-center gap-1 border-b px-2">
        <div className="grid h-6 w-6 shrink-0 place-items-center rounded bg-[#1ed760] text-[11px] font-black text-black">S</div>
        {nameInput}
        {undoRedo}
        <Menu title="Menu" align="right" label={<MoreHorizontal size={16} />}>
          {(close) => (
            <>
              <div className="px-2.5 pt-1 pb-2">
                <SaveIndicator status={saveStatus} savedAt={savedAt} />
              </div>
              <MenuItem
                onSelect={() => {
                  close();
                  onOpenTemplates();
                }}
              >
                <LayoutTemplate size={14} /> Templates &amp; layouts
              </MenuItem>
              <MenuItem
                onSelect={() => {
                  close();
                  onOpenHelp();
                }}
              >
                <CircleHelp size={14} /> Help &amp; gestures
              </MenuItem>
              <div className="my-1 h-px bg-white/10" />
              <MenuItem
                onSelect={() => {
                  close();
                  startNew();
                }}
              >
                <FilePlus2 size={14} /> New blank cover
              </MenuItem>
              <MenuItem
                onSelect={() => {
                  close();
                  openRef.current?.click();
                }}
              >
                <FolderOpen size={14} /> Open backup ({BUNDLE_EXT})
              </MenuItem>
              <MenuItem
                onSelect={() => {
                  close();
                  saveBackup();
                }}
              >
                <Save size={14} /> Save backup
              </MenuItem>
              <div className="my-1 h-px bg-white/10" />
              <MenuItem
                danger
                onSelect={() => {
                  setPending('clear');
                  close();
                }}
              >
                <Trash2 size={14} /> Clear local data…
              </MenuItem>
            </>
          )}
        </Menu>
        <button className="btn-primary !px-2.5" title="Export cover" onClick={onExport}>
          <Download size={15} /> Export
        </button>
        {fileInput}
        {dialogs}
      </header>
    );
  }

  return (
    <header className="panel flex h-12 shrink-0 items-center gap-2 border-b px-3">
      <div className="flex items-center gap-2 pr-1">
        <div className="grid h-6 w-6 place-items-center rounded bg-[#1ed760] text-[11px] font-black text-black">S</div>
        <span className="hidden text-sm font-semibold tracking-tight xl:inline">SleeveStack</span>
      </div>
      {nameInput}
      {undoRedo}
      <div className="mx-1 h-5 w-px bg-white/10" />

      <button className="btn" title="Templates and photo layouts" onClick={onOpenTemplates}>
        <LayoutTemplate size={15} /> Templates
      </button>

      <button className="icon-btn" title="New blank cover" onClick={startNew}>
        <FilePlus2 size={16} />
      </button>
      <button className="icon-btn" title={`Open project backup (${BUNDLE_EXT})`} onClick={() => openRef.current?.click()}>
        <FolderOpen size={16} />
      </button>
      <button className="icon-btn" title={`Save project backup (${BUNDLE_EXT}) — editable layers + original images`} onClick={saveBackup}>
        <Save size={16} />
      </button>
      {fileInput}
      <Menu title="More" align="left" label={<MoreHorizontal size={15} />}>
        {(close) => (
          <MenuItem
            danger
            onSelect={() => {
              setPending('clear');
              close();
            }}
          >
            <Trash2 size={14} /> Clear local data…
          </MenuItem>
        )}
      </Menu>

      <div className="flex-1" />
      <SaveIndicator status={saveStatus} savedAt={savedAt} />
      <button className="icon-btn ml-1" title="Help & shortcuts (?)" onClick={onOpenHelp}>
        <CircleHelp size={16} />
      </button>
      <button className="btn-primary ml-1" onClick={onExport}>
        <Download size={15} />
        Export cover
      </button>

      {dialogs}
    </header>
  );
}
