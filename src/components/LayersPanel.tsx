/**
 * Layers stack, top of list = top of canvas. Rows are drag-sortable (pointer + keyboard via dnd-kit);
 * the z-order arrow buttons remain for precise moves.
 */
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { restrictToParentElement, restrictToVertical } from './dndModifiers';
import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Eye, EyeOff, GripVertical, Image as ImageIcon, Lock, PenLine, Shapes, Trash2, Type, Unlock } from 'lucide-react';
import { useState } from 'react';
import { useAsset } from '../state/assetCache';
import { useEditor } from '../state/editorContext';
import type { Layer } from '../types/project';

function Thumb({ layer }: { layer: Layer }) {
  const asset = useAsset(layer.type === 'image' ? layer.assetId : '');
  if (layer.type !== 'image') {
    return (
      <div className="grid h-8 w-8 shrink-0 place-items-center rounded bg-[#2a2e34] text-neutral-300">
        {layer.type === 'text' ? <Type size={14} /> : layer.type === 'shape' ? <Shapes size={14} /> : <PenLine size={14} />}
      </div>
    );
  }
  return asset?.thumbUrl ? (
    <img src={asset.thumbUrl} alt="" className="h-8 w-8 shrink-0 rounded object-cover" draggable={false} />
  ) : (
    <div className="grid h-8 w-8 shrink-0 place-items-center rounded bg-[#2a2e34] text-neutral-500">
      <ImageIcon size={14} />
    </div>
  );
}

function LayerRow({ layer }: { layer: Layer }) {
  const { state, dispatch } = useEditor();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(layer.name);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: layer.id, disabled: editing });
  const active = state.selectedIds.includes(layer.id);

  const commitName = () => {
    const name = draft.trim();
    if (name && name !== layer.name) dispatch({ type: 'updateLayer', id: layer.id, patch: { name }, commit: true });
    setEditing(false);
  };

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-label={`Layer ${layer.name}`}
      className={`group relative flex cursor-grab items-center gap-1.5 rounded-md py-1 pr-1 pl-0.5 outline-none select-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-[#1ed760] ${
        active ? 'bg-[#1ed760]/12 ring-1 ring-[#1ed760]/40' : 'hover:bg-white/5'
      } ${isDragging ? 'z-10 bg-[#2a2e34] shadow-xl' : ''} ${layer.visible ? '' : 'opacity-50'}`}
      aria-selected={active}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey) dispatch({ type: 'select', id: layer.id, mode: 'toggle' });
        else if (e.shiftKey && state.selectedId) {
          // Range from the primary selection to this row, in panel order.
          const ids = state.doc.layers.map((l) => l.id);
          const [a, b] = [ids.indexOf(state.selectedId), ids.indexOf(layer.id)].sort((x, y) => x - y);
          const range = ids.slice(a, b + 1).filter((id) => id !== state.selectedId);
          dispatch({ type: 'selectMany', ids: [...range, state.selectedId] });
        } else dispatch({ type: 'select', id: layer.id });
      }}
    >
      <GripVertical size={13} className="shrink-0 text-neutral-600 group-hover:text-neutral-400" />
      <Thumb layer={layer} />
      {editing ? (
        <input
          autoFocus
          className="field min-w-0 flex-1 py-0.5 text-xs"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitName}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') commitName();
            if (e.key === 'Escape') setEditing(false);
          }}
        />
      ) : (
        <span
          className="min-w-0 flex-1 truncate text-xs"
          title="Double-click to rename"
          onDoubleClick={(e) => {
            e.stopPropagation();
            setDraft(layer.name);
            setEditing(true);
          }}
        >
          {layer.name}
        </span>
      )}
      <button
        className="icon-btn h-6 w-6"
        title={layer.visible ? 'Hide' : 'Show'}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          dispatch({ type: 'updateLayer', id: layer.id, patch: { visible: !layer.visible }, commit: true });
        }}
      >
        {layer.visible ? <Eye size={13} /> : <EyeOff size={13} />}
      </button>
      <button
        className="icon-btn h-6 w-6"
        title={layer.locked ? 'Unlock' : 'Lock'}
        aria-pressed={layer.locked}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          dispatch({ type: 'updateLayer', id: layer.id, patch: { locked: !layer.locked }, commit: true });
        }}
      >
        {layer.locked ? <Lock size={13} /> : <Unlock size={13} />}
      </button>
    </li>
  );
}

export function LayersPanel() {
  const { state, dispatch } = useEditor();
  const { layers } = state.doc;
  const selected = state.selectedIds.length > 0;
  const deletable = layers.filter((l) => state.selectedIds.includes(l.id) && !l.locked).map((l) => l.id);
  const topDown = [...layers].reverse();
  const sensors = useSensors(
    // A few px of movement before dragging, so clicks still select.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = layers.findIndex((l) => l.id === active.id);
    const to = layers.findIndex((l) => l.id === over.id);
    if (from >= 0 && to >= 0) dispatch({ type: 'moveLayer', fromIndex: from, toIndex: to });
  };

  return (
    <>
      <div className="flex items-center justify-between px-3 pt-3 pb-1">
        <span className="label">Layers</span>
        <span className="text-[11px] text-neutral-500">{state.selectedIds.length > 1 ? `${state.selectedIds.length} of ${layers.length} selected` : layers.length}</span>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVertical, restrictToParentElement]} onDragEnd={onDragEnd}>
        <SortableContext items={topDown.map((l) => l.id)} strategy={verticalListSortingStrategy}>
          <ul className="relative min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
            {topDown.length === 0 && <li className="px-2 py-6 text-center text-xs text-neutral-500">No layers yet — start blank or add a photo.</li>}
            {topDown.map((layer) => (
              <LayerRow key={layer.id} layer={layer} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>

      <div className="flex items-center justify-between border-t border-white/5 p-2">
        {(
          [
            ['front', ArrowUpToLine, 'Bring to front'],
            ['forward', ArrowUp, 'Bring forward ( ] )'],
            ['backward', ArrowDown, 'Send backward ( [ )'],
            ['back', ArrowDownToLine, 'Send to back'],
          ] as const
        ).map(([op, Icon, title]) => (
          <button key={op} className="icon-btn" title={title} disabled={!selected} onClick={() => dispatch({ type: 'zOrder', ids: state.selectedIds, op })}>
            <Icon size={15} />
          </button>
        ))}
        <button className="icon-btn hover:!text-red-400" title="Delete (Del)" disabled={!deletable.length} onClick={() => dispatch({ type: 'deleteLayers', ids: deletable })}>
          <Trash2 size={15} />
        </button>
      </div>
    </>
  );
}
