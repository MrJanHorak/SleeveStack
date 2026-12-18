/**
 * Bundled open-licence fonts (SIL OFL 1.1). Vite copies the woff2 files into dist, so they are
 * served from our own origin: no font CDN, nothing leaves the device (CSP font-src 'self').
 */
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/inter/wght-italic.css';
import '@fontsource/archivo-black/400.css';
import '@fontsource/anton/400.css';
import '@fontsource-variable/lora/wght.css';
import '@fontsource-variable/lora/wght-italic.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import '@fontsource/kalam/latin-400.css';
import '@fontsource/kalam/latin-ext-400.css';
import '@fontsource/kalam/latin-700.css';
import '@fontsource/kalam/latin-ext-700.css';
import Konva from 'konva';
import { BUNDLED_FACES } from './utils/fonts';

/**
 * Canvas text never triggers a redraw when a web font arrives, so load the faces up front
 * (local files: fast), and redraw every stage if more faces (other scripts) load later.
 */
export async function loadBundledFonts(timeoutMs = 2500): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  document.fonts.addEventListener('loadingdone', () => {
    for (const stage of Konva.stages) stage.batchDraw();
  });
  const all = Promise.allSettled(BUNDLED_FACES.map((f) => document.fonts.load(f)));
  await Promise.race([all, new Promise((r) => setTimeout(r, timeoutMs))]);
}
