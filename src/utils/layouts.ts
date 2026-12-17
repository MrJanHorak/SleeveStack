/**
 * Optional layout starters. A starter is just a list of frame slots; placing an image into a slot
 * sets its frame + a no-stretch cover crop. Every layer stays freely editable afterwards.
 */
import { DEFAULT_ADJUSTMENTS, LOGICAL_SIZE, type Adjustments, type AssetMeta, type ImageLayer, type Stroke } from '../types/project';
import { cropCenter, makeCrop } from './cropMath';

export type LayoutId = 'grid-2' | 'grid-3' | 'hero-2' | 'polaroid';

export interface Slot {
  /** Center, logical px. */
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  /** Look given to a photo placed here (frame, rounding, effects). */
  style?: SlotStyle;
}

export interface SlotStyle {
  /** Logical px, or 'circle' for a round frame. */
  cornerRadius?: number | 'circle';
  stroke?: Stroke;
  shadow?: boolean;
  adjustments?: Partial<Adjustments>;
}

export const LAYOUTS: readonly { id: LayoutId; label: string }[] = [
  { id: 'grid-2', label: '2 × 2 grid' },
  { id: 'grid-3', label: '3 × 3 grid' },
  { id: 'hero-2', label: 'Hero + 2' },
  { id: 'polaroid', label: 'Polaroid scatter' },
];

const GAP = 12;
const S = LOGICAL_SIZE;

function grid(n: number): Slot[] {
  const cell = (S - GAP * (n - 1)) / n;
  const slots: Slot[] = [];
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) slots.push({ x: c * (cell + GAP) + cell / 2, y: r * (cell + GAP) + cell / 2, width: cell, height: cell, rotation: 0 });
  return slots;
}

export function layoutSlots(id: LayoutId): Slot[] {
  switch (id) {
    case 'grid-2':
      return grid(2);
    case 'grid-3':
      return grid(3);
    case 'hero-2': {
      const heroW = Math.round((S - GAP) * 0.62);
      const sideW = S - GAP - heroW;
      const sideH = (S - GAP) / 2;
      return [
        { x: heroW / 2, y: S / 2, width: heroW, height: S, rotation: 0 },
        { x: heroW + GAP + sideW / 2, y: sideH / 2, width: sideW, height: sideH, rotation: 0 },
        { x: heroW + GAP + sideW / 2, y: sideH + GAP + sideH / 2, width: sideW, height: sideH, rotation: 0 },
      ];
    }
    case 'polaroid': {
      const size = 450;
      const style: SlotStyle = { cornerRadius: 4, stroke: { color: '#f5f2ea', width: Math.round(size * 0.05) }, shadow: true };
      return [
        { x: 300, y: 310, width: size, height: size, rotation: -7, style },
        { x: 780, y: 300, width: size, height: size, rotation: 5, style },
        { x: 310, y: 775, width: size, height: size, rotation: 4, style },
        { x: 772, y: 770, width: size, height: size, rotation: -5, style },
      ];
    }
  }
}

/** Frame + crop + style patch that puts an image layer into a slot. */
export function placeInSlot(layer: Pick<ImageLayer, 'crop' | 'stroke'>, meta: AssetMeta | undefined, slot: Slot): Partial<ImageLayer> {
  const crop = meta ? makeCrop(meta.width, meta.height, slot.width, slot.height, 1, cropCenter(layer.crop)) : layer.crop;
  const st = slot.style ?? {};
  const radius = st.cornerRadius === 'circle' ? Math.min(slot.width, slot.height) / 2 : (st.cornerRadius ?? 0);
  return {
    x: slot.x,
    y: slot.y,
    width: slot.width,
    height: slot.height,
    rotation: (slot.rotation + 360) % 360,
    crop,
    cornerRadius: radius,
    stroke: st.stroke ?? { ...layer.stroke, width: 0 },
    shadow: st.shadow ?? false,
    adjustments: { ...DEFAULT_ADJUSTMENTS, ...st.adjustments },
  };
}

/** A slot counts as filled when some image layer sits on it (center within 2px, same size). */
export function emptySlots(slots: Slot[], layers: readonly { type: string; x: number; y: number; width: number; height: number }[]): Slot[] {
  const near = (a: number, b: number) => Math.abs(a - b) < 2;
  return slots.filter(
    (s) => !layers.some((l) => l.type === 'image' && near(l.x, s.x) && near(l.y, s.y) && near(l.width, s.width) && near(l.height, s.height)),
  );
}
