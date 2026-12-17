import { Copy, Crosshair, Link2, Link2Off } from 'lucide-react';
import { useEditor } from '../state/editorContext';
import { LOGICAL_SIZE } from '../types/project';
import { Slider } from './ui/Slider';

export function Inspector() {
  const { state, dispatch } = useEditor();
  const layer = state.doc.layers.find((l) => l.id === state.selectedId);
  const commit = () => dispatch({ type: 'commit' });

  return (
    <section className="space-y-4 p-3">
      <div className="flex items-center justify-between">
        <span className="label">{layer ? 'Layer' : 'Canvas'}</span>
        <button
          className="icon-btn"
          aria-pressed={!state.view.keepRatio}
          title={state.view.keepRatio ? 'Aspect ratio locked (click for free resize)' : 'Free resize (click to lock aspect ratio)'}
          onClick={() => dispatch({ type: 'setView', patch: { keepRatio: !state.view.keepRatio } })}
        >
          {state.view.keepRatio ? <Link2 size={15} /> : <Link2Off size={15} />}
        </button>
      </div>

      {!layer && <p className="text-xs leading-relaxed text-neutral-500">Select a layer to edit it. Logical canvas is {LOGICAL_SIZE} × {LOGICAL_SIZE}.</p>}

      {layer && (
        <>
          <div className="grid grid-cols-4 gap-1 text-center text-[11px] tabular-nums text-neutral-400">
            {(
              [
                ['X', layer.x],
                ['Y', layer.y],
                ['W', layer.width],
                ['H', layer.height],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="rounded bg-black/25 px-1 py-1">
                <span className="text-neutral-600">{k} </span>
                {Math.round(v)}
              </div>
            ))}
          </div>
          <Slider
            label="Opacity"
            value={layer.opacity}
            min={0}
            max={1}
            format={(v) => `${Math.round(v * 100)}%`}
            onChange={(opacity) => dispatch({ type: 'updateLayer', id: layer.id, patch: { opacity }, commit: false })}
            onCommit={commit}
          />
          <Slider
            label="Rotation"
            value={layer.rotation}
            min={0}
            max={359}
            step={1}
            format={(v) => `${Math.round(v)}°`}
            onChange={(rotation) => dispatch({ type: 'updateLayer', id: layer.id, patch: { rotation }, commit: false })}
            onCommit={commit}
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              className="btn justify-center"
              onClick={() => dispatch({ type: 'updateLayer', id: layer.id, patch: { x: LOGICAL_SIZE / 2, y: LOGICAL_SIZE / 2 }, commit: true })}
            >
              <Crosshair size={14} /> Center
            </button>
            <button className="btn justify-center" onClick={() => dispatch({ type: 'duplicateLayer', id: layer.id })}>
              <Copy size={14} /> Duplicate
            </button>
          </div>
        </>
      )}
    </section>
  );
}
