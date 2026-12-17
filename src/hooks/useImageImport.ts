import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { assetCache } from '../state/assetCache';
import { useEditor } from '../state/editorContext';
import { createImageLayer } from '../state/factories';
import { ingestFile } from '../utils/imageLoader';
import { emptySlots, placeInSlot } from '../utils/layouts';
import { photoInsertIndex, slotsFor } from '../utils/templates';

/** Decode local files and add one image layer per file. Errors are collected, not thrown. */
export function useImageImport() {
  const { state, dispatch } = useEditor();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  // Read the latest state when decoding finishes (a template may have been applied meanwhile).
  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);

  const importFiles = useCallback(
    async (files: File[]) => {
      if (!files.length) return;
      setBusy(true);
      const results = await Promise.allSettled(files.map((f) => ingestFile(f, f.name || 'Pasted image')));
      setBusy(false);
      const ok = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
      setErrors(results.flatMap((r) => (r.status === 'rejected' ? [r.reason instanceof Error ? r.reason.message : String(r.reason)] : [])));
      // Register runtime assets and add layers in the same tick so asset GC never sees them unreferenced.
      for (const { runtime } of ok) assetCache.set(runtime);
      const { doc, view } = stateRef.current;
      const { layout } = view;
      const existing = doc.layers.length;
      // With a layout or template active, new images drop into its empty slots first.
      const free = layout ? emptySlots(slotsFor(layout), doc.layers) : [];
      dispatch({
        type: 'addLayers',
        index: layout && free.length ? photoInsertIndex(layout, doc.layers) : undefined,
        assets: ok.map((o) => o.meta),
        layers: ok.map((o, i) => {
          const layer = createImageLayer(o.meta, { index: existing + i });
          const slot = free[i];
          return layout && slot ? { ...layer, ...placeInSlot(layer, o.meta, slot) } : layer;
        }),
      });
    },
    [dispatch],
  );

  return { importFiles, busy, errors, clearErrors: () => setErrors([]) };
}
