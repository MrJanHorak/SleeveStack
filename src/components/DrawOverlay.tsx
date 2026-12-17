/**
 * Draw mode (ui-chrome, never exported). A transparent catcher over the whole pasteboard takes
 * mouse, pen and touch input; the live stroke is drawn imperatively in a group that mirrors the
 * target drawing's transform, and committed as ONE history entry on release.
 * The eraser removes whole strokes it touches (transient while dragging, one commit on release).
 */
import type Konva from 'konva';
import { useEffect, useRef, useState, type Dispatch, type RefObject } from 'react';
import { Circle, Group, Line, Rect } from 'react-konva';
import type { EditorAction, EditorState } from '../state/editorStore';
import type { BrushSettings, DrawingLayer } from '../types/project';
import { appendPoint, eraseAt, finalizePoints, toDrawingSpace, viewBoxScale } from '../utils/drawing';
import { strokeProps } from './nodes/DrawingNode';

const CATCH = 20000;

export function DrawOverlay({
  layer,
  brush,
  scale,
  dispatch,
  stateRef,
}: {
  layer: DrawingLayer;
  brush: BrushSettings;
  scale: number;
  dispatch: Dispatch<EditorAction>;
  stateRef: RefObject<EditorState>;
}) {
  const liveRef = useRef<Konva.Line>(null);
  /** `erased`: the eraser removed something this gesture (only then is there anything to commit/revert). */
  const active = useRef<{ pointerId: number; points: number[]; erasing: boolean; erased: boolean } | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const vbScale = viewBoxScale(layer);
  const eraser = brush.tool === 'eraser';

  // Stop the browser from scrolling/zooming the page while drawing with a finger or pen.
  useEffect(() => {
    const el = liveRef.current?.getStage()?.container();
    if (!el) return;
    const prev = el.style.touchAction;
    el.style.touchAction = 'none';
    return () => {
      el.style.touchAction = prev;
    };
  }, []);

  const current = (): DrawingLayer | null => {
    const l = stateRef.current.doc.layers.find((x) => x.id === layer.id);
    return l?.type === 'drawing' ? l : null;
  };

  const logicalPointer = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const stage = e.target.getStage();
    const p = stage?.getPointerPosition();
    if (!stage || !p) return null;
    return { x: (p.x - stage.x()) / stage.scaleX(), y: (p.y - stage.y()) / stage.scaleY() };
  };

  const erase = (lx: number, ly: number) => {
    const l = current();
    if (!l) return;
    const pt = toDrawingSpace(l, lx, ly);
    const next = eraseAt(l.strokes, pt.x, pt.y, brush.size / 2 / viewBoxScale(l));
    if (next === l.strokes) return;
    if (active.current) active.current.erased = true;
    dispatch({ type: 'updateLayer', id: l.id, patch: { strokes: next }, commit: false });
  };

  const finish = () => {
    const a = active.current;
    active.current = null;
    if (!a) return;
    if (a.erasing) {
      if (a.erased) dispatch({ type: 'commit' });
      return;
    }
    const l = current();
    liveRef.current?.points([]);
    liveRef.current?.getLayer()?.batchDraw();
    if (!l || a.points.length < 2) return;
    const stroke = {
      tool: brush.tool === 'marker' ? ('marker' as const) : ('pen' as const),
      color: brush.color,
      width: Math.round((brush.size / viewBoxScale(l)) * 10) / 10,
      opacity: brush.opacity,
      points: finalizePoints(a.points),
    };
    dispatch({ type: 'updateLayer', id: l.id, patch: { strokes: [...l.strokes, stroke] }, commit: true });
  };

  // Releasing outside the stage must still end the stroke.
  useEffect(() => {
    const up = (e: PointerEvent) => {
      if (active.current?.pointerId === e.pointerId) finish();
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  });

  /** A second finger means pinch/pan, not drawing: drop the stroke in progress. */
  const cancel = () => {
    const a = active.current;
    active.current = null;
    if (!a) return;
    if (a.erased) dispatch({ type: 'revert' });
    liveRef.current?.points([]);
    liveRef.current?.getLayer()?.batchDraw();
  };

  const onDown = (e: Konva.KonvaEventObject<PointerEvent>) => {
    if (active.current && e.evt.pointerType === 'touch' && e.evt.pointerId !== active.current.pointerId) {
      cancel();
      return;
    }
    if (active.current || (e.evt.pointerType === 'mouse' && e.evt.button !== 0)) return;
    const p = logicalPointer(e);
    const l = current();
    if (!p || !l) return;
    e.evt.preventDefault();
    if (eraser) {
      active.current = { pointerId: e.evt.pointerId, points: [], erasing: true, erased: false };
      erase(p.x, p.y);
      return;
    }
    const pt = toDrawingSpace(l, p.x, p.y);
    active.current = { pointerId: e.evt.pointerId, points: [Math.round(pt.x * 10) / 10, Math.round(pt.y * 10) / 10], erasing: false, erased: false };
    liveRef.current?.points(finalizePoints(active.current.points));
    liveRef.current?.getLayer()?.batchDraw();
  };

  const onMove = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const p = logicalPointer(e);
    if (!p) return;
    if (e.evt.pointerType !== 'touch') setCursor(p);
    const a = active.current;
    if (!a || a.pointerId !== e.evt.pointerId) return;
    if (a.erasing) {
      erase(p.x, p.y);
      return;
    }
    const l = current();
    if (!l) return;
    const pt = toDrawingSpace(l, p.x, p.y);
    // ~1 screen px between samples, expressed in viewBox units.
    a.points = appendPoint(a.points, pt.x, pt.y, 1 / scale / viewBoxScale(l));
    liveRef.current?.points(a.points);
    liveRef.current?.getLayer()?.batchDraw();
  };

  const liveStroke = {
    tool: brush.tool === 'marker' ? ('marker' as const) : ('pen' as const),
    color: brush.color,
    width: brush.size / vbScale,
    opacity: brush.opacity,
  };

  return (
    <>
      <Rect
        name="draw-catcher"
        x={-CATCH}
        y={-CATCH}
        width={2 * CATCH}
        height={2 * CATCH}
        fill="transparent"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerLeave={() => setCursor(null)}
        onMouseEnter={(e) => e.target.getStage()?.container().style.setProperty('cursor', 'crosshair')}
        onMouseLeave={(e) => e.target.getStage()?.container().style.setProperty('cursor', 'default')}
      />
      <Group x={layer.x} y={layer.y} offsetX={layer.width / 2} offsetY={layer.height / 2} rotation={layer.rotation} listening={false}>
        <Group scaleX={layer.width / layer.viewBox.width} scaleY={layer.height / layer.viewBox.height}>
          <Line ref={liveRef} name="draw-live" points={[]} {...strokeProps(liveStroke)} />
        </Group>
      </Group>
      {cursor && (
        <Circle
          x={cursor.x}
          y={cursor.y}
          radius={Math.max(brush.size / 2, 2 / scale)}
          stroke={eraser ? '#ff6b6b' : 'rgba(255,255,255,0.9)'}
          strokeWidth={1 / scale}
          shadowColor="#000"
          shadowBlur={2 / scale}
          shadowOpacity={0.8}
          dash={eraser ? [4 / scale, 3 / scale] : undefined}
          listening={false}
        />
      )}
    </>
  );
}
