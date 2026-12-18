# SleeveStack

**A local-first editor for Spotify playlist covers.** Start from a template or a blank square,
layer photos, crop, add text, shapes and hand-drawn doodles, set a mood, check that it reads at
Spotify's sizes, and export a square JPG or PNG under Spotify's 4 MB limit. Everything happens in your browser. There's no account and no server, and
your images are never uploaded.

![The SleeveStack editor: layers on the left, the cover in the middle, mood controls and live Spotify previews on the right](docs/screenshots/editor.png)

## Getting started

Open the app and pick one of three starts: **Add photos**, **Browse templates**, or **Try a
sample cover** (made from generated artwork, so nothing is downloaded). The **?** button (or the
`?` key) opens an illustrated guide: the five steps, tips for covers that read when tiny, every
shortcut and touch gesture, and where your data lives.

![The in-app guide: five illustrated steps, cover tips, shortcuts and touch gestures](docs/screenshots/help.jpg)

## Features

- **Photo layers:** import with the picker, drag and drop, or paste (Ctrl+V). Phone photos
  come in the right way up. Move, resize (aspect ratio locked by default) and rotate them
  (Shift snaps to 15° steps). Reorder by dragging in the Layers list or with `[` `]`. Lock and
  hide layers.
- **Crop without stretching:** double-click a photo (or press Enter), drag to pan, and
  scroll to zoom. Fit/Fill/Center are one click each.
- **Text:** double-click to edit on the canvas. Size presets, letter spacing, line height,
  pill or strip backings, shadow, and an optional two-colour gradient. Six open-licence fonts
  (Inter, Archivo Black, Anton, Lora, JetBrains Mono and the handwritten Kalam, all SIL OFL 1.1)
  ship inside the app, so a design looks the same on every device and no font is ever fetched
  from another server.
- **Templates (new):** 111 complete designs in fourteen groups:
  - *Photo & film:* Polaroid, Polaroid Pile, Film Strip, Film Roll, Contact Sheet, Slide, Moodboard
  - *Bold type:* Big Type, Duotone, Magazine, Minimal, Retro Sunset
  - *Moods:* Chill, Hype, Rainy Day, Love, Sunshine, Dreamy, Nostalgia, Focus
  - *Aesthetics:* Y2K, Swiss Poster, Scrapbook, Risograph, Newspaper
  - *Music:* Mixtape, Neon Tape, J-Card, Vinyl, Record Sleeve, Picture Disc
  - *Genres:* Hip-Hop, Punk Zine, Lo-fi, Synthwave, Jazz, Metal, Country, Pop, Techno, Classical,
    R&B, Soul, Reggae, K-pop, House/EDM, Indie Folk, Reggaeton, Blues, Alt Rock, Drum & Bass,
    Ambient, Afrobeats, Gospel, Funk, Trap, Shoegaze
  - *Decades:* 50s Diner, 60s Psychedelic, 60s Mod, 70s Groovy, Disco, 80s Memphis, VHS Tape,
    90s Grunge, 90s Rave, 2000s Emo, Burned CD, 2010s Indie, Vaporwave
  - *Occasions:* Birthday, Wedding, Holiday, Halloween, New Year's Eve, Year in Review
  - *Seasons:* Spring Bloom, Pool Day, Beach Day, Autumn Leaves, Winter Frost
  - *Kids:* Crayon Doodles, Lullaby, Dino Stomp, Blast Off, Rainbow Fun, ABC Blocks, Under the Sea
  - *Podcasts & books:* Podcast Show, Waveform, Two Hosts, True Crime, Daily Brief, Classic Novel,
    Thriller, Romance, Fantasy
  - *Workout & sports:* Gym Mode, Run Club, Game Day, Court Vibes, Yoga Flow
  - *Travel:* Passport Stamps, Postcard, Boarding Pass, Road Trip Map, Camping
  - *Study & focus:* Late Night Study, Notebook, Chalkboard, Sticky Notes

  Applying one keeps your photos (they drop into the template's frames), carries your title
  over, and leaves every layer editable. Extra photos and text are hidden, not deleted. One Undo
  puts everything back.
- **Your own templates (new):** made a look you want for a whole series of playlists? Open
  **Templates → Save as template**. It keeps the background, mood, text, shapes and drawings;
  each visible photo becomes a frame. For the next playlist, pick it under **My templates**, add
  new photos (they drop into the frames) and change the title. Saved templates hold no photos and
  stay in this browser; take them along with **Save backup** (tick *Include my saved templates*) or
  **My templates → Export all**, which saves a small templates-only `.sleeve` file to share.
- **Shapes (new):** rectangle, ellipse, line, star, heart, polygon, wave and arc stamps with
  fill or gradient fill, outline, dashes, rounded corners and a drop shadow. Stars have adjustable
  points and depth, polygons their sides, waves their count and arcs their sweep. They are
  vectors, so they stay sharp at any size.
- **Drawing:** press **B** or click **Draw** to doodle on a new transparent layer with a
  pen, marker or eraser. Works with a mouse, pen or touch. Strokes are vectors, so a drawing can
  be moved, resized and rotated like any other layer without blurring. Select a finished drawing
  (your own or a template's doodles) to change its ink colours or line width in one go. Drawing
  never changes your photos.
- **Mood:** solid or gradient background, film grain, colour wash, and brightness/contrast/
  saturation/black & white for each photo.
- **Effects (new):** per photo, sepia, hue shift, soft focus, glow and vignette. For the whole
  cover, vignette, light leak (any colour, from any side), VHS scanlines, dust & scratches and
  halftone dots. All export at full resolution. (Safari before version 18 skips the photo
  adjustments and shows the photo unchanged.)
- **Photo layouts:** 2×2, 3×3, Hero + 2 and Polaroid scatter (under **Templates**). They only
  arrange your photos. Photos snap into the slots, and empty slots show a dashed placeholder that
  never exports.
- **Spotify previews:** see the cover live at 300 px (header), 120 px (card) and 48 px (library
  row) on Spotify's dark backgrounds.
- **Readability check (new):** for each text layer, the worst-case contrast against what's behind
  it and how tall it is in the 48 px library row, with a tip when it won't read.
- **Snapping and guides:** snap to the centre, the edges, an optional safe zone and other
  layers, both while moving and while resizing. Hold Alt to drag or resize freely.
- **Select several layers:** Shift-click (or Ctrl/Cmd-click), drag a box on empty canvas, or
  Ctrl+A. Move, resize, rotate, nudge, restack, duplicate or delete them together, and align
  or space them evenly. With one layer selected, the align buttons align it to the canvas.
- **Undo/redo** for every change (Ctrl+Z / Ctrl+Shift+Z).

![The template gallery's Music tab: Mixtape, Vinyl, Neon Tape, J-Card, Record Sleeve and Picture Disc](docs/screenshots/templates.jpg)

![The Genres tab: Hip-Hop, Punk Zine, Lo-fi, Synthwave, Jazz, Metal, Country, Pop, Techno and Classical](docs/screenshots/genres.jpg)

![Draw mode: pen, marker and eraser on their own transparent layer](docs/screenshots/draw-mode.png)

## Export

JPG or PNG at 640, 1080, 2000 or 3000 px square. JPGs automatically step down in quality until
they're under Spotify's 4 MB limit. If a PNG is too big, SleeveStack offers an optimized JPG
instead. Selection handles, guides and placeholders never appear in the exported file.

**Series:** the Series tab exports one design as a set of covers, one per line of a list, each
with that line as the chosen text layer's text (`{n}`, `{nn}` and `{total}` fill in numbers).
They download as one `.zip` of numbered files. The design itself isn't changed.

![Export dialog showing a 3000 × 3000 JPG at 1.59 MB](docs/screenshots/export.png)

## Your data stays on your device

- Your work **autosaves in this browser** (IndexedDB). Reloading the page brings it back
  exactly as you left it.
- **Save backup** downloads a `.sleeve` file: a zip of your editable layers plus the original
  images, and optionally your saved templates. **Open backup** restores it on any computer and
  adds any templates in it to **My templates** (ones you already have are skipped).
- **More → Clear local data** deletes everything SleeveStack stored in this browser, saved
  templates included.
- The production build includes a Content Security Policy that blocks requests to any other
  server, so the app can't upload anything even by accident.

## Keyboard shortcuts

| Action | Keys |
|---|---|
| Undo / redo | Ctrl/Cmd+Z · Ctrl/Cmd+Shift+Z or Ctrl+Y |
| Delete · duplicate | Delete/Backspace · Ctrl/Cmd+D |
| Add to / remove from selection · select all | Shift-click or Ctrl/Cmd-click · Ctrl/Cmd+A |
| Nudge | Arrows (1 px) · Shift+Arrows (10 px) |
| Send backward / bring forward | `[` / `]` |
| Crop a photo · edit text · draw on a drawing | Enter or double-click |
| Draw on a new layer | B |
| In draw mode: pen · marker · eraser · brush size | B · M · E · `[` `]` |
| Finish crop or drawing · deselect | Esc |
| Rotate in 15° steps · drag without snapping | hold Shift · hold Alt |
| Help | `?` |

## Phones and tablets

<img src="docs/screenshots/phone.png" alt="SleeveStack on a phone: the cover on top, the Layers sheet below and a tab bar at the bottom" width="280" align="right">

On screens narrower than 900 px, SleeveStack switches to a phone layout:

- The **cover comes first** and fills the width. Tap a layer to select it and drag to move it.
  Resize and rotate handles are larger on touch screens.
- **Pinch to zoom** in and **two-finger drag** to pan. A *Fit* button appears once you've zoomed.
- A **tab bar** opens bottom sheets: **Layers** (add images, text, shapes or a drawing; reorder, hide,
  lock), **Edit** (the selected layer's settings), **Canvas** (background and mood) and
  **Preview** (the Spotify-size previews). Tap the active tab again to close its sheet.
- Crop and draw mode open the Edit sheet automatically, with their *Done* controls.
- Draw with one finger. Putting down a second finger cancels the stroke and pinches instead.
- Everything else (templates, help, new, open or save a backup, clear local data) is in the **⋯** menu.

Laptops and desktops get the full three-column editor. All features work in a recent Chrome,
Edge, Firefox or Safari, on iOS and Android too. Photo adjustments need Safari 18 or newer;
older Safari shows photos unadjusted.

<br clear="right">

## Development

Requires Node 22+.

```sh
npm install
npm run dev         # http://localhost:5173
npm run typecheck
npm run lint
npm test            # Vitest, pure logic
npm run build       # → dist/ (static; deploy to Vercel, Netlify or any static host at /)
npm run preview
```

Built with React 19, TypeScript, Vite, Tailwind CSS v4 and Konva (react-konva). Architecture
notes and the rules contributors must keep (coordinate system, export, privacy, history) are in
[AGENTS.md](AGENTS.md).

## Roadmap

Everything planned so far is built. Ideas welcome.
