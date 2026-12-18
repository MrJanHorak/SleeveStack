import { ImagePlus, Loader2, PenLine, Shapes, Type } from 'lucide-react';
import { useRef, useState } from 'react';
import { useEditor } from '../state/editorContext';
import { createShapeLayer, createTextLayer } from '../state/factories';
import { fittedHeight } from '../utils/textLayout';
import { shapeKindPatch } from '../utils/shapeGeometry';
import type { ShapeKind } from '../types/project';
import { ShapeIcon, SHAPE_KINDS } from './ShapeIcon';
import { LayersPanel } from './LayersPanel';

export function LeftPanel({ onImportFiles, importing, embedded = false }: { onImportFiles: (files: File[]) => void; importing: boolean; embedded?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { state, dispatch } = useEditor();
  const [picking, setPicking] = useState(false);
  const addShape = (kind: ShapeKind) => {
    const n = state.doc.layers.filter((l) => l.type === 'shape').length;
    const base = createShapeLayer({ name: SHAPE_KINDS.find((k) => k.kind === kind)?.label ?? 'Shape', x: 540 + (n % 4) * 40, y: 540 + (n % 4) * 40 });
    dispatch({ type: 'addLayers', layers: [kind === 'rect' ? base : { ...base, ...shapeKindPatch(base, kind) }] });
    setPicking(false);
  };
  const addText = () => {
    // Stack new titles downward a little so repeated clicks don't overlap exactly.
    const n = state.doc.layers.filter((l) => l.type === 'text').length;
    const layer = createTextLayer({ y: 540 + (n % 4) * 120 });
    dispatch({ type: 'addLayers', layers: [{ ...layer, height: fittedHeight(layer) }] });
  };

  return (
    <aside className={embedded ? 'flex min-h-0 flex-col' : 'panel flex w-64 shrink-0 flex-col border-r'}>
      <div className="space-y-2 border-b border-white/5 p-3">
        <div className="grid grid-cols-2 gap-2">
          <button className="btn justify-center py-2" onClick={() => inputRef.current?.click()} disabled={importing}>
            {importing ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
            Images
          </button>
          <button className="btn justify-center py-2" onClick={addText}>
            <Type size={15} /> Text
          </button>
          <button
            className="btn justify-center py-2"
            title="Draw on a new transparent layer (B)"
            aria-pressed={state.drawId !== null}
            onClick={() => dispatch(state.drawId ? { type: 'exitDraw' } : { type: 'enterDraw' })}
          >
            <PenLine size={15} /> Draw
          </button>
          <button
            className="btn justify-center py-2"
            title="Add a shape: rectangle, ellipse, line, star, heart, polygon, wave or arc"
            aria-expanded={picking}
            onClick={() => setPicking((p) => !p)}
          >
            <Shapes size={15} /> Shape
          </button>
        </div>
        {picking && (
          <div className="grid grid-cols-4 gap-1" role="group" aria-label="Add shape">
            {SHAPE_KINDS.map(({ kind, label }) => (
              <button key={kind} className="btn justify-center py-2" title={`Add ${label.toLowerCase()}`} aria-label={`Add ${label.toLowerCase()}`} onClick={() => addShape(kind)}>
                <ShapeIcon kind={kind} size={20} />
              </button>
            ))}
          </div>
        )}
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
        {!embedded && <p className="text-center text-[11px] leading-snug text-neutral-500">or drop / paste (Ctrl+V) images anywhere</p>}
      </div>
      <LayersPanel />
    </aside>
  );
}
