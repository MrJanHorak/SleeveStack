/**
 * Renders the logical 1080×1080 document scaled to the viewport.
 * Layer coordinates are ALWAYS logical; the Stage `scale` is the only place display size enters.
 *
 * Konva layers (bottom → top):
 *   background  – solid / gradient fill
 *   content     – user layers (bottom-most first)
 *   ui-chrome   – Transformer, guides, safe zone. Hidden by the export pipeline.
 */
import type Konva from 'konva';
import { Maximize, Minus, Plus } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Layer as KLayer, Rect, Stage, Transformer } from 'react-konva';
import { useEditor } from '../state/editorContext';
import { LOGICAL_SIZE, type Background, type Layer } from '../types/project';
import { ImageNode } from './nodes/ImageNode';
import type { LayerNodeHandlers } from './nodes/types';

export const UI_CHROME_NAME = 'ui-chrome';
const MIN_LOGICAL_SIZE = 24;
const ROTATION_SNAPS = Array.from({ length: 24 }, (_, i) => i * 15);
const CORNER_ANCHORS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
const ALL_ANCHORS = [...CORNER_ANCHORS, 'top-center', 'middle-left', 'middle-right', 'bottom-center'];
const VIEW_PADDING = 48;

function gradientPoints(angle: number): { start: { x: number; y: number }; end: { x: number; y: number } } {
  const r = (angle * Math.PI) / 180;
  const c = LOGICAL_SIZE / 2;
  // Project to the square's half-diagonal so the gradient covers the corners.
  const len = (Math.abs(Math.cos(r)) + Math.abs(Math.sin(r))) * c;
  const dx = Math.cos(r) * len;
  const dy = Math.sin(r) * len;
  return { start: { x: c - dx, y: c - dy }, end: { x: c + dx, y: c + dy } };
}

function BackgroundRect({ bg }: { bg: Background }) {
  if (bg.kind === 'solid') return <Rect name="background" width={LOGICAL_SIZE} height={LOGICAL_SIZE} fill={bg.color} />;
  const { start, end } = gradientPoints(bg.angle);
  return (
    <Rect
      name="background"
      width={LOGICAL_SIZE}
      height={LOGICAL_SIZE}
      fillLinearGradientStartPoint={start}
      fillLinearGradientEndPoint={end}
      fillLinearGradientColorStops={[0, bg.from, 1, bg.to]}
    />
  );
}

function useShiftKey(): boolean {
  const [down, setDown] = useState(false);
  useEffect(() => {
    const on = (e: KeyboardEvent) => setDown(e.shiftKey);
    const off = () => setDown(false);
    window.addEventListener('keydown', on);
    window.addEventListener('keyup', on);
    window.addEventListener('blur', off);
    return () => {
      window.removeEventListener('keydown', on);
      window.removeEventListener('keyup', on);
      window.removeEventListener('blur', off);
    };
  }, []);
  return down;
}

export function CanvasStage({ stageRef }: { stageRef: RefObject<Konva.Stage | null> }) {
  const { state, dispatch } = useEditor();
  const { doc, selectedId, view } = state;
  const containerRef = useRef<HTMLDivElement>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const [fitSize, setFitSize] = useState(540);
  const [zoom, setZoom] = useState<number | null>(null); // null = fit
  const shift = useShiftKey();

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setFitSize(Math.max(160, Math.floor(Math.min(width, height) - VIEW_PADDING)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const displaySize = zoom === null ? fitSize : Math.round(LOGICAL_SIZE * zoom);
  const scale = displaySize / LOGICAL_SIZE;

  const selected = doc.layers.find((l) => l.id === selectedId) ?? null;
  const attachable = selected && selected.visible && !selected.locked ? selected.id : null;

  // Attach the Transformer to the selected node (looked up by id on the stage).
  useEffect(() => {
    const tr = transformerRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;
    const node = attachable ? stage.findOne<Konva.Group>(`#${attachable}`) : undefined;
    tr.nodes(node ? [node] : []);
    tr.getLayer()?.batchDraw();
  }, [attachable, doc.layers, stageRef]);

  const handlersFor = (layer: Layer): LayerNodeHandlers => ({
    onSelect: () => dispatch({ type: 'select', id: layer.id }),
    onDragEnd: (e) => {
      const n = e.target;
      dispatch({ type: 'updateLayer', id: layer.id, patch: { x: n.x(), y: n.y() }, commit: true });
    },
    onTransformEnd: (e) => {
      const n = e.target;
      const width = Math.max(MIN_LOGICAL_SIZE, layer.width * Math.abs(n.scaleX()));
      const height = Math.max(MIN_LOGICAL_SIZE, layer.height * Math.abs(n.scaleY()));
      // Bake scale into width/height so the document never stores scale.
      n.scale({ x: 1, y: 1 });
      n.offset({ x: width / 2, y: height / 2 });
      dispatch({
        type: 'updateLayer',
        id: layer.id,
        patch: { x: n.x(), y: n.y(), width, height, rotation: ((n.rotation() % 360) + 360) % 360 },
        commit: true,
      });
    },
  });

  const onStagePointerDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    const t = e.target;
    if (t === t.getStage() || t.hasName('background')) dispatch({ type: 'select', id: null });
  };

  const zoomBy = (factor: number) => setZoom((z) => Math.min(3, Math.max(0.15, (z ?? fitSize / LOGICAL_SIZE) * factor)));

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <div ref={containerRef} className="relative min-h-0 flex-1 overflow-auto">
        <div className="flex min-h-full min-w-full items-center justify-center p-6" style={{ width: 'max-content', height: 'max-content' }}>
          <div className="shadow-[0_20px_60px_rgba(0,0,0,0.55)] ring-1 ring-white/10" style={{ width: displaySize, height: displaySize }}>
            <Stage
              ref={stageRef}
              width={displaySize}
              height={displaySize}
              scaleX={scale}
              scaleY={scale}
              onMouseDown={onStagePointerDown}
              onTouchStart={onStagePointerDown}
            >
              <KLayer listening>
                <BackgroundRect bg={doc.canvas.background} />
              </KLayer>
              <KLayer>
                {doc.layers.map((layer) =>
                  layer.type === 'image' ? <ImageNode key={layer.id} layer={layer} {...handlersFor(layer)} /> : null,
                )}
              </KLayer>
              <KLayer name={UI_CHROME_NAME}>
                {view.showSafeZone && (
                  <Rect
                    x={LOGICAL_SIZE * 0.09}
                    y={LOGICAL_SIZE * 0.09}
                    width={LOGICAL_SIZE * 0.82}
                    height={LOGICAL_SIZE * 0.82}
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth={1 / scale}
                    dash={[6 / scale, 6 / scale]}
                    listening={false}
                  />
                )}
                <Transformer
                  ref={transformerRef}
                  keepRatio={view.keepRatio}
                  enabledAnchors={view.keepRatio ? CORNER_ANCHORS : ALL_ANCHORS}
                  flipEnabled={false}
                  rotationSnaps={shift ? ROTATION_SNAPS : []}
                  rotationSnapTolerance={7.5}
                  anchorSize={9}
                  anchorCornerRadius={2}
                  anchorStroke="#1ed760"
                  borderStroke="#1ed760"
                  anchorFill="#111315"
                  rotateAnchorOffset={28}
                  boundBoxFunc={(oldBox, newBox) => {
                    const min = MIN_LOGICAL_SIZE * scale;
                    return Math.abs(newBox.width) < min || Math.abs(newBox.height) < min ? oldBox : newBox;
                  }}
                />
              </KLayer>
            </Stage>
          </div>
        </div>
      </div>
      <div className="pointer-events-auto absolute bottom-3 right-3 flex items-center gap-1 rounded-lg border border-white/10 bg-[#1A1D21]/95 p-1 text-xs text-neutral-300 shadow-lg">
        <button className="icon-btn" title="Zoom out" onClick={() => zoomBy(1 / 1.2)}>
          <Minus size={14} />
        </button>
        <span className="w-12 text-center tabular-nums">{Math.round(scale * 100)}%</span>
        <button className="icon-btn" title="Zoom in" onClick={() => zoomBy(1.2)}>
          <Plus size={14} />
        </button>
        <button className="icon-btn" title="Fit to view" onClick={() => setZoom(null)}>
          <Maximize size={14} />
        </button>
      </div>
    </div>
  );
}
