import type Konva from 'konva';
import type { LayerId } from '../../types/project';

type Evt<E extends Event = Event> = Konva.KonvaEventObject<E>;

/**
 * Id-based handlers created once per stage, so memoized nodes only re-render when their own
 * layer object changes (keeps dragging smooth with many layers).
 */
export interface NodeHandlers {
  onSelect: (id: LayerId, e: Evt) => void;
  onDragMove: (id: LayerId, e: Evt<DragEvent>) => void;
  onDragEnd: (id: LayerId, e: Evt<DragEvent>) => void;
  onTransformEnd: (id: LayerId, e: Evt) => void;
  onDblClick: (id: LayerId, e: Evt) => void;
}
