/**
 * Static SVG thumbnail of a template, drawn straight from its data (no Konva, no images):
 * photo slots become soft gradient placeholders. Approximate by design — it's for choosing.
 */
import { memo, useId } from 'react';
import { createEmptyProject } from '../state/factories';
import { LOGICAL_SIZE, type Layer, type TextLayer } from '../types/project';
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

function TextSvg({ t }: { t: TextLayer }) {
  const fs = t.fontSizePct * S;
  const lines = t.text.split('\n');
  const top = t.y - t.height / 2;
  const anchor = t.align === 'left' ? 'start' : t.align === 'right' ? 'end' : 'middle';
  const x = t.align === 'left' ? t.x - t.width / 2 : t.align === 'right' ? t.x + t.width / 2 : t.x;
  return (
    <g transform={`rotate(${t.rotation} ${t.x} ${t.y})`} opacity={t.opacity}>
      <text
        x={x}
        fontFamily={t.fontFamily}
        fontWeight={weight(t)}
        fontStyle={t.fontStyle.includes('italic') ? 'italic' : 'normal'}
        fontSize={fs}
        letterSpacing={t.letterSpacing}
        fill={t.color}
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
  const paint = {
    fill: l.fillEnabled && l.shape !== 'line' ? l.fill : 'none',
    stroke: l.stroke.width > 0 || l.shape === 'line' ? l.stroke.color : 'none',
    strokeWidth: l.stroke.width,
    strokeDasharray: l.dashed ? `${l.stroke.width * 1.6} ${l.stroke.width * 1.4}` : undefined,
    opacity: l.opacity,
    transform: `rotate(${l.rotation} ${l.x} ${l.y})`,
    style: {
      mixBlendMode: l.blendMode === 'source-over' ? undefined : l.blendMode,
      filter: l.shadow ? 'drop-shadow(0 18px 24px rgba(0,0,0,0.45))' : undefined,
    },
  };
  if (l.shape === 'ellipse') return <ellipse cx={l.x} cy={l.y} rx={l.width / 2} ry={l.height / 2} {...paint} />;
  if (l.shape === 'line') return <line x1={l.x - l.width / 2} x2={l.x + l.width / 2} y1={l.y} y2={l.y} {...paint} />;
  return <rect x={l.x - l.width / 2} y={l.y - l.height / 2} width={l.width} height={l.height} rx={l.cornerRadius} {...paint} />;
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
      <g key={`p${i}`} transform={`rotate(${s.rotation} ${s.x} ${s.y})`} style={st.adjustments?.grayscale ? { filter: 'grayscale(1)' } : undefined}>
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
      {/* Like MoodOverlay: the wash sits over everything. */}
      {tint.enabled && <rect width={S} height={S} fill={tint.color} opacity={tint.amount} style={{ mixBlendMode: 'color' }} />}
    </svg>
  );
});
