import { AlignCenter, AlignLeft, AlignRight, Bold, Check, Copy, Crop, Crosshair, Eraser, Highlighter, PenLine, Trash2, FlipHorizontal2, FlipVertical2, Italic, Link2, Link2Off, Maximize2, Minimize2, RotateCcw, X } from 'lucide-react';
import { useEditor } from '../state/editorContext';
import type { ImagePatch, LayerPatch } from '../state/editorStore';
import { BLEND_MODES, DEFAULT_ADJUSTMENTS, LOGICAL_SIZE, type Adjustments, type Background, type BlendMode, type BrushSettings, type CanvasEffects, type CanvasSettings, type Gradient, type LeakSide, type DrawTool, type DrawingLayer, type ImageLayer, type ShapeLayer, type Layer, type TextBacking, type TextLayer } from '../types/project';
import { FONT_OPTIONS, fittedHeight } from '../utils/textLayout';
import { cropCenter, cropZoom, makeCrop, MAX_CROP_ZOOM, MIN_CROP_ZOOM, zoomCrop } from '../utils/cropMath';
import { ColorField, NumberField, Section, Toggle } from './ui/fields';
import { Slider } from './ui/Slider';
import { MAX_BRUSH, MIN_BRUSH, recolorStrokes, setMaxStrokeWidth, strokeColors, viewBoxScale } from '../utils/drawing';
import { depthOf, isOpenShape, SHAPE_DEPTH, SHAPE_SIDES, shapeKindPatch, sidesOf } from '../utils/shapeGeometry';
import { ShapeIcon, SHAPE_KINDS } from './ShapeIcon';
import { AlignButtons, MultiSection } from './AlignControls';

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
        {layer.type === 'image' && (
          <>
            <button className="btn justify-center px-1" title="Fit inside the square" onClick={() => dispatch({ type: 'quickLayout', id: layer.id, mode: 'fit' })}>
              <Minimize2 size={13} /> Fit
            </button>
            <button className="btn justify-center px-1" title="Fill the canvas (cover, no stretch)" onClick={() => dispatch({ type: 'quickLayout', id: layer.id, mode: 'fill' })}>
              <Maximize2 size={13} /> Fill
            </button>
          </>
        )}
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
      {!layer.locked && <AlignButtons />}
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

/** Solid ↔ two-colour linear gradient (the first colour is the layer's own fill / text colour). */
function GradientControls({ from, gradient, onLive, onSet, onCommit }: { from: string; gradient: Gradient | undefined; onLive: (g: Gradient) => void; onSet: (g: Gradient | undefined) => void; onCommit: () => void }) {
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <Toggle label="Gradient" checked={!!gradient} onChange={(on) => onSet(on ? { to: from.toLowerCase() === '#ff6ec7' ? '#1ed760' : '#ff6ec7', angle: 90 } : undefined)} />
        {gradient && <ColorField title="Gradient end colour" value={gradient.to} onChange={(to) => onLive({ ...gradient, to })} onCommit={onCommit} />}
      </div>
      {gradient && (
        <Slider label="Gradient angle" value={gradient.angle} min={0} max={359} step={1} format={(v) => `${Math.round(v)}°`} onChange={(angle) => onLive({ ...gradient, angle })} onCommit={onCommit} />
      )}
    </>
  );
}

function ShapeSection({ layer }: { layer: ShapeLayer }) {
  const { live, set, commit } = useLayerDispatch(layer);
  const line = isOpenShape(layer.shape);
  const sides = SHAPE_SIDES[layer.shape];
  const depth = SHAPE_DEPTH[layer.shape];
  return (
    <Section title="Shape">
      <div className="grid grid-cols-4 gap-1" role="radiogroup" aria-label="Shape kind">
        {SHAPE_KINDS.map(({ kind, label }) => (
          <button
            key={kind}
            role="radio"
            aria-checked={layer.shape === kind}
            aria-label={label}
            title={label}
            className={`btn justify-center px-1 py-1.5 ${layer.shape === kind ? 'text-white ring-1 ring-[#1ed760]' : ''}`}
            onClick={() => layer.shape !== kind && set(shapeKindPatch(layer, kind))}
          >
            <ShapeIcon kind={kind} />
          </button>
        ))}
      </div>
      {sides && (
        <Slider
          label={layer.shape === 'star' ? 'Points' : layer.shape === 'wave' ? 'Waves' : 'Sides'}
          value={sidesOf(layer.shape, layer.sides)}
          min={sides.min}
          max={sides.max}
          step={1}
          format={(v) => String(Math.round(v))}
          onChange={(v) => live({ sides: Math.round(v) })}
          onCommit={commit}
        />
      )}
      {depth && (
        <Slider
          label={layer.shape === 'star' ? 'Inner size' : 'Sweep'}
          value={depthOf(layer.shape, layer.depth)}
          min={depth.min}
          max={depth.max}
          step={0.01}
          format={(v) => (layer.shape === 'arc' ? `${Math.round(v * 360)}°` : `${Math.round(v * 100)}%`)}
          onChange={(v) => live({ depth: v })}
          onCommit={commit}
        />
      )}
      {!line && (
        <div className="flex items-center justify-between gap-2">
          <Toggle label="Fill" checked={layer.fillEnabled} onChange={(fillEnabled) => set({ fillEnabled })} />
          {layer.fillEnabled && <ColorField title="Fill colour" value={layer.fill} onChange={(fill) => live({ fill })} onCommit={commit} />}
        </div>
      )}
      {!line && layer.fillEnabled && (
        <GradientControls from={layer.fill} gradient={layer.gradient} onLive={(gradient) => live({ gradient })} onSet={(gradient) => set({ gradient })} onCommit={commit} />
      )}
      <Slider
        label={line ? 'Thickness' : 'Outline'}
        value={layer.stroke.width}
        min={line ? 1 : 0}
        max={60}
        step={1}
        format={(v) => `${Math.round(v)}px`}
        onChange={(width) => live({ stroke: { ...layer.stroke, width } })}
        onCommit={commit}
      />
      {(line || layer.stroke.width > 0) && (
        <div className="flex items-center justify-between gap-2">
          <ColorField title={line ? 'Line colour' : 'Outline colour'} value={layer.stroke.color} onChange={(color) => live({ stroke: { ...layer.stroke, color } })} onCommit={commit} />
          <Toggle label="Dashed" checked={layer.dashed} onChange={(dashed) => set({ dashed })} />
        </div>
      )}
      {!line && <Toggle label="Shadow" checked={layer.shadow} onChange={(shadow) => set({ shadow })} />}
      {layer.shape === 'rect' && (
        <Slider
          label="Corner radius"
          value={layer.cornerRadius}
          min={0}
          max={Math.round(Math.min(layer.width, layer.height) / 2)}
          step={1}
          format={(v) => `${Math.round(v)}px`}
          onChange={(cornerRadius) => live({ cornerRadius })}
          onCommit={commit}
        />
      )}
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

function AdjustmentsSection({ layer }: { layer: ImageLayer }) {
  const { live, set, commit } = useLayerDispatch(layer);
  const a = layer.adjustments;
  const adj = (patch: Partial<Adjustments>) => live({ adjustments: { ...a, ...patch } });
  const changed = JSON.stringify(a) !== JSON.stringify(DEFAULT_ADJUSTMENTS);
  const pct = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}`;
  return (
    <Section
      title="Adjust"
      action={
        changed && (
          <button className="icon-btn" title="Reset adjustments" onClick={() => set({ adjustments: { ...DEFAULT_ADJUSTMENTS } })}>
            <RotateCcw size={13} />
          </button>
        )
      }
    >
      <Slider label="Brightness" value={a.brightness} min={-0.5} max={0.5} format={pct} onChange={(brightness) => adj({ brightness })} onCommit={commit} />
      <Slider label="Contrast" value={a.contrast} min={-50} max={50} step={1} format={(v) => `${v > 0 ? '+' : ''}${Math.round(v)}`} onChange={(contrast) => adj({ contrast })} onCommit={commit} />
      <Slider label="Saturation" value={a.saturation} min={-1} max={1} format={pct} onChange={(saturation) => adj({ saturation })} onCommit={commit} />
      <Toggle label="Black & white" checked={a.grayscale} onChange={(grayscale) => set({ adjustments: { ...a, grayscale } })} />
      <p className="label mt-1">Effects</p>
      <Slider label="Sepia" value={a.sepia} min={0} max={1} format={(v) => `${Math.round(v * 100)}%`} onChange={(sepia) => adj({ sepia })} onCommit={commit} />
      <Slider label="Hue shift" value={a.hue} min={-180} max={180} step={1} format={(v) => `${Math.round(v)}°`} onChange={(hue) => adj({ hue })} onCommit={commit} />
      <Slider label="Soft focus" value={a.blur} min={0} max={30} step={0.5} format={(v) => (v ? `${v.toFixed(1)}px` : 'off')} onChange={(blur) => adj({ blur })} onCommit={commit} />
      <Slider label="Glow" value={a.glow} min={0} max={1} format={(v) => `${Math.round(v * 100)}%`} onChange={(glow) => adj({ glow })} onCommit={commit} />
      <Slider label="Vignette" value={a.vignette} min={0} max={1} format={(v) => `${Math.round(v * 100)}%`} onChange={(vignette) => adj({ vignette })} onCommit={commit} />
    </Section>
  );
}

function TextSection({ layer }: { layer: TextLayer }) {
  const { dispatch } = useEditor();
  // Text metrics changes refit the frame height so the box always hugs the text.
  const update = (patch: Partial<Omit<TextLayer, 'id' | 'type'>>, commit: boolean) =>
    dispatch({ type: 'updateLayer', id: layer.id, patch: { ...patch, height: fittedHeight({ ...layer, ...patch }) }, commit });
  const commit = () => dispatch({ type: 'commit' });
  const bold = layer.fontStyle.includes('bold');
  const italic = layer.fontStyle.includes('italic');
  const style = (b: boolean, i: boolean): TextLayer['fontStyle'] => (b && i ? 'italic bold' : b ? 'bold' : i ? 'italic' : 'normal');

  return (
    <Section title="Text">
      <textarea
        className="field min-h-14 resize-y"
        value={layer.text}
        aria-label="Text content"
        onChange={(e) => update({ text: e.target.value }, false)}
        onBlur={commit}
      />
      <select className="field" aria-label="Font" value={layer.fontFamily} onChange={(e) => update({ fontFamily: e.target.value }, true)}>
        {FONT_OPTIONS.map((f) => (
          <option key={f.value} value={f.value}>
            {f.label}
          </option>
        ))}
      </select>
      <div className="flex items-center gap-1">
        <button className="icon-btn" title="Bold" aria-pressed={bold} onClick={() => update({ fontStyle: style(!bold, italic) }, true)}>
          <Bold size={14} />
        </button>
        <button className="icon-btn" title="Italic" aria-pressed={italic} onClick={() => update({ fontStyle: style(bold, !italic) }, true)}>
          <Italic size={14} />
        </button>
        <div className="mx-1 h-4 w-px bg-white/10" />
        {(
          [
            ['left', AlignLeft],
            ['center', AlignCenter],
            ['right', AlignRight],
          ] as const
        ).map(([align, Icon]) => (
          <button key={align} className="icon-btn" title={`Align ${align}`} aria-pressed={layer.align === align} onClick={() => update({ align }, true)}>
            <Icon size={14} />
          </button>
        ))}
        <div className="flex-1" />
        <ColorField title="Text colour" value={layer.color} onChange={(color) => update({ color }, false)} onCommit={commit} />
      </div>
      <GradientControls from={layer.color} gradient={layer.gradient} onLive={(gradient) => update({ gradient }, false)} onSet={(gradient) => update({ gradient }, true)} onCommit={commit} />
      <Slider
        label="Size (of canvas height)"
        value={layer.fontSizePct}
        min={0.02}
        max={0.3}
        step={0.005}
        format={(v) => `${(v * 100).toFixed(1)}%`}
        onChange={(fontSizePct) => update({ fontSizePct }, false)}
        onCommit={commit}
      />
      <div className="grid grid-cols-2 gap-1 text-[10px] text-neutral-500">
        {(
          [
            ['Title 12%', 0.12],
            ['Kicker 5%', 0.05],
          ] as const
        ).map(([label, v]) => (
          <button key={label} className="btn justify-center px-1 py-1 text-[11px]" onClick={() => update({ fontSizePct: v }, true)}>
            {label}
          </button>
        ))}
      </div>
      <Slider label="Letter spacing" value={layer.letterSpacing} min={-10} max={60} step={1} format={(v) => `${Math.round(v)}px`} onChange={(letterSpacing) => update({ letterSpacing }, false)} onCommit={commit} />
      <Slider label="Line height" value={layer.lineHeight} min={0.8} max={2} step={0.05} format={(v) => v.toFixed(2)} onChange={(lineHeight) => update({ lineHeight }, false)} onCommit={commit} />
      <label className="flex items-center justify-between gap-2 text-xs text-neutral-400">
        Backing
        <select className="field w-36" value={layer.backing} onChange={(e) => update({ backing: e.target.value as TextBacking }, true)}>
          <option value="none">None</option>
          <option value="dark-pill">Dark pill</option>
          <option value="light-pill">Light pill</option>
          <option value="dark-strip">Dark strip</option>
          <option value="light-strip">Light strip</option>
        </select>
      </label>
      <Toggle label="Soft shadow" checked={layer.shadow} onChange={(shadow) => update({ shadow }, true)} />
      <p className="text-[11px] text-neutral-500">Double-click the text on the canvas to edit it in place.</p>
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

const LEAK_SIDES: { id: LeakSide; label: string }[] = [
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
  { id: 'top', label: 'Top' },
  { id: 'bottom', label: 'Bottom' },
];

/** Whole-cover light and texture effects (drawn over every layer, exported). */
function EffectsControls({ fx, live, commit }: { fx: CanvasEffects; live: (fx: CanvasEffects) => void; commit: () => void }) {
  const pct = (v: number) => (v ? `${Math.round(v * 100)}%` : 'off');
  const change = (patch: Partial<CanvasEffects>) => live({ ...fx, ...patch });
  const pick = (patch: Partial<CanvasEffects>) => {
    change(patch);
    commit();
  };
  return (
    <>
      <p className="label mt-1">Light & texture</p>
      <Slider label="Vignette" value={fx.vignette} min={0} max={1} format={pct} onChange={(vignette) => change({ vignette })} onCommit={commit} />
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Slider label="Light leak" value={fx.leak.amount} min={0} max={1} format={pct} onChange={(amount) => change({ leak: { ...fx.leak, amount } })} onCommit={commit} />
        </div>
        {fx.leak.amount > 0 && <ColorField title="Light leak colour" value={fx.leak.color} onChange={(color) => change({ leak: { ...fx.leak, color } })} onCommit={commit} />}
      </div>
      {fx.leak.amount > 0 && (
        <div className="grid grid-cols-4 gap-1" role="group" aria-label="Light leak side">
          {LEAK_SIDES.map((sd) => (
            <button
              key={sd.id}
              className={`rounded-md py-1 text-[11px] ${fx.leak.side === sd.id ? 'bg-[#1ed760]/20 text-[#1ed760]' : 'bg-white/5 text-neutral-400 hover:bg-white/10'}`}
              onClick={() => pick({ leak: { ...fx.leak, side: sd.id } })}
            >
              {sd.label}
            </button>
          ))}
        </div>
      )}
      <Slider label="VHS scanlines" value={fx.scanlines} min={0} max={1} format={pct} onChange={(scanlines) => change({ scanlines })} onCommit={commit} />
      <Slider label="Dust & scratches" value={fx.dust} min={0} max={1} format={pct} onChange={(dust) => change({ dust })} onCommit={commit} />
      <Slider label="Halftone dots" value={fx.halftone} min={0} max={1} format={pct} onChange={(halftone) => change({ halftone })} onCommit={commit} />
    </>
  );
}

function CanvasSection() {
  const { state, dispatch } = useEditor();
  const { canvas } = state.doc;
  const bg = canvas.background;
  const live = (patch: Partial<CanvasSettings>) => dispatch({ type: 'setCanvas', patch, commit: false });
  const set = (patch: Partial<CanvasSettings>) => dispatch({ type: 'setCanvas', patch, commit: true });
  const commit = () => dispatch({ type: 'commit' });
  const gradient: Extract<Background, { kind: 'gradient' }> = bg.kind === 'gradient' ? bg : { kind: 'gradient', from: bg.color, to: '#1ed760', angle: 135 };

  return (
    <Section title="Canvas & mood">
      <div className="grid grid-cols-2 gap-1">
        {(['solid', 'gradient'] as const).map((k) => (
          <button
            key={k}
            className={`btn justify-center py-1 text-xs ${bg.kind === k ? '!border-[#1ed760]/60 !text-white' : ''}`}
            onClick={() => set({ background: k === 'solid' ? { kind: 'solid', color: bg.kind === 'solid' ? bg.color : bg.from } : gradient })}
          >
            {k === 'solid' ? 'Solid' : 'Gradient'}
          </button>
        ))}
      </div>
      {bg.kind === 'solid' ? (
        <div className="flex items-center justify-between text-xs text-neutral-400">
          Background
          <ColorField title="Background colour" value={bg.color} onChange={(color) => live({ background: { kind: 'solid', color } })} onCommit={commit} />
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-neutral-400">
            Colours
            <div className="flex gap-1">
              <ColorField title="Gradient start" value={bg.from} onChange={(from) => live({ background: { ...bg, from } })} onCommit={commit} />
              <ColorField title="Gradient end" value={bg.to} onChange={(to) => live({ background: { ...bg, to } })} onCommit={commit} />
            </div>
          </div>
          <Slider label="Angle" value={bg.angle} min={0} max={359} step={1} format={(v) => `${Math.round(v)}°`} onChange={(angle) => live({ background: { ...bg, angle } })} onCommit={commit} />
        </>
      )}
      <Toggle label="Film grain" checked={canvas.grain.enabled} onChange={(enabled) => set({ grain: { ...canvas.grain, enabled } })} />
      {canvas.grain.enabled && (
        <Slider label="Grain amount" value={canvas.grain.amount} min={0} max={1} format={(v) => `${Math.round(v * 100)}%`} onChange={(amount) => live({ grain: { ...canvas.grain, amount } })} onCommit={commit} />
      )}
      <div className="flex items-center justify-between gap-2">
        <div className="flex-1">
          <Toggle label="Colour wash" hint="Tints every layer toward one hue so mismatched photos feel cohesive." checked={canvas.tint.enabled} onChange={(enabled) => set({ tint: { ...canvas.tint, enabled } })} />
        </div>
        {canvas.tint.enabled && <ColorField title="Wash colour" value={canvas.tint.color} onChange={(color) => live({ tint: { ...canvas.tint, color } })} onCommit={commit} />}
      </div>
      {canvas.tint.enabled && (
        <Slider label="Wash strength" value={canvas.tint.amount} min={0} max={0.8} format={(v) => `${Math.round(v * 100)}%`} onChange={(amount) => live({ tint: { ...canvas.tint, amount } })} onCommit={commit} />
      )}
      <EffectsControls fx={canvas.effects} live={(effects) => live({ effects })} commit={commit} />
      <div className="h-px bg-white/5" />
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

const SWATCHES = ['#ffffff', '#111111', '#1ed760', '#ff6a3d', '#ffd23f', '#4cc9f0', '#c77dff'];
const TOOLS: { tool: DrawTool; label: string; icon: typeof PenLine }[] = [
  { tool: 'pen', label: 'Pen (B)', icon: PenLine },
  { tool: 'marker', label: 'Marker (M)', icon: Highlighter },
  { tool: 'eraser', label: 'Eraser (E) — removes whole strokes', icon: Eraser },
];

function DrawSection({ layer }: { layer: DrawingLayer }) {
  const { state, dispatch } = useEditor();
  const brush = state.view.brush;
  const drawing = state.drawId === layer.id;
  const setBrush = (patch: Partial<BrushSettings>) => dispatch({ type: 'setBrush', patch });
  const pickTool = (tool: DrawTool) => {
    // Markers default to translucent ink; switching back restores solid ink.
    const opacity = tool === 'marker' && brush.opacity === 1 ? 0.5 : tool === 'pen' && brush.opacity === 0.5 ? 1 : brush.opacity;
    setBrush({ tool, opacity });
  };
  return (
    <Section title="Drawing">
      {drawing ? (
        <button className="btn btn-primary w-full justify-center" onClick={() => dispatch({ type: 'exitDraw' })}>
          <Check size={14} /> Done drawing
        </button>
      ) : (
        <button className="btn w-full justify-center" disabled={layer.locked} onClick={() => dispatch({ type: 'enterDraw', id: layer.id })}>
          <PenLine size={14} /> Draw on this layer
        </button>
      )}
      <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Brush tool">
        {TOOLS.map(({ tool, label, icon: Icon }) => (
          <button
            key={tool}
            role="radio"
            aria-checked={brush.tool === tool}
            title={label}
            className={`btn justify-center py-1.5 ${brush.tool === tool ? 'ring-1 ring-[#1ed760] text-white' : ''}`}
            onClick={() => pickTool(tool)}
          >
            <Icon size={14} /> {label.split(' ')[0]}
          </button>
        ))}
      </div>
      {brush.tool !== 'eraser' && (
        <div className="flex items-center gap-1.5">
          <ColorField title="Brush colour" value={brush.color} onChange={(color) => setBrush({ color })} onCommit={() => {}} />
          {SWATCHES.map((c) => (
            <button
              key={c}
              title={c}
              aria-label={`Brush colour ${c}`}
              className={`h-5 w-5 rounded-full ring-1 ${brush.color.toLowerCase() === c ? 'ring-2 ring-[#1ed760]' : 'ring-white/20'}`}
              style={{ background: c }}
              onClick={() => setBrush({ color: c })}
            />
          ))}
        </div>
      )}
      <Slider label="Size" value={brush.size} min={MIN_BRUSH} max={MAX_BRUSH} step={1} format={(v) => `${Math.round(v)}px`} onChange={(size) => setBrush({ size })} onCommit={() => {}} />
      {brush.tool !== 'eraser' && (
        <Slider label="Ink opacity" value={brush.opacity} min={0.05} max={1} format={(v) => `${Math.round(v * 100)}%`} onChange={(opacity) => setBrush({ opacity })} onCommit={() => {}} />
      )}
      <div className="flex items-center justify-between text-[11px] text-neutral-500">
        <span>
          {layer.strokes.length} stroke{layer.strokes.length === 1 ? '' : 's'} · [ ] size
        </span>
        <button
          className="btn px-2 py-1 text-[11px]"
          disabled={!layer.strokes.length || layer.locked}
          onClick={() => dispatch({ type: 'updateLayer', id: layer.id, patch: { strokes: [] }, commit: true })}
        >
          <Trash2 size={12} /> Clear
        </button>
      </div>
    </Section>
  );
}

/** Recolour / re-weight strokes already drawn (template doodles included). */
function InkSection({ layer }: { layer: DrawingLayer }) {
  const { live, commit } = useLayerDispatch(layer);
  const colors = strokeColors(layer.strokes);
  const scale = viewBoxScale(layer);
  const widest = Math.max(...layer.strokes.map((s) => s.width)) * scale;
  return (
    <Section title="Ink">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs text-neutral-400">Colours</span>
        {colors.map((c, i) => (
          <ColorField key={i} title={`Ink colour ${i + 1}`} value={c} onChange={(to) => live({ strokes: recolorStrokes(layer.strokes, c, to) })} onCommit={commit} />
        ))}
      </div>
      <Slider
        label="Line width"
        value={Math.min(120, widest)}
        min={1}
        max={120}
        step={1}
        format={(v) => `${Math.round(v)}px`}
        onChange={(v) => live({ strokes: setMaxStrokeWidth(layer.strokes, v / scale) })}
        onCommit={commit}
      />
    </Section>
  );
}

/** `part` splits the inspector for the phone layout's Edit and Canvas sheets. */
export function Inspector({ part = 'all' }: { part?: 'all' | 'layer' | 'canvas' }) {
  const { state } = useEditor();
  const layer = state.doc.layers.find((l) => l.id === state.selectedId);
  const cropping = layer && state.cropId === layer.id && layer.type === 'image';
  const multi = state.selectedIds.length > 1;

  return (
    <div>
      {part !== 'canvas' && !layer && (
        <p className="border-b border-white/5 p-3 text-xs leading-relaxed text-neutral-500">
          {part === 'layer' ? 'Tap a layer on the canvas or in Layers to edit it.' : 'Select a layer to edit it, or add images on the left.'}
        </p>
      )}
      {part !== 'canvas' && cropping && <CropSection layer={layer} />}
      {part !== 'canvas' && multi && <MultiSection />}
      {part !== 'canvas' && layer && !cropping && !multi && (
        <>
          {layer.type === 'drawing' && state.drawId !== layer.id && layer.strokes.length > 0 && !layer.locked && <InkSection layer={layer} />}
          {layer.type === 'drawing' && <DrawSection layer={layer} />}
          {layer.type === 'shape' && <ShapeSection layer={layer} />}
          <TransformSection layer={layer} />
          <AppearanceSection layer={layer} />
          {layer.type === 'text' && <TextSection layer={layer} />}
          {layer.type === 'image' && <ImageStyleSection layer={layer} />}
          {layer.type === 'image' && <AdjustmentsSection layer={layer} />}
        </>
      )}
      {part !== 'layer' && <CanvasSection />}
    </div>
  );
}
