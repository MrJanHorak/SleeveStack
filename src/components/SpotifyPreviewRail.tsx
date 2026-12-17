/**
 * Live dark-mode previews at the sizes a playlist cover is actually seen: 48px (library list),
 * 120px (grid card) and 300px (desktop header). Renders only the `artwork` Konva layer, so UI
 * chrome can't leak in and the live stage is never mutated. Updates are debounced and only follow
 * committed/transient document changes (canvas drags don't touch state until dragend).
 */
import type Konva from 'konva';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { assetCache } from '../state/assetCache';
import { useEditor } from '../state/editorContext';
import { LOGICAL_SIZE, type TextLayer } from '../types/project';
import { measureReadability, ReadabilityPanel, type TextReadability } from './ReadabilityCheck';

const SOURCE_PX = 600; // 2× the largest preview, for HiDPI screens
const DEBOUNCE_MS = 160;

function renderArtwork(stage: Konva.Stage): HTMLCanvasElement | null {
  const layer = stage.findOne<Konva.Layer>('.artwork');
  if (!layer) return null;
  const size = LOGICAL_SIZE * stage.scaleX();
  return layer.toCanvas({ x: stage.x(), y: stage.y(), width: size, height: size, pixelRatio: SOURCE_PX / size });
}

function PreviewCanvas({ source, size, className = '' }: { source: HTMLCanvasElement | null; size: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(size * dpr);
    c.height = Math.round(size * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#282828';
    ctx.fillRect(0, 0, c.width, c.height);
    if (source) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, c.width, c.height);
    }
  }, [source, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} className={`block shrink-0 rounded-[4px] ${className}`} />;
}

export function SpotifyPreviewRail({ stageRef, embedded = false }: { stageRef: RefObject<Konva.Stage | null>; embedded?: boolean }) {
  const { state } = useEditor();
  const assetsVersion = useSyncExternalStore(assetCache.subscribe, assetCache.getVersion);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [readability, setReadability] = useState<TextReadability[] | null>(null);
  const [showHeader, setShowHeader] = useState(() => embedded || window.innerHeight >= 900);
  const { doc } = state;

  useEffect(() => {
    const t = window.setTimeout(() => {
      const stage = stageRef.current;
      if (!stage) return;
      setSource(renderArtwork(stage));
      setReadability(measureReadability(stage, doc.layers.filter((l): l is TextLayer => l.type === 'text')));
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [doc, assetsVersion, stageRef]);

  const title = doc.name || 'Untitled cover';

  return (
    <section className={`shrink-0 bg-[#121212] p-2.5 ${embedded ? 'min-h-full' : 'border-t border-white/10'}`} aria-label="Dark-mode previews">
      <div className="mb-2 flex items-center justify-between">
        <span className="label">Preview · dark mode</span>
        <button className="icon-btn h-6 w-6" title={showHeader ? 'Hide 300px header view' : 'Show 300px header view'} onClick={() => setShowHeader((v) => !v)}>
          {showHeader ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>
      </div>

      {showHeader && (
        <div className="mb-2.5 rounded-md bg-gradient-to-b from-[#2a2a2a] to-[#121212] p-2.5" title="300 × 300 · desktop header">
          <PreviewCanvas source={source} size={300} className="shadow-[0_8px_24px_rgba(0,0,0,0.5)]" />
          <p className="mt-2 text-[10px] font-medium text-white/80">Playlist</p>
          <p className="truncate text-lg leading-tight font-black tracking-tight text-white">{title}</p>
        </div>
      )}

      <div className="flex items-stretch gap-2.5">
        <div className="w-[136px] shrink-0 rounded-md bg-[#181818] p-2" title="120 × 120 · card / grid view">
          <PreviewCanvas source={source} size={120} />
          <p className="mt-1.5 truncate text-xs font-semibold text-white">{title}</p>
          <p className="truncate text-[11px] text-[#b3b3b3]">By you</p>
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
          <div className="flex items-center gap-2.5 rounded-md p-1 hover:bg-white/5" title="48 × 48 · library list">
            <PreviewCanvas source={source} size={48} />
            <div className="min-w-0">
              <p className="truncate text-[13px] text-white">{title}</p>
              <p className="truncate text-[11px] text-[#b3b3b3]">Playlist • You</p>
            </div>
          </div>
          <p className="px-1 text-[10px] leading-snug text-neutral-500">Spotify shows covers this small in your library.</p>
        </div>
      </div>
      <ReadabilityPanel results={readability} />
    </section>
  );
}
