import type Konva from 'konva';

export type KonvaHandler<E extends Event = Event> = (e: Konva.KonvaEventObject<E>) => void;

export interface LayerNodeHandlers {
  onSelect: KonvaHandler;
  onDragEnd: KonvaHandler<DragEvent>;
  onTransformEnd: KonvaHandler;
  onDblClick?: KonvaHandler;
}
