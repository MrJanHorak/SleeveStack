/**
 * Renders the logical 1080×1080 document scaled to the viewport.
 * Layer coordinates are ALWAYS logical; the Stage `scale` is the only place display size enters.
 *
 * Konva layers (bottom → top):
 *   artwork     – background, user layers (bottom-most first), mood overlays (tint, grain).
 *                 One canvas on purpose: blend modes only composite within a single Konva layer.
 *   ui-chrome   – Transformer, snap guides, safe zone, crop ghost, pasteboard. Hidden on export.
 */
import type Konva from 'konva';
import { Maximize, Minus, Plus } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Group, Layer as KLayer, Rect, Stage, Text as KText, Transformer } from 'react-konva';
import { useEditor } from '../state/editorContext';
import type { EditorState, LayerPatch } from '../state/editorStore';
import { LOGICAL_SIZE, type Background, type LayerId } from '../types/project';
import { linearGradientPoints } from '../utils/gradient';
import { SAFE_ZONE_INSET, boxTargets, canvasTargets, computeSnap, mergeTargets, snapResize, type Box, type Guide } from '../utils/snapping';
import { CROP_GHOST_NAME, CropOverlay } from './CropOverlay';
import { ImageNode } from './nodes/ImageNode';
import { MoodOverlay } from './nodes/MoodOverlay';
import { TextNode } from './nodes/TextNode';
import { DrawingNode } from './nodes/DrawingNode';
import { ShapeNode } from './nodes/ShapeNode';
import { DrawOverlay } from './DrawOverlay';
import { TextEditorOverlay } from './TextEditorOverlay';
import { fittedHeight } from '../utils/textLayout';
import { emptySlots, type Slot } from '../utils/layouts';
import { slotsFor } from '../utils/templates';
import type { NodeHandlers } from './nodes/types';
import { SnapGuides } from './SnapGuides';

export const UI_CHROME_NAME = 'ui-chrome';
const MIN_LOGICAL_SIZE = 24;
const SNAP_SCREEN_PX = 6;
const ROTATION_SNAPS = Array.from({ length: 24 }, (_, i) => i * 15);
const CORNER_ANCHORS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
const ALL_ANCHORS = [...CORNER_ANCHORS, 'top-center', 'middle-left', 'middle-right', 'bottom-center'];
const VIEW_PADDING = 48;

function BackgroundRect({ bg }: { bg: Background }) {
  if (bg.kind === 'solid') return <Rect name="background" width={LOGICAL_SIZE} height={LOGICAL_SIZE} fill={bg.color} />;
  const { start, end } = linearGradientPoints(LOGICAL_SIZE, LOGICAL_SIZE, bg.angle);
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

const MIN_ZOOM = 0.15;
const MAX_ZOOM = 3;
const COARSE_QUERY = '(pointer: coarse)';

/** True on touch-first devices: bigger Transformer handles there. */
function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(() => window.matchMedia(COARSE_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(COARSE_QUERY);
    const on = () => setCoarse(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return coarse;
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

/** Axis-aligned bounds of a node in logical coordinates (ignores shadows). */
function logicalRect(node: Konva.Node, stage: Konva.Stage): Box {
  const r = node.getClientRect({ skipShadow: true });
  const s = stage.scaleX();
  return { x: (r.x - stage.x()) / s, y: (r.y - stage.y()) / s, width: r.width / s, height: r.height / s };
}

type Marquee = { x0: number; y0: number; x1: number; y1: number; add: boolean };

const overlaps = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const contains = (outer: Box, inner: Box) =>
  outer.x <= inner.x && outer.y <= inner.y && outer.x + outer.width >= inner.x + inner.width && outer.y + outer.height >= inner.y + inner.height;
const unionBox = (boxes: Box[]): Box => {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return { x, y, width: Math.max(...boxes.map((b) => b.x + b.width)) - x, height: Math.max(...boxes.map((b) => b.y + b.height)) - y };
};

/** Dashed placeholders for a layout starter's empty slots (ui-chrome: never exported). */
function SlotGuides({ slots, scale }: { slots: Slot[]; scale: number }) {
  return (
    <>
      {slots.map((s) => (
        <Group key={`${s.x}:${s.y}`} x={s.x} y={s.y} offsetX={s.width / 2} offsetY={s.height / 2} rotation={s.rotation} listening={false}>
          <Rect width={s.width} height={s.height} fill="rgba(30,215,96,0.06)" stroke="rgba(30,215,96,0.7)" strokeWidth={1.5 / scale} dash={[8 / scale, 6 / scale]} />
          <KText
            width={s.width}
            height={s.height}
            align="center"
            verticalAlign="middle"
            text="Add or drop an image"
            fontSize={13 / scale}
            fill="rgba(255,255,255,0.55)"
          />
        </Group>
      ))}
    </>
  );
}

/** Dims everything outside the cover square (pasteboard). Lives in ui-chrome, so never exported. */
function PasteboardMask({ scale }: { scale: number }) {
  const big = 20000;
  const S = LOGICAL_SIZE;
  const fill = 'rgba(13,15,17,0.82)';
  return (
    <>
      <Rect x={-big} y={-big} width={2 * big + S} height={big} fill={fill} listening={false} />
      <Rect x={-big} y={S} width={2 * big + S} height={big} fill={fill} listening={false} />
      <Rect x={-big} y={0} width={big} height={S} fill={fill} listening={false} />
      <Rect x={S} y={0} width={big} height={S} fill={fill} listening={false} />
      <Rect width={S} height={S} stroke="rgba(255,255,255,0.12)" strokeWidth={1 / scale} listening={false} />
    </>
  );
}

export function CanvasStage({ stageRef }: { stageRef: RefObject<Konva.Stage | null> }) {
  const { state, dispatch } = useEditor();
  const { doc, selectedIds, cropId, drawId, view } = state;
  const containerRef = useRef<HTMLDivElement>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const [viewport, setViewport] = useState({ width: 640, height: 640 });
  const [zoom, setZoom] = useState<number | null>(null); // null = fit
  const shift = useShiftKey();
  const coarse = useCoarsePointer();
  /** Logical point that must stay under the pinch midpoint (screen coords relative to the scroller). */
  const pinchAnchor = useRef<{ lx: number; ly: number; mx: number; my: number } | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  /** Rubber-band selection in logical coords (start + current corner). */
  const [marquee, setMarqueeState] = useState<Marquee | null>(null);
  const marqueeRef = useRef<Marquee | null>(null);
  const setMarquee = (m: Marquee | null) => {
    marqueeRef.current = m;
    setMarqueeState(m);
  };
  /** Layer whose mousedown started the current gesture (drives group snapping). */
  const grabRef = useRef<LayerId | null>(null);
  /** Plain click on a member of a multi-selection selects just it, unless the press turns into a drag. */
  const collapseRef = useRef<LayerId | null>(null);
  /** Konva fires drag/transform end once per node: gather them into one history entry. */
  const batchRef = useRef<Map<LayerId, LayerPatch> | null>(null);

  // Latest state for the stable, id-based node handlers below.
  const stateRef = useRef<EditorState>(state);
  // Alt held = no snapping. boundBoxFunc gets no event, so track the key here.
  const altRef = useRef(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      altRef.current = e.altKey;
    };
    const off = () => {
      altRef.current = false;
    };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    window.addEventListener('blur', off);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', key);
      window.removeEventListener('blur', off);
    };
  }, []);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);
  const setGuidesRef = useRef<(g: Guide[]) => void>(() => {});
  const registerGuides = useCallback((set: (g: Guide[]) => void) => {
    setGuidesRef.current = set;
  }, []);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setViewport({ width: Math.floor(width), height: Math.floor(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Small screens get a thin pasteboard margin so the cover uses most of the space.
  // Touch keeps room above/below for the rotate handle on full-height layers.
  const pad = Math.min(viewport.width, viewport.height) < 600 ? 14 : VIEW_PADDING;
  const padY = coarse ? Math.max(pad, 38) : pad;
  const fitSize = Math.max(160, Math.min(viewport.width - 2 * pad, viewport.height - 2 * padY));
  const displaySize = zoom === null ? fitSize : Math.round(LOGICAL_SIZE * zoom);
  const scale = displaySize / LOGICAL_SIZE;
  // The stage fills the viewport (pasteboard); the cover square sits centered inside it.
  const stageW = Math.max(viewport.width, displaySize + 2 * pad);
  const stageH = Math.max(viewport.height, displaySize + 2 * padY);
  const originX = Math.round((stageW - displaySize) / 2);
  const originY = Math.round((stageH - displaySize) / 2);

  // Keep the pinched point under the fingers after each zoom step (scroll is applied post-layout).
  const layoutRef = useRef({ scale, originX, originY });
  useLayoutEffect(() => {
    layoutRef.current = { scale, originX, originY };
    const a = pinchAnchor.current;
    const el = containerRef.current;
    if (!a || !el) return;
    el.scrollLeft = originX + a.lx * scale - a.mx;
    el.scrollTop = originY + a.ly * scale - a.my;
  }, [scale, originX, originY]);

  // Two-finger pinch zooms and pans the pasteboard; one finger stays with Konva (select/drag/draw).
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let start: { dist: number; zoom: number } | null = null;
    const geom = (e: TouchEvent) => {
      const [a, b] = [e.touches[0], e.touches[1]];
      const r = el.getBoundingClientRect();
      return {
        dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        mx: (a.clientX + b.clientX) / 2 - r.left,
        my: (a.clientY + b.clientY) / 2 - r.top,
      };
    };
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      // A one-finger layer drag may have started with the first finger: end it here.
      stageRef.current?.find('.layer').forEach((n) => {
        if (n.isDragging()) n.stopDrag();
      });
      const g = geom(e);
      const { scale: s0, originX: ox, originY: oy } = layoutRef.current;
      start = { dist: g.dist, zoom: s0 };
      pinchAnchor.current = { lx: (el.scrollLeft + g.mx - ox) / s0, ly: (el.scrollTop + g.my - oy) / s0, mx: g.mx, my: g.my };
    };
    const onMove = (e: TouchEvent) => {
      if (!start || e.touches.length !== 2 || !pinchAnchor.current) return;
      e.preventDefault();
      const g = geom(e);
      pinchAnchor.current = { ...pinchAnchor.current, mx: g.mx, my: g.my };
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, (start.zoom * g.dist) / start.dist));
      if (Math.abs(next - layoutRef.current.scale) < 0.002) {
        // Pure two-finger pan.
        const { scale: s, originX: ox, originY: oy } = layoutRef.current;
        el.scrollLeft = ox + pinchAnchor.current.lx * s - g.mx;
        el.scrollTop = oy + pinchAnchor.current.ly * s - g.my;
      } else setZoom(next);
    };
    const onEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        start = null;
        pinchAnchor.current = null;
      }
    };
    el.addEventListener('touchstart', onStart, { passive: false });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, [stageRef]);

  const attachable = useMemo(() => {
    if (cropId || drawId) return '';
    const set = new Set(selectedIds);
    return doc.layers
      .filter((l) => set.has(l.id) && l.visible && !l.locked)
      .map((l) => l.id)
      .join(' ');
  }, [cropId, drawId, selectedIds, doc.layers]);
  const multi = selectedIds.length > 1;
  const keepRatio = view.keepRatio || multi;
  const cropLayer = doc.layers.find((l) => l.id === cropId);
  const drawLayer = doc.layers.find((l) => l.id === drawId);
  const editingLayer = doc.layers.find((l) => l.id === editingTextId);
  const editingText = editingLayer?.type === 'text' ? editingLayer : null;

  // Attach the Transformer to the selected nodes (looked up by id on the stage).
  useEffect(() => {
    const tr = transformerRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;
    const nodes = attachable ? attachable.split(' ').flatMap((id) => stage.findOne<Konva.Group>(`#${id}`) ?? []) : [];
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [attachable, doc.layers, stageRef]);

  const handlers = useMemo<NodeHandlers>(() => {
    const find = (id: string) => stateRef.current.doc.layers.find((l) => l.id === id);
    const queue = (id: LayerId, patch: LayerPatch) => {
      if (!batchRef.current) {
        batchRef.current = new Map();
        queueMicrotask(() => {
          const batch = batchRef.current;
          batchRef.current = null;
          if (batch?.size) dispatch({ type: 'updateLayers', patches: [...batch].map(([pid, p]) => ({ id: pid, patch: p })), commit: true });
        });
      }
      batchRef.current.set(id, { ...batchRef.current.get(id), ...patch });
    };
    return {
      onSelect: (id, e) => {
        grabRef.current = id;
        collapseRef.current = null;
        const evt = e.evt as MouseEvent;
        const toggle = evt.shiftKey || evt.ctrlKey || evt.metaKey;
        const { selectedIds: sel } = stateRef.current;
        if (toggle) dispatch({ type: 'select', id, mode: 'toggle' });
        // Pressing a member of a group keeps the group so it can be dragged together.
        else if (sel.length > 1 && sel.includes(id) && e.type !== 'tap') collapseRef.current = id;
        else dispatch({ type: 'select', id });
      },
      onDblClick: (id) => {
        const layer = find(id);
        if (layer?.type === 'image') dispatch({ type: 'enterCrop', id });
        if (layer?.type === 'text' && !layer.locked) setEditingTextId(id);
        if (layer?.type === 'drawing' && !layer.locked) dispatch({ type: 'enterDraw', id });
      },
      onDragMove: (id, e) => {
        collapseRef.current = null;
        const { view: v, doc: d, selectedIds: sel } = stateRef.current;
        const group = sel.length > 1 && sel.includes(id);
        // Every node of a group fires dragmove; snap once, for the node under the pointer.
        if (group && grabRef.current !== id) return;
        const node = e.target;
        const stage = node.getStage();
        if (!v.snapping || !stage || e.evt.altKey) {
          setGuidesRef.current([]);
          return;
        }
        const moving = group ? sel.flatMap((sid) => stage.findOne(`#${sid}`) ?? []) : [node];
        const box = group ? unionBox(moving.map((n) => logicalRect(n, stage))) : logicalRect(node, stage);
        const others = d.layers
          .filter((l) => (group ? !sel.includes(l.id) : l.id !== id) && l.visible)
          .flatMap((l) => {
            const n = stage.findOne(`#${l.id}`);
            return n ? [logicalRect(n, stage)] : [];
          });
        const targets = mergeTargets(canvasTargets(LOGICAL_SIZE, v.showSafeZone), boxTargets(others));
        const snap = computeSnap(box, targets, SNAP_SCREEN_PX / stage.scaleX());
        if (snap.dx || snap.dy) for (const n of moving) n.position({ x: n.x() + snap.dx, y: n.y() + snap.dy });
        setGuidesRef.current(snap.guides);
      },
      onDragEnd: (id, e) => {
        setGuidesRef.current([]);
        const n = e.target;
        queue(id, { x: n.x(), y: n.y() });
      },
      onTransformEnd: (id, e) => {
        setGuidesRef.current([]);
        const layer = find(id);
        if (!layer) return;
        const n = e.target;
        const sx = Math.abs(n.scaleX());
        const sy = Math.abs(n.scaleY());
        const rotation = ((n.rotation() % 360) + 360) % 360;
        n.scale({ x: 1, y: 1 });
        if (layer.type === 'text') {
          // Corner (uniform) scaling resizes the type; edge drags only change the wrap width.
          const uniform = Math.abs(sx - sy) < 0.01;
          const next = {
            ...layer,
            width: Math.max(MIN_LOGICAL_SIZE, layer.width * sx),
            fontSizePct: uniform ? Math.min(0.6, Math.max(0.01, layer.fontSizePct * sy)) : layer.fontSizePct,
          };
          const height = fittedHeight(next);
          n.offset({ x: next.width / 2, y: height / 2 });
          queue(id, { x: n.x(), y: n.y(), width: next.width, height, fontSizePct: next.fontSizePct, rotation });
          return;
        }
        // Bake scale into width/height so the document never stores scale.
        const width = Math.max(MIN_LOGICAL_SIZE, layer.width * sx);
        const height = Math.max(MIN_LOGICAL_SIZE, layer.height * sy);
        n.offset({ x: width / 2, y: height / 2 });
        queue(id, { x: n.x(), y: n.y(), width, height, rotation });
      },
    };
  }, [dispatch]);

  const logicalPointer = () => {
    const stage = stageRef.current;
    const p = stage?.getPointerPosition();
    if (!stage || !p) return null;
    return { x: (p.x - stage.x()) / stage.scaleX(), y: (p.y - stage.y()) / stage.scaleX() };
  };

  const onStagePointerDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    const t = e.target;
    const s = stateRef.current;
    if (s.cropId && !t.hasName(CROP_GHOST_NAME)) dispatch({ type: 'exitCrop', apply: true });
    if (t !== t.getStage() && !t.hasName('background')) return;
    const p = logicalPointer();
    if (!p || s.drawId) {
      dispatch({ type: 'select', id: null });
      return;
    }
    // Empty canvas or pasteboard: start a rubber band (a plain click clears the selection on release).
    setMarquee({ x0: p.x, y0: p.y, x1: p.x, y1: p.y, add: e.evt.shiftKey || e.evt.ctrlKey || e.evt.metaKey });
    const end = (ev: MouseEvent | TouchEvent) => {
      window.removeEventListener('mouseup', end);
      window.removeEventListener('touchend', end);
      window.removeEventListener('touchcancel', end);
      // Use the release point too (a quick flick may not deliver a move on the stage).
      const m = marqueeRef.current;
      if (m && ev instanceof MouseEvent) {
        stageRef.current?.setPointersPositions(ev);
        const q = logicalPointer();
        if (q) marqueeRef.current = { ...m, x1: q.x, y1: q.y };
      }
      finishMarquee();
    };
    window.addEventListener('mouseup', end);
    window.addEventListener('touchend', end);
    window.addEventListener('touchcancel', end);
  };

  const onStagePointerMove = () => {
    const m = marqueeRef.current;
    const p = m && logicalPointer();
    if (m && p) setMarquee({ ...m, x1: p.x, y1: p.y });
  };

  // Finish the rubber band wherever the pointer is released.
  function finishMarquee() {
    const m = marqueeRef.current;
    const stage = stageRef.current;
    setMarquee(null);
    if (!m || !stage) return;
    const box = { x: Math.min(m.x0, m.x1), y: Math.min(m.y0, m.y1), width: Math.abs(m.x1 - m.x0), height: Math.abs(m.y1 - m.y0) };
    if (box.width * stage.scaleX() < 4 && box.height * stage.scaleX() < 4) {
      if (!m.add) dispatch({ type: 'select', id: null });
      return;
    }
    const ids = stateRef.current.doc.layers
      .filter((l) => l.visible && !l.locked)
      .filter((l) => {
        const n = stage.findOne(`#${l.id}`);
        if (!n) return false;
        // Touching layers count, except ones that enclose the whole box (it was drawn inside them).
        const r = logicalRect(n, stage);
        return overlaps(box, r) && !contains(r, box);
      })
      .map((l) => l.id);
    dispatch({ type: 'selectMany', ids, add: m.add });
  }

  const onStageClick = () => {
    const id = collapseRef.current;
    collapseRef.current = null;
    if (id) dispatch({ type: 'select', id });
  };

  const zoomBy = (factor: number) => setZoom((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, (z ?? fitSize / LOGICAL_SIZE) * factor)));

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      {/* touch-action none: the page never pinch-zooms or scrolls under the canvas; we handle pinch/pan. */}
      <div ref={containerRef} className="relative min-h-0 flex-1 touch-none overflow-auto">
        <div className="absolute top-0 left-0">
          <div className="relative">
            <Stage
              ref={stageRef}
              width={stageW}
              height={stageH}
              x={originX}
              y={originY}
              scaleX={scale}
              scaleY={scale}
              onMouseDown={onStagePointerDown}
              onTouchStart={onStagePointerDown}
              onMouseMove={onStagePointerMove}
              onTouchMove={onStagePointerMove}
              onClick={onStageClick}
            >
              <KLayer name="artwork">
                <BackgroundRect bg={doc.canvas.background} />
                {doc.layers.map((layer) => {
                  switch (layer.type) {
                    case 'image':
                      return <ImageNode key={layer.id} layer={layer} handlers={handlers} cropping={layer.id === cropId} />;
                    case 'text':
                      return <TextNode key={layer.id} layer={layer} handlers={handlers} editing={layer.id === editingTextId} />;
                    case 'drawing':
                      return <DrawingNode key={layer.id} layer={layer} handlers={handlers} drawing={drawId !== null} />;
                    case 'shape':
                      return <ShapeNode key={layer.id} layer={layer} handlers={handlers} />;
                  }
                })}
                <MoodOverlay canvas={doc.canvas} />
              </KLayer>
              <KLayer name={UI_CHROME_NAME}>
                <PasteboardMask scale={scale} />
                {view.showSafeZone && (
                  <Rect
                    x={LOGICAL_SIZE * SAFE_ZONE_INSET}
                    y={LOGICAL_SIZE * SAFE_ZONE_INSET}
                    width={LOGICAL_SIZE * (1 - 2 * SAFE_ZONE_INSET)}
                    height={LOGICAL_SIZE * (1 - 2 * SAFE_ZONE_INSET)}
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth={1 / scale}
                    dash={[6 / scale, 6 / scale]}
                    listening={false}
                  />
                )}
                {view.layout && <SlotGuides slots={emptySlots(slotsFor(view.layout), doc.layers)} scale={scale} />}
                <SnapGuides register={registerGuides} scale={scale} />
                {cropLayer?.type === 'image' && <CropOverlay layer={cropLayer} scale={scale} dispatch={dispatch} />}
                {drawLayer?.type === 'drawing' && (
                  <DrawOverlay key={drawLayer.id} layer={drawLayer} brush={view.brush} scale={scale} dispatch={dispatch} stateRef={stateRef} />
                )}
                {marquee && (
                  <Rect
                    x={Math.min(marquee.x0, marquee.x1)}
                    y={Math.min(marquee.y0, marquee.y1)}
                    width={Math.abs(marquee.x1 - marquee.x0)}
                    height={Math.abs(marquee.y1 - marquee.y0)}
                    fill="rgba(30,215,96,0.08)"
                    stroke="#1ed760"
                    strokeWidth={1 / scale}
                    dash={[4 / scale, 3 / scale]}
                    listening={false}
                  />
                )}
                <Transformer
                  ref={transformerRef}
                  keepRatio={keepRatio}
                  enabledAnchors={keepRatio ? CORNER_ANCHORS : ALL_ANCHORS}
                  flipEnabled={false}
                  rotationSnaps={shift ? ROTATION_SNAPS : []}
                  rotationSnapTolerance={7.5}
                  anchorSize={coarse ? 18 : 9}
                  anchorCornerRadius={2}
                  anchorStroke="#1ed760"
                  borderStroke="#1ed760"
                  anchorFill="#111315"
                  rotateAnchorOffset={coarse ? 26 : 28}
                  boundBoxFunc={(oldBox, newBox) => {
                    const min = MIN_LOGICAL_SIZE * scale;
                    if (Math.abs(newBox.width) < min || Math.abs(newBox.height) < min) return oldBox;
                    // Snap the dragged edges (unrotated layers only; Alt or the snapping toggle turns it off).
                    const tr = transformerRef.current;
                    const stage = tr?.getStage();
                    const anchor = tr?.getActiveAnchor() ?? '';
                    const { view: v, doc: d, selectedIds: sel } = stateRef.current;
                    const turned = Math.abs(Math.sin(newBox.rotation)) > 1e-3 || Math.cos(newBox.rotation) < 0;
                    if (!stage || !v.snapping || altRef.current || !anchor || anchor === 'rotater' || turned) {
                      setGuidesRef.current([]);
                      return newBox;
                    }
                    const s = stage.scaleX();
                    const others = d.layers
                      .filter((l) => !sel.includes(l.id) && l.visible)
                      .flatMap((l) => {
                        const n = stage.findOne(`#${l.id}`);
                        return n ? [logicalRect(n, stage)] : [];
                      });
                    const targets = mergeTargets(canvasTargets(LOGICAL_SIZE, v.showSafeZone), boxTargets(others));
                    const logical = { x: (newBox.x - stage.x()) / s, y: (newBox.y - stage.y()) / s, width: newBox.width / s, height: newBox.height / s };
                    const r = snapResize(logical, anchor, targets, SNAP_SCREEN_PX / s, keepRatio);
                    setGuidesRef.current(r.guides);
                    return { ...newBox, x: r.box.x * s + stage.x(), y: r.box.y * s + stage.y(), width: r.box.width * s, height: r.box.height * s };
                  }}
                />
              </KLayer>
            </Stage>
            {editingText && (
              <TextEditorOverlay
                key={editingText.id}
                layer={editingText}
                scale={scale}
                originX={originX}
                originY={originY}
                onCancel={() => setEditingTextId(null)}
                onCommit={(text) => {
                  setEditingTextId(null);
                  if (!text.trim()) dispatch({ type: 'deleteLayer', id: editingText.id });
                  else if (text !== editingText.text)
                    dispatch({ type: 'updateLayer', id: editingText.id, patch: { text, height: fittedHeight({ ...editingText, text }) }, commit: true });
                }}
              />
            )}
          </div>
        </div>
      </div>
      {drawLayer && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#1A1D21]/95 px-3 py-1.5 text-xs text-neutral-300 shadow-lg ring-1 ring-white/10">
          {coarse ? (
            <>Draw with one finger · pinch to zoom</>
          ) : (
            <>
              Drawing on “{drawLayer.name}” · <kbd className="text-white">B</kbd> pen · <kbd className="text-white">E</kbd> eraser ·{' '}
              <kbd className="text-white">Esc</kbd> done
            </>
          )}
        </div>
      )}
      {cropLayer && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#1A1D21]/95 px-3 py-1.5 text-xs text-neutral-300 shadow-lg ring-1 ring-white/10">
          {coarse ? (
            <>Crop: drag to pan · zoom with the slider below</>
          ) : (
            <>
              Crop: drag to pan · scroll to zoom · <kbd className="text-white">Enter</kbd> done · <kbd className="text-white">Esc</kbd> cancel
            </>
          )}
        </div>
      )}
      {coarse ? (
        // Touch: pinch zooms; only offer a way back once zoomed.
        zoom !== null && (
          <button
            className="icon-btn absolute right-2 bottom-2 border border-white/10 bg-[#1A1D21]/95 shadow-lg"
            title="Fit to view"
            onClick={() => setZoom(null)}
          >
            <Maximize size={16} />
          </button>
        )
      ) : (
        <div className="pointer-events-auto absolute right-3 bottom-3 flex items-center gap-1 rounded-lg border border-white/10 bg-[#1A1D21]/95 p-1 text-xs text-neutral-300 shadow-lg">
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
      )}
    </div>
  );
}
