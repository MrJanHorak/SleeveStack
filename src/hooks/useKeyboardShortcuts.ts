/**
 * Global editor shortcuts. Ignored while typing in inputs/textareas/contenteditable so
 * native text editing (incl. the browser's own undo) keeps working there.
 */
import { useEffect, useRef } from 'react';
import { useEditor } from '../state/editorContext';
import { selectedLayers, type EditorState } from '../state/editorStore';
import { MAX_BRUSH, MIN_BRUSH } from '../utils/drawing';

export function isTypingTarget(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export function useKeyboardShortcuts(): void {
  const { state, dispatch } = useEditor();
  const stateRef = useRef<EditorState>(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      // A focused layer row owns Enter/Space (start keyboard reorder) and all keys while reordering.
      const t = e.target instanceof HTMLElement ? e.target : null;
      if (t?.getAttribute('aria-roledescription') === 'sortable' && (t.getAttribute('aria-pressed') === 'true' || e.key === 'Enter' || e.key === ' ')) return;
      const s = stateRef.current;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const layer = s.doc.layers.find((l) => l.id === s.selectedId);

      if (mod && key === 'z') {
        e.preventDefault();
        dispatch({ type: e.shiftKey ? 'redo' : 'undo' });
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        dispatch({ type: 'redo' });
        return;
      }

      if (s.cropId) {
        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault();
          dispatch({ type: 'exitCrop', apply: e.key === 'Enter' });
        }
        return; // other shortcuts are suspended while cropping
      }

      if (s.drawId) {
        const brush = s.view.brush;
        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault();
          dispatch({ type: 'exitDraw' });
        } else if (!mod && (key === 'b' || key === 'p')) dispatch({ type: 'setBrush', patch: { tool: 'pen' } });
        else if (!mod && key === 'm') dispatch({ type: 'setBrush', patch: { tool: 'marker' } });
        else if (!mod && key === 'e') dispatch({ type: 'setBrush', patch: { tool: 'eraser' } });
        else if (e.key === '[' || e.key === ']') {
          e.preventDefault();
          const size = Math.round(Math.min(MAX_BRUSH, Math.max(MIN_BRUSH, brush.size * (e.key === ']' ? 1.25 : 0.8))));
          dispatch({ type: 'setBrush', patch: { size } });
        }
        return; // layer shortcuts (delete, nudge, z-order) are suspended while drawing
      }

      if (!mod && key === 'b') {
        e.preventDefault();
        dispatch({ type: 'enterDraw', id: layer?.type === 'drawing' ? layer.id : undefined });
        return;
      }
      if (e.key === 'Escape') {
        dispatch({ type: 'select', id: null });
        return;
      }
      if (mod && key === 'a') {
        e.preventDefault();
        dispatch({ type: 'selectMany', ids: s.doc.layers.filter((l) => l.visible && !l.locked).map((l) => l.id) });
        return;
      }
      if (!layer) return;
      const group = selectedLayers(s);
      const multi = group.length > 1;

      if (mod && key === 'd') {
        e.preventDefault();
        dispatch({ type: 'duplicateLayers', ids: s.selectedIds });
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        const ids = group.filter((l) => !l.locked).map((l) => l.id);
        if (ids.length) dispatch({ type: 'deleteLayers', ids });
      } else if (e.key === '[' || e.key === ']') {
        e.preventDefault();
        dispatch({ type: 'zOrder', ids: s.selectedIds, op: e.key === ']' ? 'forward' : 'backward' });
      } else if (multi && e.key in ARROWS && !mod) {
        e.preventDefault();
        const [dx, dy] = ARROWS[e.key];
        const step = e.shiftKey ? 10 : 1;
        const patches = group.filter((l) => !l.locked).map((l) => ({ id: l.id, patch: { x: l.x + dx * step, y: l.y + dy * step } }));
        if (patches.length) dispatch({ type: 'updateLayers', patches, commit: false });
      } else if (multi) {
        return;
      } else if (e.key === 'Enter' && layer.type === 'image') {
        e.preventDefault();
        dispatch({ type: 'enterCrop', id: layer.id });
      } else if (e.key === 'Enter' && layer.type === 'drawing' && !layer.locked) {
        e.preventDefault();
        dispatch({ type: 'enterDraw', id: layer.id });
      } else if (e.key in ARROWS && !mod) {
        e.preventDefault();
        if (layer.locked) return;
        const [dx, dy] = ARROWS[e.key];
        const step = e.shiftKey ? 10 : 1;
        // Transient while the key is held/repeating; committed once on keyup.
        dispatch({ type: 'updateLayer', id: layer.id, patch: { x: layer.x + dx * step, y: layer.y + dy * step }, commit: false });
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const st = stateRef.current;
      if (e.key in ARROWS && st.pendingBase && !st.cropId && !st.drawId) dispatch({ type: 'commit' });
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [dispatch]);
}
