import type Konva from 'konva';
import { AlertTriangle, CheckCircle2, Download, Loader2, X } from 'lucide-react';
import { useState, type RefObject } from 'react';
import { EXPORT_SIZES, type ExportFormat, type ExportOptions, type ExportSize } from '../types/project';
import { SPOTIFY_MAX_BYTES, downloadBlob, exportCover, exportFileName, formatBytes, type ExportResult } from '../utils/exportCover';
import { SeriesExport } from './SeriesExport';

const SIZE_LABEL: Record<ExportSize, string> = {
  1080: 'Recommended',
  640: 'Compact minimum',
  2000: 'High-res',
  3000: 'Archive',
};

interface Verified extends ExportResult {
  width: number;
  height: number;
  fileName: string;
}

export function ExportDialog({ stageRef, projectName, onClose }: { stageRef: RefObject<Konva.Stage | null>; projectName: string; onClose: () => void }) {
  const [opts, setOpts] = useState<ExportOptions>({ format: 'jpeg', size: 1080 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Verified | null>(null);
  const [mode, setMode] = useState<'single' | 'series'>('single');

  const run = async (o: ExportOptions) => {
    const stage = stageRef.current;
    if (!stage) return;
    setOpts(o);
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      // Let React paint the busy state before the (synchronous) render pass.
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      const r = await exportCover(stage, o);
      // Verify by decoding what we're about to hand to the user.
      const bmp = await createImageBitmap(r.blob);
      const verified: Verified = { ...r, width: bmp.width, height: bmp.height, fileName: exportFileName(projectName, o) };
      bmp.close();
      setResult(verified);
      if (!verified.overLimit) downloadBlob(verified.blob, verified.fileName);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setBusy(false);
    }
  };

  const option = (active: boolean) =>
    `rounded-lg border px-3 py-2 text-left text-sm transition ${active ? 'border-[#1ed760] bg-[#1ed760]/10 text-white' : 'border-white/10 hover:border-white/25 text-neutral-300'}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onMouseDown={onClose}>
      <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-xl border border-white/10 bg-[#1A1D21] p-5 shadow-2xl" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="Export cover">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Export cover</h2>
          <button className="icon-btn" onClick={onClose} title="Close">
            <X size={16} />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-black/25 p-1 text-sm" role="tablist" aria-label="Export mode">
          {(
            [
              ['single', 'Single cover'],
              ['series', 'Series'],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              className={`rounded-md px-3 py-1.5 transition ${mode === m ? 'bg-white/10 text-white' : 'text-neutral-400 hover:text-white'}`}
              onClick={() => setMode(m)}
            >
              {label}
            </button>
          ))}
        </div>
        {mode === 'series' && (
          <p className="mb-4 text-xs leading-relaxed text-neutral-400">
            Same design, a different title on each cover — volumes, episodes, one per month. Downloads one .zip.
          </p>
        )}

        <p className="label mb-2">Format</p>
        <div className="mb-4 grid grid-cols-2 gap-2">
          {(['jpeg', 'png'] as ExportFormat[]).map((f) => (
            <button key={f} className={option(opts.format === f)} onClick={() => setOpts((o) => ({ ...o, format: f }))}>
              <div className="font-medium">{f === 'jpeg' ? 'JPG' : 'PNG'}</div>
              <div className="text-xs text-neutral-400">{f === 'jpeg' ? 'Smallest, best for upload' : 'Lossless, larger'}</div>
            </button>
          ))}
        </div>

        <p className="label mb-2">Resolution</p>
        <div className="mb-5 grid grid-cols-2 gap-2">
          {EXPORT_SIZES.map((s) => (
            <button key={s} className={option(opts.size === s)} onClick={() => setOpts((o) => ({ ...o, size: s }))}>
              <div className="font-medium tabular-nums">
                {s} × {s}
              </div>
              <div className="text-xs text-neutral-400">{SIZE_LABEL[s]}</div>
            </button>
          ))}
        </div>

        {mode === 'series' && <SeriesExport stageRef={stageRef} opts={opts} projectName={projectName} />}

        {mode === 'single' && result && (
          <div className={`mb-4 rounded-lg border p-3 text-sm ${result.overLimit ? 'border-amber-500/40 bg-amber-500/10' : 'border-[#1ed760]/30 bg-[#1ed760]/5'}`}>
            <div className="flex items-center gap-2 font-medium">
              {result.overLimit ? <AlertTriangle size={16} className="text-amber-400" /> : <CheckCircle2 size={16} className="text-[#1ed760]" />}
              {result.overLimit ? 'Over Spotify’s 4 MB limit' : 'Downloaded'}
            </div>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs text-neutral-300">
              <dt className="text-neutral-500">File</dt>
              <dd className="truncate">{result.fileName}</dd>
              <dt className="text-neutral-500">Pixels</dt>
              <dd className="tabular-nums">
                {result.width} × {result.height}
              </dd>
              <dt className="text-neutral-500">Size</dt>
              <dd className="tabular-nums">
                {formatBytes(result.bytes)} <span className="text-neutral-500">/ {formatBytes(SPOTIFY_MAX_BYTES)} max</span>
              </dd>
              {result.quality !== null && (
                <>
                  <dt className="text-neutral-500">Quality</dt>
                  <dd className="tabular-nums">{Math.round(result.quality * 100)}%</dd>
                </>
              )}
            </dl>
            {result.overLimit && (
              <div className="mt-3 flex flex-wrap gap-2">
                {result.format === 'png' && (
                  <button className="btn-primary" onClick={() => run({ format: 'jpeg', size: result.size })}>
                    Export as optimized JPG
                  </button>
                )}
                {result.format === 'jpeg' && result.size > 1080 && (
                  <button className="btn-primary" onClick={() => run({ format: 'jpeg', size: 1080 })}>
                    Export at 1080 instead
                  </button>
                )}
                <button className="btn" onClick={() => downloadBlob(result.blob, result.fileName)}>
                  Download anyway
                </button>
              </div>
            )}
          </div>
        )}
        {mode === 'single' && error && <p className="mb-4 text-sm text-red-400">{error}</p>}

        {mode === 'single' && (
          <button className="btn-primary w-full justify-center py-2.5" disabled={busy} onClick={() => run(opts)}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            {busy ? 'Rendering…' : `Export ${opts.format === 'jpeg' ? 'JPG' : 'PNG'} · ${opts.size}px`}
          </button>
        )}
        <p className="mt-3 text-center text-xs text-neutral-500">Rendered on this device. Nothing is uploaded.</p>
      </div>
    </div>
  );
}
