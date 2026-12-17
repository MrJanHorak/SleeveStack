import { Download, Redo2, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useEditor } from '../state/editorContext';

export function Toolbar({ onExport }: { onExport: () => void }) {
  const { state, dispatch } = useEditor();
  const [draftName, setDraftName] = useState<string | null>(null);
  const name = draftName ?? state.doc.name;

  const commitName = () => {
    if (draftName !== null) dispatch({ type: 'renameProject', name: draftName.trim() || 'Untitled cover' });
    setDraftName(null);
  };

  return (
    <header className="panel flex h-12 shrink-0 items-center gap-3 border-b px-3">
      <div className="flex items-center gap-2 pr-2">
        <div className="grid h-6 w-6 place-items-center rounded bg-[#1ed760] text-[11px] font-black text-black">S</div>
        <span className="hidden text-sm font-semibold tracking-tight sm:inline">SleeveStack</span>
      </div>
      <input
        aria-label="Project name"
        className="w-56 rounded-md border border-transparent bg-transparent px-2 py-1 text-sm text-neutral-200 outline-none hover:border-white/10 focus:border-[#1ed760]"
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
      <div className="mx-1 h-5 w-px bg-white/10" />
      <button className="icon-btn" title="Undo (Ctrl+Z)" disabled={!state.past.length && !state.pendingBase} onClick={() => dispatch({ type: 'undo' })}>
        <Undo2 size={16} />
      </button>
      <button className="icon-btn" title="Redo (Ctrl+Shift+Z)" disabled={!state.future.length} onClick={() => dispatch({ type: 'redo' })}>
        <Redo2 size={16} />
      </button>
      <div className="flex-1" />
      <button className="btn-primary" onClick={onExport}>
        <Download size={15} />
        Export cover
      </button>
    </header>
  );
}
