/** Empty-canvas welcome: three steps and three ways to start. Disappears once a layer exists. */
import { ImagePlus, LayoutTemplate, Loader2, Sparkles } from 'lucide-react';
import { useRef, useState } from 'react';

export function StartScreen({
  onImportFiles,
  onOpenTemplates,
  onTrySample,
}: {
  onImportFiles: (files: File[]) => void;
  onOpenTemplates: () => void;
  onTrySample: () => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  return (
    <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center overflow-y-auto p-3">
      <div className="pointer-events-auto w-full max-w-sm rounded-xl border border-white/10 bg-[#1A1D21]/95 p-5 text-center shadow-2xl backdrop-blur">
        <h2 className="text-base font-semibold">Make a playlist cover</h2>
        <p className="mt-1 mb-4 text-xs leading-relaxed text-neutral-400">
          Add photos, arrange them, add a title — then check the Spotify previews and export. Everything stays on this device.
        </p>
        <div className="grid gap-2">
          <button className="btn-primary justify-center py-2" onClick={() => inputRef.current?.click()}>
            <ImagePlus size={15} /> Add photos
          </button>
          <button className="btn justify-center py-2" onClick={onOpenTemplates}>
            <LayoutTemplate size={15} /> Browse templates
          </button>
          <button
            className="btn justify-center border-transparent bg-transparent py-2 text-neutral-300"
            disabled={loading}
            onClick={() => {
              setLoading(true);
              void onTrySample().finally(() => setLoading(false));
            }}
          >
            {loading ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} Try a sample cover
          </button>
        </div>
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
      </div>
    </div>
  );
}
