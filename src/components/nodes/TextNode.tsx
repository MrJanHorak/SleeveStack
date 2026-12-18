import { memo, useMemo } from 'react';
import { linearGradientPoints } from '../../utils/gradient';
import { Group, Rect, Text } from 'react-konva';
import type { TextLayer } from '../../types/project';
import { backingPadding, fontSizePx, measureText } from '../../utils/textLayout';
import type { NodeHandlers } from './types';

const BACKING_FILL: Record<Exclude<TextLayer['backing'], 'none'>, string> = {
  'dark-pill': 'rgba(0,0,0,0.62)',
  'light-pill': 'rgba(255,255,255,0.86)',
  'dark-strip': 'rgba(0,0,0,0.62)',
  'light-strip': 'rgba(255,255,255,0.86)',
};

export const TextNode = memo(function TextNode({ layer, handlers: h, editing }: { layer: TextLayer; handlers: NodeHandlers; editing: boolean }) {
  const { width: w, height: hgt } = layer;
  const fs = fontSizePx(layer);
  const metrics = useMemo(() => measureText(layer), [layer]);
  const pad = backingPadding(layer);

  let backing = null;
  if (layer.backing !== 'none') {
    const strip = layer.backing.endsWith('strip');
    const bw = strip ? w : metrics.lineWidth;
    const bx = strip || layer.align === 'left' ? 0 : layer.align === 'center' ? (w - bw) / 2 : w - bw;
    const bh = hgt + 2 * pad.y;
    backing = (
      <Rect
        x={bx - pad.x}
        y={-pad.y}
        width={bw + 2 * pad.x}
        height={bh}
        cornerRadius={strip ? 0 : Math.min(bh / 2, fs * 0.7)}
        fill={BACKING_FILL[layer.backing]}
        listening={false}
      />
    );
  }

  return (
    <Group
      id={layer.id}
      name="layer"
      x={layer.x}
      y={layer.y}
      offsetX={w / 2}
      offsetY={hgt / 2}
      rotation={layer.rotation}
      opacity={layer.opacity}
      visible={layer.visible}
      listening={!layer.locked}
      draggable={!layer.locked}
      onMouseDown={(e) => h.onSelect(layer.id, e)}
      onTap={(e) => h.onSelect(layer.id, e)}
      onDblClick={(e) => h.onDblClick(layer.id, e)}
      onDblTap={(e) => h.onDblClick(layer.id, e)}
      onDragMove={(e) => h.onDragMove(layer.id, e)}
      onDragEnd={(e) => h.onDragEnd(layer.id, e)}
      onTransformEnd={(e) => h.onTransformEnd(layer.id, e)}
    >
      {backing}
      {/* Transparent hit area so the whole frame is grabbable, not just glyph pixels. */}
      <Rect width={w} height={hgt} fill="transparent" />
      <Text
        name="text-glyph"
        text={layer.text}
        width={w}
        fontSize={fs}
        fontFamily={layer.fontFamily}
        fontStyle={layer.fontStyle}
        letterSpacing={layer.letterSpacing}
        lineHeight={layer.lineHeight}
        align={layer.align}
        wrap="word"
        {...(layer.gradient
          ? (() => {
              const g = linearGradientPoints(w, hgt, layer.gradient.angle);
              return { fillPriority: 'linear-gradient', fillLinearGradientStartPoint: g.start, fillLinearGradientEndPoint: g.end, fillLinearGradientColorStops: [0, layer.color, 1, layer.gradient.to] };
            })()
          : { fill: layer.color })}
        visible={!editing}
        globalCompositeOperation={layer.blendMode}
        shadowEnabled={layer.shadow}
        shadowColor="#000"
        shadowBlur={fs * 0.18}
        shadowOffsetY={fs * 0.05}
        shadowOpacity={0.55}
        listening={false}
      />
    </Group>
  );
});
