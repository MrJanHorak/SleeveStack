/**
 * Series tab of the export dialog: one cover per line of text, zipped.
 * Each cover goes through the real canvas: the chosen text layer gets the line as a transient
 * (non-history) edit, the stage is rendered exactly like a single export, and the doc is reverted
 * afterwards, so nothing about the design changes and undo history is untouched.
 */
import type Konva from 'konva';
import { AlertTriangle, CheckCircle2, Download, Loader2 } from 'lucide-react';
import { useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { useEditor } from '../state/editorContext';
import type { ExportOptions, TextLayer } from '../types/project';
import { SPOTIFY_MAX_BYTES, canvasEncoder, downloadBlob, encodeWithinLimit, formatBytes, renderStageToCanvas } from '../utils/exportCover';
import { MAX_SERIES, defaultSeries, defaultSeriesLayer, fillNumber, seriesFileName, seriesLines, seriesZipName, zipCovers } from '../utils/series';
import { fittedHeight } from '../utils/textLayout';

interface SeriesResult {
  fileName: string;
  count: number;
  bytes: number;
  overLimit: string[];
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

export function SeriesExport({ stageRef, opts, projectName }: { stageRef: RefObject<Konva.Stage | null>; opts: ExportOptions; projectName: string }) {
  const { state, dispatch } = useEditor();
  const texts = state.doc.layers.filter((l): l is TextLayer => l.type === 'text').reverse();
  const [layerId, setLayerId] = useState(() => defaultSeriesLayer(state.doc.layers)?.id ?? '');
  const layer = texts.find((l) => l.id === layerId) ?? null;
  const [list, setList] = useState(() => defaultSeries(layer?.text ?? ''));
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SeriesResult | null>(null);
  const lines = seriesLines(list);
  const tooMany = list.split(/\r?\n/).filter((l) => l.trim()).length > MAX_SERIES;

  if (!texts.length) {
    return (
      <p className="mb-4 rounded-lg border border-white/10 p-3 text-sm text-neutral-400">
        A series swaps the text of one text layer for each cover. Add a text layer (for example a title) first.
      </p>
    );
  }

  const run = async () => {
    const stage = stageRef.current;
    if (!stage || !layer || !lines.length) return;
    setError(null);
    setResult(null);
    setProgress(0);
    const files: { name: string; bytes: Uint8Array }[] = [];
    const overLimit: string[] = [];
    // Any half-finished gesture becomes its own history entry, so `revert` below only undoes ours.
    dispatch({ type: 'commit' });
    try {
      for (let i = 0; i < lines.length; i++) {
        const text = fillNumber(lines[i], i, lines.length).replaceAll('\\n', '\n');
        flushSync(() => dispatch({ type: 'updateLayer', id: layer.id, patch: { text, height: fittedHeight({ ...layer, text }) }, commit: false }));
        setProgress(i + 1);
        await nextFrame();
        const r = await encodeWithinLimit(canvasEncoder(renderStageToCanvas(stage, opts.size)), opts.format, opts.size);
        const name = seriesFileName(i, lines.length, text, opts);
        if (r.overLimit) overLimit.push(name);
        files.push({ name, bytes: new Uint8Array(await r.blob.arrayBuffer()) });
      }
      const zip = zipCovers(files);
      const fileName = seriesZipName(projectName, opts);
      downloadBlob(zip, fileName);
      setResult({ fileName, count: files.length, bytes: files.reduce((s, f) => s + f.bytes.length, 0), overLimit });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed');
    } finally {
      dispatch({ type: 'revert' });
      setProgress(null);
    }
  };

  const busy = progress !== null;
  return (
    <>
      <label className="label mb-2 block" htmlFor="series-layer">
        Text that changes
      </label>
      <select id="series-layer" className="field mb-3 w-full text-sm" value={layerId} disabled={busy} onChange={(e) => setLayerId(e.target.value)}>
        {texts.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name} — “{l.text.replace(/\s+/g, ' ').slice(0, 32)}”{l.visible ? '' : ' (hidden)'}
          </option>
        ))}
      </select>

      <label className="label mb-2 block" htmlFor="series-list">
        One cover per line
      </label>
      <textarea
        id="series-list"
        className="field mb-1 h-32 w-full resize-y font-mono text-xs leading-relaxed"
        value={list}
        disabled={busy}
        spellCheck={false}
        onChange={(e) => setList(e.target.value)}
      />
      <p className="mb-4 text-[11px] leading-relaxed text-neutral-500">
        <code className="text-neutral-300">{'{n}'}</code> = cover number, <code className="text-neutral-300">{'{nn}'}</code> = 01, 02…,{' '}
        <code className="text-neutral-300">{'{total}'}</code> = how many, <code className="text-neutral-300">\n</code> = line break.{' '}
        {tooMany ? <span className="text-amber-400">Only the first {MAX_SERIES} lines are used.</span> : `Up to ${MAX_SERIES} covers.`}
      </p>

      {result && (
        <div className={`mb-4 rounded-lg border p-3 text-sm ${result.overLimit.length ? 'border-amber-500/40 bg-amber-500/10' : 'border-[#1ed760]/30 bg-[#1ed760]/5'}`}>
          <div className="flex items-center gap-2 font-medium">
            {result.overLimit.length ? <AlertTriangle size={16} className="text-amber-400" /> : <CheckCircle2 size={16} className="text-[#1ed760]" />}
            Downloaded {result.count} covers
          </div>
          <p className="mt-1 truncate text-xs text-neutral-300">
            {result.fileName} · {formatBytes(result.bytes)}
          </p>
          {result.overLimit.length > 0 && (
            <p className="mt-1 text-xs text-amber-200">
              Over Spotify’s {formatBytes(SPOTIFY_MAX_BYTES)} limit: {result.overLimit.join(', ')}. Export the series as JPG instead.
            </p>
          )}
        </div>
      )}
      {error && <p className="mb-4 text-sm text-red-400">{error}</p>}

      <button className="btn-primary w-full justify-center py-2.5" disabled={busy || !lines.length || !layer} onClick={() => void run()}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
        {busy ? `Rendering ${progress} of ${lines.length}…` : `Export ${lines.length} ${lines.length === 1 ? 'cover' : 'covers'} · ${opts.format === 'jpeg' ? 'JPG' : 'PNG'} ${opts.size}px (.zip)`}
      </button>
    </>
  );
}
