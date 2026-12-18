import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  Copy,
  Trash2,
} from 'lucide-react';
import { useEditor } from '../state/editorContext';
import { selectedLayers } from '../state/editorStore';
import type { AlignOp, DistributeAxis } from '../utils/align';
import { Section } from './ui/fields';

const ALIGN: [AlignOp, typeof AlignStartVertical, string][] = [
  ['left', AlignStartVertical, 'left edges'],
  ['hcenter', AlignCenterVertical, 'horizontal centres'],
  ['right', AlignEndVertical, 'right edges'],
  ['top', AlignStartHorizontal, 'top edges'],
  ['vcenter', AlignCenterHorizontal, 'vertical centres'],
  ['bottom', AlignEndHorizontal, 'bottom edges'],
];

const DISTRIBUTE: [DistributeAxis, typeof AlignStartVertical, string][] = [
  ['horizontal', AlignHorizontalDistributeCenter, 'Space evenly left to right'],
  ['vertical', AlignVerticalDistributeCenter, 'Space evenly top to bottom'],
];

/** Align buttons: one layer aligns to the canvas, several to each other (plus distribute). */
export function AlignButtons() {
  const { state, dispatch } = useEditor();
  const movable = selectedLayers(state).filter((l) => !l.locked);
  const single = movable.length === 1;
  return (
    <div className="flex flex-wrap items-center gap-0.5" role="group" aria-label="Align">
      {ALIGN.map(([op, Icon, what]) => (
        <button
          key={op}
          className="icon-btn h-7 w-7"
          title={single ? `Align to canvas ${what.replace(' edges', '').replace('centres', 'centre')}` : `Align ${what}`}
          aria-label={single ? `Align to canvas: ${what}` : `Align ${what}`}
          disabled={!movable.length}
          onClick={() => dispatch({ type: 'align', op })}
        >
          <Icon size={15} />
        </button>
      ))}
      {!single && (
        <>
          <span className="mx-1 h-4 w-px bg-white/10" />
          {DISTRIBUTE.map(([axis, Icon, title]) => (
            <button
              key={axis}
              className="icon-btn h-7 w-7"
              title={movable.length < 3 ? `${title} (needs 3 or more layers)` : title}
              aria-label={title}
              disabled={movable.length < 3}
              onClick={() => dispatch({ type: 'distribute', axis })}
            >
              <Icon size={15} />
            </button>
          ))}
        </>
      )}
    </div>
  );
}

/** Inspector body while several layers are selected. */
export function MultiSection() {
  const { state, dispatch } = useEditor();
  const layers = selectedLayers(state);
  const unlocked = layers.filter((l) => !l.locked).map((l) => l.id);
  return (
    <Section title={`${layers.length} layers selected`}>
      <AlignButtons />
      <div className="grid grid-cols-2 gap-1.5">
        <button className="btn justify-center px-1" title="Duplicate (Ctrl+D)" onClick={() => dispatch({ type: 'duplicateLayers', ids: state.selectedIds })}>
          <Copy size={13} /> Duplicate
        </button>
        <button
          className="btn justify-center px-1 hover:!text-red-400"
          title="Delete (Del)"
          disabled={!unlocked.length}
          onClick={() => dispatch({ type: 'deleteLayers', ids: unlocked })}
        >
          <Trash2 size={13} /> Delete
        </button>
      </div>
      <p className="text-[11px] leading-relaxed text-neutral-500">
        Drag any of them to move the group. Shift-click a layer to add or remove it; Esc clears.
      </p>
    </Section>
  );
}
