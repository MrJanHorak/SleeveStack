/** "?" help: how to get started, gestures/shortcuts, and where your data lives. */
import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

const KEYS: [string, string][] = [
  ['Undo / redo', 'Ctrl/Cmd+Z · Ctrl/Cmd+Shift+Z'],
  ['Delete · duplicate', 'Delete · Ctrl/Cmd+D'],
  ['Nudge', 'Arrows · Shift+Arrows (10 px)'],
  ['Backward / forward', '[ / ]'],
  ['Crop photo · edit text · draw on drawing', 'Enter or double-click'],
  ['Draw on a new layer', 'B'],
  ['Pen · marker · eraser · brush size', 'B · M · E · [ ] (while drawing)'],
  ['Finish / cancel · deselect', 'Esc'],
  ['Rotate in 15° steps · drag without snapping', 'hold Shift · hold Alt'],
  ['This help', '?'],
];

const GESTURES: [string, string][] = [
  ['Select a layer', 'Tap it (or tap it in Layers)'],
  ['Move · resize · rotate', 'Drag it · drag a corner · drag the top handle'],
  ['Zoom · pan the canvas', 'Pinch · drag with two fingers'],
  ['Edit text · crop a photo', 'Double-tap it'],
  ['Draw', 'Draw button, then one finger'],
];

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-xs">
      {rows.map(([a, b]) => (
        <div key={a} className="contents">
          <dt className="text-neutral-400">{a}</dt>
          <dd className="text-right text-neutral-200">{b}</dd>
        </div>
      ))}
    </dl>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-5">
      <h3 className="label mb-2">{title}</h3>
      {children}
    </section>
  );
}

export function HelpDialog({ onClose, touch }: { onClose: () => void; touch: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const gestures = (
    <Block title="Touch">
      <Rows rows={GESTURES} />
    </Block>
  );
  const keys = (
    <Block title="Mouse & keyboard">
      <Rows rows={KEYS} />
    </Block>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label="Help"
        className="max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-xl border border-white/10 bg-[#1A1D21] p-5 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between">
          <h2 className="text-base font-semibold">How to make a cover</h2>
          <button className="icon-btn" title="Close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <ol className="mb-5 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-neutral-300">
          <li>
            <b className="text-white">Add photos</b> (button, drag &amp; drop or paste) — or start from a <b className="text-white">template</b>.
          </li>
          <li>Arrange them: drag, resize, rotate, crop. Add a title, shapes or a doodle.</li>
          <li>
            Set the mood under <b className="text-white">Canvas</b>: background, film grain, colour wash.
          </li>
          <li>
            Check the <b className="text-white">previews</b> — Spotify mostly shows covers tiny, so make sure the title still reads.
          </li>
          <li>
            <b className="text-white">Export</b> a JPG (kept under Spotify’s 4 MB limit) and upload it in Spotify.
          </li>
        </ol>
        {touch ? (
          <>
            {gestures}
            {keys}
          </>
        ) : (
          <>
            {keys}
            {gestures}
          </>
        )}
        <Block title="Your data">
          <p className="text-xs leading-relaxed text-neutral-400">
            Everything runs in this browser. Your work autosaves here only; nothing is uploaded. Use <b className="text-neutral-200">Save backup</b> to
            keep a <code>.sleeve</code> file you can open on another device, and <b className="text-neutral-200">Clear local data</b> to remove it all.
          </p>
        </Block>
      </div>
    </div>
  );
}
