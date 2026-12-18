/**
 * Static SVG thumbnail of a template, drawn straight from its data (no Konva, no images):
 * photo slots become soft gradient placeholders. Approximate by design — it's for choosing.
 */
import { memo, useId, type CSSProperties } from 'react';
import { linearGradientPoints } from '../utils/gradient';
import { isOpenShape, shapePoints } from '../utils/shapeGeometry';
import { createEmptyProject } from '../state/factories';
import { LOGICAL_SIZE, type Adjustments, type CanvasEffects, type Gradient, type Layer, type ShapeLayer, type LeakSide, type TextLayer } from '../types/project';
import { buildTemplate, estimateTextHeight, type Template } from '../utils/templates';

const S = LOGICAL_SIZE;
const PLACEHOLDERS: [string, string][] = [
  ['#f6a35c', '#c2416b'],
  ['#4cc9f0', '#3a0ca3'],
  ['#90be6d', '#277da1'],
  ['#f9c74f', '#f3722c'],
  ['#b5179e', '#480ca8'],
  ['#80ffdb', '#5390d9'],
  ['#ffd6a5', '#ff7b54'],
  ['#caffbf', '#2a9d8f'],
];

/**
 * SVG path for a stroke drawn like Konva's `Line` with `tension` (DrawingNode uses 0.35): a
 * cardinal spline through the points, so waves and arcs look the same as on the canvas.
 */
function smoothPath(p: readonly number[], tension = 0.35): string {
  const n = p.length / 2;
  if (n < 3) return n === 2 ? `M${p[0]} ${p[1]} L${p[2]} ${p[3]}` : `M${p[0]} ${p[1]} l0.01 0`;
  const pt = (i: number) => [p[2 * i], p[2 * i + 1]] as const;
  // Control points either side of each interior point (Konva's getControlPoints).
  const before: [number, number][] = [];
  const after: [number, number][] = [];
  for (let i = 1; i < n - 1; i++) {
    const [x0, y0] = pt(i - 1);
    const [x1, y1] = pt(i);
    const [x2, y2] = pt(i + 1);
    const d01 = Math.hypot(x1 - x0, y1 - y0);
    const d12 = Math.hypot(x2 - x1, y2 - y1);
    const fa = (tension * d01) / (d01 + d12 || 1);
    const fb = (tension * d12) / (d01 + d12 || 1);
    before[i] = [x1 - fa * (x2 - x0), y1 - fa * (y2 - y0)];
    after[i] = [x1 + fb * (x2 - x0), y1 + fb * (y2 - y0)];
  }
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 0; i < n - 1; i++) {
    const [c1x, c1y] = i === 0 ? pt(0) : after[i];
    const [c2x, c2y] = i + 1 === n - 1 ? pt(n - 1) : before[i + 1];
    const [x, y] = pt(i + 1);
    d += ` C${c1x} ${c1y} ${c2x} ${c2y} ${x} ${y}`;
  }
  return d;
}

function weight(t: TextLayer) {
  return t.fontStyle.includes('bold') ? 800 : 400;
}

interface Paint {
  fill: string;
  stroke: string;
  strokeWidth: number;
  strokeDasharray: string | undefined;
  opacity: number;
  transform: string;
  style: CSSProperties;
}

/** Bounding-box gradient matching linearGradientPoints (close enough for a thumbnail). */
function GradientDef({ id, from, g }: { id: string; from: string; g: Gradient }) {
  const p = linearGradientPoints(1, 1, g.angle);
  return (
    <defs>
      <linearGradient id={id} x1={p.start.x} y1={p.start.y} x2={p.end.x} y2={p.end.y}>
        <stop offset="0" stopColor={from} />
        <stop offset="1" stopColor={g.to} />
      </linearGradient>
    </defs>
  );
}

function TextSvg({ t }: { t: TextLayer }) {
  const fs = t.fontSizePct * S;
  const lines = t.text.split('\n');
  const top = t.y - t.height / 2;
  const anchor = t.align === 'left' ? 'start' : t.align === 'right' ? 'end' : 'middle';
  const x = t.align === 'left' ? t.x - t.width / 2 : t.align === 'right' ? t.x + t.width / 2 : t.x;
  return (
    <g transform={`rotate(${t.rotation} ${t.x} ${t.y})`} opacity={t.opacity}>
      {t.gradient && <GradientDef id={`g-${t.id}`} from={t.color} g={t.gradient} />}
      <text
        x={x}
        fontFamily={t.fontFamily}
        fontWeight={weight(t)}
        fontStyle={t.fontStyle.includes('italic') ? 'italic' : 'normal'}
        fontSize={fs}
        letterSpacing={t.letterSpacing}
        fill={t.gradient ? `url(#g-${t.id})` : t.color}
        textAnchor={anchor}
      >
        {lines.map((line, i) => (
          <tspan key={i} x={x} y={top + fs * t.lineHeight * i + fs * 0.82}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}

function LayerSvg({ l }: { l: Layer }) {
  if (l.type === 'text') return <TextSvg t={l} />;
  if (l.type === 'drawing') {
    // Template drawings span the canvas 1:1 (viewBox = logical size), so points map directly.
    return (
      <g opacity={l.opacity}>
        {l.strokes.map((s, i) => (
          <path key={i} d={smoothPath(s.points)} fill="none" stroke={s.color} strokeWidth={s.width} strokeOpacity={s.opacity} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </g>
    );
  }
  if (l.type !== 'shape') return null;
  const open = isOpenShape(l.shape);
  const paint: Paint = {
    fill: l.fillEnabled && !open ? (l.gradient ? `url(#g-${l.id})` : l.fill) : 'none',
    stroke: l.stroke.width > 0 || open ? l.stroke.color : 'none',
    strokeWidth: l.stroke.width,
    strokeDasharray: l.dashed ? `${l.stroke.width * 1.6} ${l.stroke.width * 1.4}` : undefined,
    opacity: l.opacity,
    transform: `rotate(${l.rotation} ${l.x} ${l.y})`,
    style: {
      mixBlendMode: l.blendMode === 'source-over' ? undefined : l.blendMode,
      filter: l.shadow ? 'drop-shadow(0 18px 24px rgba(0,0,0,0.45))' : undefined,
    },
  };
  const def = l.gradient && l.fillEnabled && !open ? <GradientDef id={`g-${l.id}`} from={l.fill} g={l.gradient} /> : null;
  if (def) {
    return (
      <>
        {def}
        <ShapeBody l={l} paint={paint} open={open} />
      </>
    );
  }
  return <ShapeBody l={l} paint={paint} open={open} />;
}

function ShapeBody({ l, paint, open }: { l: ShapeLayer; paint: Paint; open: boolean }) {
  const pts = shapePoints(l.shape, l.width, l.height, l.sides, l.depth);
  if (pts) {
    const t = `${paint.transform} translate(${l.x - l.width / 2} ${l.y - l.height / 2})`;
    return open ? <polyline points={pts.join(' ')} {...paint} transform={t} strokeLinecap="round" strokeLinejoin="round" /> : <polygon points={pts.join(' ')} {...paint} transform={t} />;
  }
  if (l.shape === 'ellipse') return <ellipse cx={l.x} cy={l.y} rx={l.width / 2} ry={l.height / 2} {...paint} />;
  if (l.shape === 'line') return <line x1={l.x - l.width / 2} x2={l.x + l.width / 2} y1={l.y} y2={l.y} {...paint} />;
  return <rect x={l.x - l.width / 2} y={l.y - l.height / 2} width={l.width} height={l.height} rx={l.cornerRadius} {...paint} />;
}

function slotFilter(a: Partial<Adjustments> | undefined): CSSProperties | undefined {
  if (!a) return undefined;
  const f = [a.grayscale && 'grayscale(1)', a.sepia && `sepia(${a.sepia})`, a.hue && `hue-rotate(${a.hue}deg)`, a.blur && `blur(${a.blur / 6}px)`].filter(Boolean);
  return f.length ? { filter: f.join(' ') } : undefined;
}

const LEAK_AT: Record<LeakSide, [number, number]> = { left: [0, 0.35], right: [1, 0.35], top: [0.35, 0], bottom: [0.35, 1] };

/** Rough SVG versions of MoodOverlay's effects (thumbnails only). */
function EffectsSvg({ fx, uid }: { fx: CanvasEffects; uid: string }) {
  const [lx, ly] = LEAK_AT[fx.leak.side];
  return (
    <>
      <defs>
        <radialGradient id={`${uid}-vig`} cx="0.5" cy="0.5" r="0.72">
          <stop offset="0.4" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="1" />
        </radialGradient>
        <radialGradient id={`${uid}-leak`} cx={lx} cy={ly} r="0.75">
          <stop offset="0" stopColor={fx.leak.color} />
          <stop offset="0.3" stopColor={fx.leak.color} />
          <stop offset="1" stopColor={fx.leak.color} stopOpacity="0" />
        </radialGradient>
        <pattern id={`${uid}-dots`} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <circle cx="6" cy="6" r="3.8" fill="#000" />
        </pattern>
        <pattern id={`${uid}-scan`} width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="1080" height="2.5" fill="#000" />
        </pattern>
      </defs>
      {fx.leak.amount > 0 && <rect width={S} height={S} fill={`url(#${uid}-leak)`} opacity={fx.leak.amount} style={{ mixBlendMode: 'screen' }} />}
      {fx.halftone > 0 && <rect width={S} height={S} fill={`url(#${uid}-dots)`} opacity={fx.halftone * 0.55} style={{ mixBlendMode: 'soft-light' }} />}
      {fx.vignette > 0 && <rect width={S} height={S} fill={`url(#${uid}-vig)`} opacity={fx.vignette * 0.85} />}
      {fx.scanlines > 0 && <rect width={S} height={S} fill={`url(#${uid}-scan)`} opacity={fx.scanlines * 0.4} />}
    </>
  );
}

export const TemplatePreview = memo(function TemplatePreview({ template, className = '' }: { template: Template; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const built = buildTemplate(template, createEmptyProject(), estimateTextHeight);
  const bg = template.canvas.background;
  const { tint } = template.canvas;
  const photos = template.slots.map((s, i) => {
    const st = s.style ?? {};
    const r = st.cornerRadius === 'circle' ? Math.min(s.width, s.height) / 2 : (st.cornerRadius ?? 0);
    return (
      <g key={`p${i}`} transform={`rotate(${s.rotation} ${s.x} ${s.y})`} style={slotFilter(st.adjustments)}>
        <rect
          x={s.x - s.width / 2}
          y={s.y - s.height / 2}
          width={s.width}
          height={s.height}
          rx={r}
          fill={`url(#${uid}-g${i % PLACEHOLDERS.length})`}
          stroke={st.stroke?.color}
          strokeWidth={st.stroke?.width ?? 0}
        />
      </g>
    );
  });
  const before = built.layers.slice(0, built.photoIndex);
  const after = built.layers.slice(built.photoIndex);
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className={className} role="img" aria-label={`${template.label} template preview`}>
      <defs>
        {PLACEHOLDERS.map(([a, b], i) => (
          <linearGradient key={i} id={`${uid}-g${i}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={a} />
            <stop offset="1" stopColor={b} />
          </linearGradient>
        ))}
        {bg.kind === 'gradient' && (
          <linearGradient id={`${uid}-bg`} gradientTransform={`rotate(${bg.angle} 0.5 0.5)`}>
            <stop offset="0" stopColor={bg.from} />
            <stop offset="1" stopColor={bg.to} />
          </linearGradient>
        )}
      </defs>
      <rect width={S} height={S} fill={bg.kind === 'solid' ? bg.color : `url(#${uid}-bg)`} />
      {before.map((l) => (
        <LayerSvg key={l.id} l={l} />
      ))}
      {photos}
      {after.map((l) => (
        <LayerSvg key={l.id} l={l} />
      ))}
      {/* Like MoodOverlay: the wash and effects sit over everything. */}
      {tint.enabled && <rect width={S} height={S} fill={tint.color} opacity={tint.amount} style={{ mixBlendMode: 'color' }} />}
      <EffectsSvg fx={template.canvas.effects} uid={uid} />
    </svg>
  );
});
