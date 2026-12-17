import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Lock,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import { useRef } from 'react';
import { useAsset } from '../state/assetCache';
import { useEditor } from '../state/editorContext';
import type { Layer } from '../types/project';

function Thumb({ layer }: { layer: Layer }) {
  const asset = useAsset(layer.type === 'image' ? layer.assetId : '');
  if (layer.type === 'text') {
    return (
      <div className="grid h-8 w-8 shrink-0 place-items-center rounded bg-[#2a2e34] text-neutral-300">
        <Type size={14} />
      </div>
    );
  }
  return asset?.thumbUrl ? (
    <img src={asset.thumbUrl} alt="" className="h-8 w-8 shrink-0 rounded object-cover" draggable={false} />
  ) : (
    <div className="h-8 w-8 shrink-0 rounded bg-[#2a2e34]" />
  );
}

export function LeftPanel({ onImportFiles, importing }: { onImportFiles: (files: File[]) => void; importing: boolean }) {
  const { state, dispatch } = useEditor();
  const inputRef = useRef<HTMLInputElement>(null);
  const { layers } = state.doc;
  const selected = layers.find((l) => l.id === state.selectedId);
  const topDown = [...layers].reverse();

  return (
    <aside className="panel flex w-64 shrink-0 flex-col border-r">
      <div className="space-y-2 border-b border-white/5 p-3">
        <button className="btn w-full justify-center py-2" onClick={() => inputRef.current?.click()} disabled={importing}>
          {importing ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
          Add images
        </button>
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
        <p className="text-center text-[11px] leading-snug text-neutral-500">or drop / paste (Ctrl+V) images anywhere</p>
      </div>

      <div className="flex items-center justify-between px-3 pt-3 pb-1">
        <span className="label">Layers</span>
        <span className="text-[11px] text-neutral-500">{layers.length}</span>
      </div>

      <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
        {topDown.length === 0 && <li className="px-2 py-6 text-center text-xs text-neutral-500">No layers yet — start blank or add a photo.</li>}
        {topDown.map((layer) => {
          const active = layer.id === state.selectedId;
          return (
            <li
              key={layer.id}
              className={`group flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 ${active ? 'bg-[#1ed760]/12 ring-1 ring-[#1ed760]/40' : 'hover:bg-white/5'} ${layer.visible ? '' : 'opacity-50'}`}
              onClick={() => dispatch({ type: 'select', id: layer.id })}
            >
              <Thumb layer={layer} />
              <span className="min-w-0 flex-1 truncate text-xs">{layer.name}</span>
              <button
                className="icon-btn h-6 w-6"
                title={layer.visible ? 'Hide' : 'Show'}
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
                onClick={(e) => {
                  e.stopPropagation();
                  dispatch({ type: 'updateLayer', id: layer.id, patch: { locked: !layer.locked }, commit: true });
                }}
              >
                {layer.locked ? <Lock size={13} /> : <Unlock size={13} />}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center justify-between border-t border-white/5 p-2">
        {(
          [
            ['front', ArrowUpToLine, 'Bring to front'],
            ['forward', ArrowUp, 'Bring forward ( ] )'],
            ['backward', ArrowDown, 'Send backward ( [ )'],
            ['back', ArrowDownToLine, 'Send to back'],
          ] as const
        ).map(([op, Icon, title]) => (
          <button key={op} className="icon-btn" title={title} disabled={!selected} onClick={() => selected && dispatch({ type: 'zOrder', id: selected.id, op })}>
            <Icon size={15} />
          </button>
        ))}
        <button className="icon-btn hover:!text-red-400" title="Delete layer" disabled={!selected} onClick={() => selected && dispatch({ type: 'deleteLayer', id: selected.id })}>
          <Trash2 size={15} />
        </button>
      </div>
    </aside>
  );
}
