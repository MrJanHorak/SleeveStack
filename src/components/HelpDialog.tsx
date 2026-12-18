/**
 * Help: a designed guide, not a wall of text. Hero with a fan of real template previews, then tabs:
 * the five steps, cover tips, keyboard shortcuts (keycaps), touch gestures, and where data lives.
 */
import {
  BookmarkPlus,
  Contrast,
  Download,
  Eye,
  HardDrive,
  Hand,
  ImagePlus,
  LayoutTemplate,
  Move,
  Palette,
  PenLine,
  Pointer,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Type,
  X,
  ZoomIn,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { TemplateFan } from "./TemplateFan";

type Tab = "start" | "tips" | "keys" | "touch" | "data";

const STEPS: {
  icon: LucideIcon;
  color: string;
  title: string;
  text: string;
}[] = [
  {
    icon: ImagePlus,
    color: "#1ed760",
    title: "Add photos",
    text: "Use the button, drag & drop or paste. Or pick a template first: photos drop straight into its frames.",
  },
  {
    icon: Move,
    color: "#4cc9f0",
    title: "Arrange",
    text: "Drag, resize, rotate. Double-click a photo to crop it, or a text to edit it. Add shapes and doodles.",
  },
  {
    icon: Palette,
    color: "#f9c74f",
    title: "Set the mood",
    text: "Under Canvas: solid or gradient background, film grain and a colour wash that ties photos together.",
  },
  {
    icon: Eye,
    color: "#ff6fae",
    title: "Check it small",
    text: "The previews show the cover at Spotify sizes. The readability check flags text that disappears at 48px.",
  },
  {
    icon: Download,
    color: "#b388ff",
    title: "Export",
    text: "A square JPG under Spotify’s 4 MB limit. Then in Spotify, edit the playlist’s details and choose the image.",
  },
];

const TIPS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Type,
    title: "Go big",
    text: "Most people see your cover at 48px. One or two big words beat a sentence.",
  },
  {
    icon: Contrast,
    title: "Contrast first",
    text: "Light text on a busy photo vanishes. Add a backing or shadow, or darken the photo.",
  },
  {
    icon: Palette,
    title: "One mood",
    text: "A colour wash or black & white makes mismatched photos look like a set.",
  },
  {
    icon: LayoutTemplate,
    title: "Leave air",
    text: "Empty space reads as confident. Not every corner needs a sticker.",
  },
  {
    icon: BookmarkPlus,
    title: "Make it a series",
    text: "Templates → Save as template keeps your style. Next playlist: apply it, add new photos, change the title.",
  },
  {
    icon: Sparkles,
    title: "Match the mood",
    text: "Moods and Aesthetics templates (chill, rainy day, Y2K, risograph…) set colour and type in one click.",
  },
];

/** Each row: alternative key combos (each a list of keys), then what they do. */
const KEYS: [string[][], string][] = [
  [
    [
      ["Ctrl", "Z"],
      ["Ctrl", "Shift", "Z"],
    ],
    "Undo · redo",
  ],
  [[["Del"], ["Ctrl", "D"]], "Delete · duplicate"],
  [[["Shift", "click"], ["Ctrl", "A"]], "Add to selection · select all"],
  [[["←↑→↓"], ["Shift", "←↑→↓"]], "Nudge 1px · 10px"],
  [[["["], ["]"]], "Send backward · bring forward"],
  [[["Enter"]], "Crop photo · edit text · draw on drawing"],
  [[["B"], ["M"], ["E"]], "Draw · marker · eraser"],
  [[["Esc"]], "Done / cancel · deselect"],
  [[["Shift"]], "Hold while rotating: 15° steps"],
  [[["Alt"]], "Hold while dragging: no snapping"],
  [[["?"]], "This help"],
];

const GESTURES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Pointer,
    title: "Tap",
    text: "Select a layer (or tap it in Layers).",
  },
  {
    icon: Move,
    title: "Drag",
    text: "Move it. Corners resize, the top handle rotates.",
  },
  {
    icon: ZoomIn,
    title: "Pinch",
    text: "Zoom the canvas; drag with two fingers to pan.",
  },
  { icon: Hand, title: "Double-tap", text: "Edit text or crop a photo." },
  {
    icon: PenLine,
    title: "Draw",
    text: "Draw button, then one finger. A second finger cancels.",
  },
];

const DATA: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: HardDrive,
    title: "Autosaved here",
    text: "Your work is kept in this browser only and restored when you come back.",
  },
  {
    icon: BookmarkPlus,
    title: "Saved templates",
    text: "Your own templates keep layout, colours, text and drawings, but no photos. Move or share them as a .sleeve file (My templates → Export all).",
  },
  {
    icon: Save,
    title: "Backups",
    text: "Save backup downloads a .sleeve file (layers, original photos and, if you like, your templates) to open on any device.",
  },
  {
    icon: Trash2,
    title: "Clear local data",
    text: "Removes everything SleeveStack stored in this browser, including your saved templates.",
  },
];

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-b-[3px] border-white/15 bg-white/[0.07] px-1.5 font-mono text-[11px] text-neutral-100">
      {children}
    </kbd>
  );
}

function Card({
  icon: Icon,
  title,
  text,
  color = "#1ed760",
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  color?: string;
}) {
  return (
    <div className="flex gap-3 rounded-xl border border-white/[0.06] bg-white/[0.03] p-3">
      <span
        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg"
        style={{ background: `${color}22`, color }}
      >
        <Icon size={18} />
      </span>
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-white">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-neutral-400">
          {text}
        </p>
      </div>
    </div>
  );
}

export function HelpDialog({
  onClose,
  touch,
  onOpenTemplates,
}: {
  onClose: () => void;
  touch: boolean;
  onOpenTemplates: () => void;
}) {
  const [tab, setTab] = useState<Tab>("start");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const input: { id: Tab; label: string }[] = [
    { id: "keys", label: "Keyboard" },
    { id: "touch", label: "Touch" },
  ];
  const tabs: { id: Tab; label: string }[] = [
    { id: "start", label: "Get started" },
    { id: "tips", label: "Cover tips" },
    ...(touch ? [...input].reverse() : input),
    { id: "data", label: "Your data" },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-label="Help"
        className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#16181b] shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="relative shrink-0 overflow-hidden bg-[radial-gradient(120%_140%_at_0%_0%,#1ed76033_0%,transparent_55%),radial-gradient(120%_140%_at_100%_0%,#ff2e8833_0%,transparent_55%),linear-gradient(180deg,#22262b,#16181b)] px-5 pt-5 pb-4">
          <button
            className="icon-btn absolute top-3 right-3 z-10"
            title="Close"
            onClick={onClose}
          >
            <X size={16} />
          </button>
          <div className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold tracking-[0.2em] text-[#1ed760] uppercase">
                SleeveStack guide
              </p>
              <h2 className="mt-1 text-2xl leading-tight font-black tracking-tight text-white sm:text-[28px]">
                Make a cover people
                <br />
                <span className="bg-gradient-to-r from-[#1ed760] via-[#4cc9f0] to-[#ff6fae] bg-clip-text text-transparent">
                  stop scrolling for.
                </span>
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-neutral-400">
                Five steps, a few rules of thumb, and every shortcut.
              </p>
            </div>
            <TemplateFan className="mr-8 hidden h-28 w-44 shrink-0 sm:block" />
          </div>
          <div className="mt-4 flex gap-1 overflow-x-auto" role="tablist">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition ${tab === t.id ? "bg-white text-black" : "text-neutral-300 hover:bg-white/10"}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 overflow-y-auto p-5" role="tabpanel">
          {tab === "start" && (
            <>
              <ol className="space-y-0">
                {STEPS.map((s, i) => (
                  <li key={s.title} className="flex gap-3">
                    <span className="flex w-9 shrink-0 flex-col items-center">
                      <span
                        className="grid h-9 w-9 place-items-center rounded-full text-sm font-black text-black"
                        style={{ background: s.color }}
                      >
                        {i + 1}
                      </span>
                      {i < STEPS.length - 1 && (
                        <span className="w-px flex-1 bg-gradient-to-b from-white/20 to-white/5" />
                      )}
                    </span>
                    <div className="mb-2.5 min-w-0 flex-1 rounded-xl border border-white/[0.06] bg-white/[0.03] p-3">
                      <p className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
                        <s.icon size={14} style={{ color: s.color }} />{" "}
                        {s.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-neutral-400">
                        {s.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-2 flex flex-wrap gap-2 pl-12">
                <button
                  className="btn-primary"
                  onClick={() => {
                    onClose();
                    onOpenTemplates();
                  }}
                >
                  <LayoutTemplate size={15} /> Browse templates
                </button>
                <button className="btn" onClick={onClose}>
                  Start designing
                </button>
              </div>
            </>
          )}

          {tab === "tips" && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {TIPS.map((t, i) => (
                <Card key={t.title} {...t} color={STEPS[i % STEPS.length].color} />
              ))}
            </div>
          )}

          {tab === "keys" && (
            <>
              <ul className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] bg-white/[0.02]">
                {KEYS.map(([combos, label]) => (
                  <li
                    key={label}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <span className="text-xs text-neutral-300">{label}</span>
                    <span className="flex flex-wrap items-center justify-end gap-1.5">
                      {combos.map((combo, ci) => (
                        <span key={ci} className="flex items-center gap-0.5">
                          {ci > 0 && (
                            <span className="mr-1 text-[10px] text-neutral-600">
                              /
                            </span>
                          )}
                          {combo.map((k, ki) => (
                            <span
                              key={ki}
                              className="flex items-center gap-0.5"
                            >
                              {ki > 0 && (
                                <span className="text-[10px] text-neutral-500">
                                  +
                                </span>
                              )}
                              <Kbd>{k}</Kbd>
                            </span>
                          ))}
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-neutral-500">
                On a Mac, use ⌘ Cmd instead of Ctrl. Shortcuts are ignored while
                you type.
              </p>
            </>
          )}

          {tab === "touch" && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {GESTURES.map((g, i) => (
                <Card key={g.title} {...g} color={STEPS[i].color} />
              ))}
            </div>
          )}

          {tab === "data" && (
            <>
              <div className="mb-3 flex items-center gap-3 rounded-xl bg-[#1ed760]/10 p-3 ring-1 ring-[#1ed760]/25">
                <ShieldCheck size={22} className="shrink-0 text-[#1ed760]" />
                <p className="text-xs leading-relaxed text-neutral-200">
                  <b className="text-white">Nothing leaves your device.</b> No
                  account, no server, no analytics: your photos are never
                  uploaded.
                </p>
              </div>
              <div className="grid gap-2.5">
                {DATA.map((d) => (
                  <Card key={d.title} {...d} color="#4cc9f0" />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
