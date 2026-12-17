import { useCallback, useState } from 'react';
import { assetCache } from '../state/assetCache';
import { useEditor } from '../state/editorContext';
import { createImageLayer } from '../state/factories';
import { ingestFile } from '../utils/imageLoader';
import { emptySlots, layoutSlots, placeInSlot } from '../utils/layouts';

/** Decode local files and add one image layer per file. Errors are collected, not thrown. */
export function useImageImport() {
  const { state, dispatch } = useEditor();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const existing = state.doc.layers.length;
  const { layout } = state.view;
  const layers = state.doc.layers;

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
      // With a layout starter active, new images drop into its empty slots first.
      const free = layout ? emptySlots(layoutSlots(layout), layers) : [];
      dispatch({
        type: 'addLayers',
        assets: ok.map((o) => o.meta),
        layers: ok.map((o, i) => {
          const layer = createImageLayer(o.meta, { index: existing + i });
          const slot = free[i];
          return layout && slot ? { ...layer, ...placeInSlot(layer, o.meta, slot, layout) } : layer;
        }),
      });
    },
    [dispatch, existing, layout, layers],
  );

  return { importFiles, busy, errors, clearErrors: () => setErrors([]) };
}
