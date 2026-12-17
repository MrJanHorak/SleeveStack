/**
 * Runtime-only image cache. Never serialized, never in history.
 * Holds the original Blob (for autosave/backup), a decoded working bitmap (for drawing),
 * and a tiny thumbnail object URL (for the layers panel).
 */
import { useSyncExternalStore } from 'react';
import type { AssetId } from '../types/project';

export interface RuntimeAsset {
  id: AssetId;
  /** Original file bytes, untouched. */
  blob: Blob;
  /** EXIF-oriented, downscaled (long edge <= MAX_WORKING_EDGE) drawable. */
  image: ImageBitmap;
  thumbUrl: string;
}

type Listener = () => void;

class AssetCache {
  private assets = new Map<AssetId, RuntimeAsset>();
  private listeners = new Set<Listener>();
  private version = 0;

  get(id: AssetId): RuntimeAsset | undefined {
    return this.assets.get(id);
  }

  has(id: AssetId): boolean {
    return this.assets.has(id);
  }

  ids(): AssetId[] {
    return [...this.assets.keys()];
  }

  set(asset: RuntimeAsset): void {
    const prev = this.assets.get(asset.id);
    if (prev && prev !== asset) release(prev);
    this.assets.set(asset.id, asset);
    this.emit();
  }

  /** Free every asset not in `keep` (closes bitmaps, revokes object URLs). */
  retainOnly(keep: ReadonlySet<AssetId>): void {
    let changed = false;
    for (const [id, asset] of this.assets) {
      if (!keep.has(id)) {
        release(asset);
        this.assets.delete(id);
        changed = true;
      }
    }
    if (changed) this.emit();
  }

  clear(): void {
    this.retainOnly(new Set());
  }

  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  getVersion = (): number => this.version;

  private emit(): void {
    this.version++;
    for (const l of this.listeners) l();
  }
}

function release(asset: RuntimeAsset): void {
  asset.image.close();
  URL.revokeObjectURL(asset.thumbUrl);
}

export const assetCache = new AssetCache();

/** Re-render when assets are added/removed (e.g. after async decode or autosave restore). */
export function useAsset(id: AssetId): RuntimeAsset | undefined {
  useSyncExternalStore(assetCache.subscribe, assetCache.getVersion);
  return assetCache.get(id);
}
