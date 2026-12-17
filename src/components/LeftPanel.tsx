import { ImagePlus, Loader2 } from 'lucide-react';
import { useRef } from 'react';
import { LayersPanel } from './LayersPanel';

export function LeftPanel({ onImportFiles, importing }: { onImportFiles: (files: File[]) => void; importing: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <aside className="panel flex w-64 shrink-0 flex-col border-r">
      <div className="space-y-2 border-b border-white/5 p-3">
        <button className="btn w-full justify-center py-2" onClick={() => inputRef.current?.click()} disabled={importing}>
          {importing ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
          Add images
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            onImportFiles([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
        <p className="text-center text-[11px] leading-snug text-neutral-500">or drop / paste (Ctrl+V) images anywhere</p>
      </div>
      <LayersPanel />
    </aside>
  );
}
