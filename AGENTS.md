# SleeveStack — agent notes

Local-first Spotify playlist cover editor. React 19.3 + TypeScript 6.0 + Vite 8 + Tailwind v4 + react-konva 19.3 / Konva 10.
Static bundle at `/`, no backend. SEO: `index.html` meta/JSON-LD/static intro + `public/` (icons, og-image, sitemap, guide
pages); new templates → update list + count in `public/playlist-cover-templates/` and the meta descriptions.

## Commands
```
npm install
npm run dev         # Vite dev server
npm run typecheck   # tsc --noEmit (strict)
npm run lint        # eslint (typescript-eslint strict, react-hooks)
npm test            # vitest run (pure logic only: src/**/*.test.ts)
npm run build       # typecheck + vite build → dist/
npm run preview     # serve dist/
```
Definition of done for any change: typecheck, lint, test and build all pass with zero errors.

## Version pins (keep in sync)
- `react`/`react-dom` ^19.3 ↔ `react-konva` ^19.3 (react-konva 19.3 peers on react ^19.3; for React 19.2 pin react-konva ~19.2).
- `typescript` ~6.0: typescript-eslint 8.x supports `<6.1`. Do not bump to TS 7 until it does.
- `@vitejs/plugin-react` 6 requires `vite` ^8.

## Layout
```
src/types/project.ts      Serializable doc model (Project, CanvasSettings, ImageLayer, TextLayer…). JSON only.
src/state/editorStore.ts  Pure reducer + snapshot undo/redo (HISTORY_LIMIT); selectedIds ⊇ selectedId. Tested.
src/state/factories.ts    Layer/project constructors, ids. editorContext.ts: React context + useEditor().
src/state/assetCache.ts   Runtime Map<assetId, {blob, ImageBitmap, thumbUrl}>. Never serialized.
src/utils/imageLoader.ts  File → EXIF-oriented ImageBitmap (long edge ≤ 4096) + thumbnail.
src/utils/exportCover.ts  Stage → exact N×N canvas → JPG/PNG under 4 MB. series.ts = one cover per line → zip. Tested.
src/utils/cropMath.ts     Pure no-stretch crop math (normalized crop windows). Tested.
src/utils/snapping.ts     Pure snap math (move + resize edges). shapeGeometry.ts = stamp points; gradient.ts. Tested.
src/utils/layouts.ts      Photo-layout slots + placeInSlot (no-stretch, slot styles). Tested.
src/utils/templates.ts    111 templates as data + buildTemplate; savedTemplates.ts = user templates (photos→slots, IDB). Tested.
src/utils/legibility.ts   WCAG contrast + 48px size grades; ReadabilityCheck hides `.text-glyph`. Tested.
src/utils/drawing.ts      Pure stroke math: thinning, eraser, viewBox mapping, ink recolour/width. Tested.
src/utils/textLayout.ts   Text measuring; font size = % of canvas height. fonts.ts stacks; bundledFonts.ts preloads OFL fonts.
src/utils/storage.ts      IndexedDB: `sleevestack-project/kv` manifest + `sleevestack-assets/blobs`.
src/utils/projectBundle.ts  `.sleeve` = zip { project.json {doc?, templates?}, assets/<id> } via fflate. Tested.
src/utils/projectSchema.ts  Strict validator for stored/imported JSON (untrusted input). Tested.
src/hooks/useLocalPersistence.ts  Restore → debounced autosave, backup import/export, Clear Local Data.
src/components/CanvasStage.tsx  Konva stage (pasteboard): `artwork` layer | `ui-chrome` layer.
src/components/SpotifyPreviewRail.tsx  48/120/300 previews from `artwork.toCanvas` (debounced).
src/components/TextEditorOverlay.tsx   <textarea> positioned over a text layer for in-place editing.
src/components/DrawOverlay.tsx  Draw mode (ui-chrome): pointer catcher, live stroke, brush cursor.
src/App.tsx               Desktop 3-column layout, or the compact (<900px) phone shell with bottom sheets.
src/components/CropOverlay.tsx  Crop-mode ghost (ui-chrome). Pan = drag, zoom = wheel/slider.
src/components/LayersPanel.tsx  dnd-kit sortable list + z-order buttons.
src/components/nodes/*    One memoized Konva node per layer type; id-based stable handlers.
src/hooks/useKeyboardShortcuts.ts  Global shortcuts (skips inputs and focused sortable rows).
```

## Invariants (do not break)
1. **Zero network.** No fetch/XHR/beacons/CDN fonts/analytics (fonts are bundled @fontsource files). Images stay local.
   Production CSP is injected in `vite.config.ts` (`connect-src 'self' blob: data:`).
2. **No image bytes in state.** Doc + history hold JSON only; Blobs live in `assetCache` and (later) IndexedDB.
   Never put base64/data URLs into the doc, history, or localStorage.
3. **Logical vs viewport coordinates.** Every layer coordinate is in the 1080×1080 logical space
   (`LOGICAL_SIZE`). Only the Stage `scale` reflects display size/zoom.
4. **Layer geometry:** `x,y` = frame center; Konva Group uses `offset = size/2`. After a transform,
   scale is baked into `width/height` and node scale reset to 1. Docs never store scale.
5. **UI chrome never exports.** Anything not part of the cover (Transformer, guides, safe zone,
   crop ghost, pasteboard mask) must live in the Konva layer named `ui-chrome`. `renderStageToCanvas`
   hides it, resets stage scale/position/size, renders the 0..1080 square, and restores in `finally`.
   The stage is a pasteboard: it fills the viewport and the cover square sits at stage `x/y` (origin).
6. **History granularity.** Canvas drags/transforms dispatch once on `dragend`/`transformend`
   with `commit: true`. Continuous controls dispatch `commit: false` then `{type:'commit'}` on release.
   Crop mode is one transient gesture: `exitCrop{apply:true}` commits, `apply:false` reverts.
   Crops never stretch: `cropMath.makeCrop` keeps crop aspect == frame aspect.
7. **Asset lifetime.** `assetCache.retainOnly(referencedAssetIds(state))` runs after every state
   change; anything reachable from doc/past/future stays decoded. Register runtime assets and
   dispatch the layer that references them in the same tick.
8. **Exports:** exact square, sRGB canvas default, JPG quality steps 0.92→0.5 until ≤ 3.8 MB,
   PNG > 4 MB → warn + offer optimized JPG.
9. Strict TS, no `any` (lint-enforced). Keep UI layout out of `utils/`.
10. **One artwork layer.** Background, user layers and mood overlays (tint, effects, grain) share the Konva
    layer named `artwork`; canvas blend modes only composite within one canvas.
11. **Adjustments use native `ctx.filter`** inside the image sceneFunc (no node caching), so exports at
    any pixelRatio are adjusted at full resolution. Safari < 18 ignores them (renders unadjusted).
12. **Persistence never saves before restore finishes** (StrictMode-safe), and every stored or imported
    project goes through `parseProject`. An empty doc clears storage instead of saving.
13. **Drawings are vectors.** `DrawingLayer.strokes` hold flat points in the layer's `viewBox`; the
    frame scales them (inner group scale only). Draw mode (`drawId`) is one gesture per stroke; a new
    drawing with no strokes is discarded on exit/undo, leaving no history. Only strokes hit-test.

## Shortcuts
Ctrl/Cmd+Z undo · Ctrl/Cmd+Shift+Z / Ctrl+Y redo · Delete/Backspace delete · Arrows 1px / Shift 10px ·
Ctrl/Cmd+D duplicate · Shift/Ctrl-click or box-drag multi-select, Ctrl+A all · `[` / `]` backward / forward · Enter / double-click crop · Esc cancel/deselect ·
Shift while rotating = 15° steps · Alt while dragging = no snapping · B draw (in draw mode: B/M/E tool,
`[` `]` brush size, Esc done) · `?` help. Ignored while typing in inputs.

## Roadmap
- Phases 1–3 ✅ import/transform/export, layers/crop/snapping/inspector, text/layouts/mood/previews/autosave/`.sleeve`.
- Phase 4 ✅ vector drawing layers (pen/marker/stroke eraser, mouse/pen/touch), README + screenshots.
- Phase 5 ✅ phone layout < 900px (`App.tsx` compact shell), pinch-zoom/pan in `CanvasStage`, `(pointer: coarse)` sizing.
- Phase 6 ✅ shapes + stamps/gradients, bundled fonts, resize snapping, 111 templates + gallery, photo/canvas effects, user-saved templates, readability check, StartScreen/sample art, HelpDialog.
  Template confetti/snow = one `DrawingLayer` with `decoration: true` (replaced by the next template).
- Multi-select ✅ (`utils/align.ts`; group drag/transform ends batch into one history entry). Series export ✅ (SeriesExport: transient text edit → render → `revert`).
