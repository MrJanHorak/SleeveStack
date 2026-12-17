import { Check, Copy, Crop, Crosshair, FlipHorizontal2, FlipVertical2, Link2, Link2Off, Maximize2, Minimize2, X } from 'lucide-react';
import { useEditor } from '../state/editorContext';
import type { ImagePatch, LayerPatch } from '../state/editorStore';
import { BLEND_MODES, LOGICAL_SIZE, type BlendMode, type ImageLayer, type Layer } from '../types/project';
import { cropCenter, cropZoom, makeCrop, MAX_CROP_ZOOM, MIN_CROP_ZOOM, zoomCrop } from '../utils/cropMath';
import { ColorField, NumberField, Section, Toggle } from './ui/fields';
import { Slider } from './ui/Slider';

function useLayerDispatch(layer: Layer) {
  const { dispatch } = useEditor();
  return {
    live: (patch: LayerPatch) => dispatch({ type: 'updateLayer', id: layer.id, patch, commit: false }),
    set: (patch: LayerPatch) => dispatch({ type: 'updateLayer', id: layer.id, patch, commit: true }),
    commit: () => dispatch({ type: 'commit' }),
  };
}

function TransformSection({ layer }: { layer: Layer }) {
  const { state, dispatch } = useEditor();
  const { set } = useLayerDispatch(layer);
  const keep = state.view.keepRatio;
  const ratio = layer.width / layer.height;
  return (
    <Section
      title="Layer"
      action={
        <button
          className="icon-btn"
          aria-pressed={!keep}
          title={keep ? 'Aspect ratio locked — click for free resize' : 'Free resize — click to lock aspect ratio'}
          onClick={() => dispatch({ type: 'setView', patch: { keepRatio: !keep } })}
        >
          {keep ? <Link2 size={15} /> : <Link2Off size={15} />}
        </button>
      }
    >
      <div className="grid grid-cols-2 gap-1.5">
        <NumberField label="X" value={layer.x} onCommit={(x) => set({ x })} />
        <NumberField label="Y" value={layer.y} onCommit={(y) => set({ y })} />
        <NumberField label="W" value={layer.width} onCommit={(w) => w >= 1 && set(keep ? { width: w, height: w / ratio } : { width: w })} />
        <NumberField label="H" value={layer.height} onCommit={(h) => h >= 1 && set(keep ? { height: h, width: h * ratio } : { height: h })} />
        <NumberField label="R" suffix="°" value={layer.rotation} onCommit={(r) => set({ rotation: ((r % 360) + 360) % 360 })} />
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        <button className="btn justify-center px-1" title="Center on canvas" onClick={() => dispatch({ type: 'quickLayout', id: layer.id, mode: 'center' })}>
          <Crosshair size={13} /> Center
        </button>
        <button className="btn justify-center px-1" title="Fit inside the square" onClick={() => dispatch({ type: 'quickLayout', id: layer.id, mode: 'fit' })}>
          <Minimize2 size={13} /> Fit
        </button>
        <button className="btn justify-center px-1" title="Fill the canvas (cover, no stretch)" onClick={() => dispatch({ type: 'quickLayout', id: layer.id, mode: 'fill' })}>
          <Maximize2 size={13} /> Fill
        </button>
        <button className="btn justify-center px-1" title="Duplicate (Ctrl+D)" onClick={() => dispatch({ type: 'duplicateLayer', id: layer.id })}>
          <Copy size={13} /> Copy
        </button>
        {layer.type === 'image' && (
          <>
            <button className="btn justify-center px-1" title="Flip horizontally" aria-pressed={layer.flipX} onClick={() => set({ flipX: !layer.flipX })}>
              <FlipHorizontal2 size={13} /> Flip H
            </button>
            <button className="btn justify-center px-1" title="Flip vertically" aria-pressed={layer.flipY} onClick={() => set({ flipY: !layer.flipY })}>
              <FlipVertical2 size={13} /> Flip V
            </button>
          </>
        )}
      </div>
    </Section>
  );
}

function AppearanceSection({ layer }: { layer: Layer }) {
  const { live, set, commit } = useLayerDispatch(layer);
  return (
    <Section title="Appearance">
      <Slider label="Opacity" value={layer.opacity} min={0} max={1} format={(v) => `${Math.round(v * 100)}%`} onChange={(opacity) => live({ opacity })} onCommit={commit} />
      <label className="flex items-center justify-between gap-2 text-xs text-neutral-400">
        Blend
        <select className="field w-36" value={layer.blendMode} onChange={(e) => set({ blendMode: e.target.value as BlendMode })}>
          {BLEND_MODES.map((b) => (
            <option key={b.value} value={b.value}>
              {b.label}
            </option>
          ))}
        </select>
      </label>
    </Section>
  );
}

function ImageStyleSection({ layer }: { layer: ImageLayer }) {
  const { state, dispatch } = useEditor();
  const { live, set, commit } = useLayerDispatch(layer);
  const maxRadius = Math.round(Math.min(layer.width, layer.height) / 2);
  const meta = state.doc.assets[layer.assetId];

  const presets: { label: string; patch: () => ImagePatch }[] = [
    { label: 'Plain', patch: () => ({ cornerRadius: 0, stroke: { ...layer.stroke, width: 0 }, shadow: false }) },
    { label: 'Card', patch: () => ({ cornerRadius: Math.round(Math.min(layer.width, layer.height) * 0.06), stroke: { ...layer.stroke, width: 0 }, shadow: true }) },
    {
      label: 'Polaroid',
      patch: () => ({ cornerRadius: 4, stroke: { color: '#f5f2ea', width: Math.round(Math.min(layer.width, layer.height) * 0.05) }, shadow: true }),
    },
    {
      label: 'Circle',
      patch: () => {
        const d = Math.min(layer.width, layer.height);
        const crop = meta ? makeCrop(meta.width, meta.height, d, d, 1, cropCenter(layer.crop)) : layer.crop;
        return { width: d, height: d, crop, cornerRadius: d / 2 };
      },
    },
  ];

  return (
    <Section
      title="Image"
      action={
        <button className="btn px-2 py-1 text-xs" title="Crop (double-click / Enter)" onClick={() => dispatch({ type: 'enterCrop', id: layer.id })} disabled={layer.locked}>
          <Crop size={13} /> Crop
        </button>
      }
    >
      <div className="grid grid-cols-4 gap-1">
        {presets.map((p) => (
          <button key={p.label} className="btn justify-center px-1 py-1 text-[11px]" onClick={() => set(p.patch())}>
            {p.label}
          </button>
        ))}
      </div>
      <Slider
        label="Corner radius"
        value={Math.min(layer.cornerRadius, maxRadius)}
        min={0}
        max={maxRadius}
        step={1}
        format={(v) => (v >= maxRadius ? 'Round' : `${Math.round(v)}px`)}
        onChange={(cornerRadius) => live({ cornerRadius })}
        onCommit={commit}
      />
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Slider
            label="Border"
            value={layer.stroke.width}
            min={0}
            max={80}
            step={1}
            format={(v) => `${Math.round(v)}px`}
            onChange={(width) => live({ stroke: { ...layer.stroke, width } })}
            onCommit={commit}
          />
        </div>
        <ColorField title="Border colour" value={layer.stroke.color} onChange={(color) => live({ stroke: { ...layer.stroke, color } })} onCommit={commit} />
      </div>
      <Toggle label="Drop shadow" checked={layer.shadow} onChange={(shadow) => set({ shadow })} />
    </Section>
  );
}

function CropSection({ layer }: { layer: ImageLayer }) {
  const { state, dispatch } = useEditor();
  const { live } = useLayerDispatch(layer);
  const meta = state.doc.assets[layer.assetId];
  if (!meta) return null;
  const zoom = cropZoom(layer.crop, meta.width, meta.height, layer.width, layer.height);
  return (
    <Section title="Crop">
      <Slider
        label="Zoom"
        value={zoom}
        min={MIN_CROP_ZOOM}
        max={MAX_CROP_ZOOM}
        step={0.01}
        format={(v) => `${v.toFixed(2)}×`}
        onChange={(z) => live({ crop: zoomCrop(layer.crop, meta.width, meta.height, layer.width, layer.height, z) })}
        onCommit={() => {}}
      />
      <p className="text-[11px] leading-snug text-neutral-500">Drag the photo on the canvas to reposition it inside the frame.</p>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn justify-center" onClick={() => dispatch({ type: 'exitCrop', apply: false })}>
          <X size={14} /> Cancel
        </button>
        <button className="btn-primary justify-center" onClick={() => dispatch({ type: 'exitCrop', apply: true })}>
          <Check size={14} /> Done
        </button>
      </div>
    </Section>
  );
}

function CanvasSection() {
  const { state, dispatch } = useEditor();
  const { canvas } = state.doc;
  const bgColor = canvas.background.kind === 'solid' ? canvas.background.color : canvas.background.from;
  return (
    <Section title="Canvas">
      <div className="flex items-center justify-between text-xs text-neutral-400">
        Background
        <ColorField
          title="Background colour"
          value={bgColor}
          onChange={(color) => dispatch({ type: 'setCanvas', patch: { background: { kind: 'solid', color } }, commit: false })}
          onCommit={() => dispatch({ type: 'commit' })}
        />
      </div>
      <Toggle label="Safe-zone guides" checked={state.view.showSafeZone} onChange={(v) => dispatch({ type: 'setView', patch: { showSafeZone: v } })} />
      <Toggle
        label="Snapping"
        hint="Snap to canvas center/edges and other layers. Hold Alt while dragging to bypass."
        checked={state.view.snapping}
        onChange={(v) => dispatch({ type: 'setView', patch: { snapping: v } })}
      />
      <p className="text-[11px] text-neutral-500">
        Logical canvas {LOGICAL_SIZE} × {LOGICAL_SIZE}
      </p>
    </Section>
  );
}

export function Inspector() {
  const { state } = useEditor();
  const layer = state.doc.layers.find((l) => l.id === state.selectedId);
  const cropping = layer && state.cropId === layer.id && layer.type === 'image';

  return (
    <div>
      {!layer && <p className="border-b border-white/5 p-3 text-xs leading-relaxed text-neutral-500">Select a layer to edit it, or add images on the left.</p>}
      {cropping && <CropSection layer={layer} />}
      {layer && !cropping && (
        <>
          <TransformSection layer={layer} />
          <AppearanceSection layer={layer} />
          {layer.type === 'image' && <ImageStyleSection layer={layer} />}
        </>
      )}
      <CanvasSection />
    </div>
  );
}
