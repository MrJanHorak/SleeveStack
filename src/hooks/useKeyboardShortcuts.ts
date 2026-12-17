/**
 * Global editor shortcuts. Ignored while typing in inputs/textareas/contenteditable so
 * native text editing (incl. the browser's own undo) keeps working there.
 */
import { useEffect, useRef } from 'react';
import { useEditor } from '../state/editorContext';
import type { EditorState } from '../state/editorStore';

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

      if (e.key === 'Escape') {
        dispatch({ type: 'select', id: null });
        return;
      }
      if (!layer) return;

      if (mod && key === 'd') {
        e.preventDefault();
        dispatch({ type: 'duplicateLayer', id: layer.id });
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (!layer.locked) dispatch({ type: 'deleteLayer', id: layer.id });
      } else if (e.key === '[' || e.key === ']') {
        e.preventDefault();
        dispatch({ type: 'zOrder', id: layer.id, op: e.key === ']' ? 'forward' : 'backward' });
      } else if (e.key === 'Enter' && layer.type === 'image') {
        e.preventDefault();
        dispatch({ type: 'enterCrop', id: layer.id });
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
      if (e.key in ARROWS && stateRef.current.pendingBase && !stateRef.current.cropId) dispatch({ type: 'commit' });
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [dispatch]);
}
