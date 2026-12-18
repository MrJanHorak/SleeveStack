/** Empty-canvas welcome: a fan of real templates, three ways to start, and a link to the guide. */
import {
  ArrowRight,
  CircleHelp,
  ImagePlus,
  LayoutTemplate,
  Loader2,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useRef, useState } from "react";
import { TEMPLATES } from "../utils/templates";
import { TemplateFan } from "./TemplateFan";

function Choice({
  icon: Icon,
  title,
  text,
  onClick,
  primary = false,
  busy = false,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  onClick: () => void;
  primary?: boolean;
  busy?: boolean;
}) {
  return (
    <button
      className={`group flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${
        primary
          ? "bg-[#1ed760] text-black hover:bg-[#3be477]"
          : "border border-white/10 bg-white/[0.04] text-white hover:border-white/25 hover:bg-white/[0.07]"
      }`}
      onClick={onClick}
      disabled={busy}
    >
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${primary ? "bg-black/15" : "bg-white/10"}`}
      >
        {busy ? (
          <Loader2 size={17} className="animate-spin" />
        ) : (
          <Icon size={17} />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold">{title}</span>
        <span
          className={`block text-[11px] ${primary ? "text-black/65" : "text-neutral-400"}`}
        >
          {text}
        </span>
      </span>
      <ArrowRight
        size={15}
        className="shrink-0 opacity-50 transition group-hover:translate-x-0.5 group-hover:opacity-100"
      />
    </button>
  );
}

export function StartScreen({
  onImportFiles,
  onOpenTemplates,
  onOpenHelp,
  onTrySample,
}: {
  onImportFiles: (files: File[]) => void;
  onOpenTemplates: () => void;
  onOpenHelp: () => void;
  onTrySample: () => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  return (
    <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center overflow-y-auto p-3">
      <div className="pointer-events-auto w-full max-w-sm overflow-hidden rounded-2xl border border-white/10 bg-[#16181b]/95 shadow-2xl backdrop-blur">
        <div className="bg-[radial-gradient(120%_120%_at_0%_0%,#1ed76030_0%,transparent_55%),radial-gradient(120%_120%_at_100%_0%,#ff2e8830_0%,transparent_55%)] px-5 pt-4 pb-3 text-center">
          <TemplateFan
            className="mx-auto h-28 w-56"
            card="w-[88px]"
            spread={30}
          />
          <p className="mt-2 text-[10px] font-semibold tracking-[0.14em] text-[#1ed760] uppercase">
            Free playlist cover maker
          </p>
          <h1 className="mt-1 text-xl leading-tight font-black tracking-tight text-white">
            Your playlist deserves
            <br />
            <span className="bg-gradient-to-r from-[#1ed760] via-[#4cc9f0] to-[#ff6fae] bg-clip-text text-transparent">
              a better cover.
            </span>
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">
            Design it here, check it at Spotify sizes, export. Nothing leaves
            this device.
          </p>
        </div>
        <div className="grid gap-2 p-4 pt-2">
          <Choice
            icon={ImagePlus}
            title="Add photos"
            text="Start from your own pictures"
            primary
            onClick={() => inputRef.current?.click()}
          />
          <Choice
            icon={LayoutTemplate}
            title="Browse templates"
            text={`${TEMPLATES.length} designs, from polaroids to podcasts`}
            onClick={onOpenTemplates}
          />
          <Choice
            icon={Sparkles}
            title="Try a sample cover"
            text="See how it works in one click"
            busy={loading}
            onClick={() => {
              setLoading(true);
              void onTrySample().finally(() => setLoading(false));
            }}
          />
          <button
            className="mx-auto mt-1 flex items-center gap-1.5 text-[11px] text-neutral-400 hover:text-white"
            onClick={onOpenHelp}
          >
            <CircleHelp size={13} /> How it works
          </button>
        </div>
        <nav
          aria-label="Guides"
          className="flex flex-wrap justify-center gap-x-3 gap-y-1 border-t border-white/5 px-4 py-2.5 text-[11px] text-neutral-500"
        >
          <a className="hover:text-white" href="/guides/spotify-playlist-cover-size/">
            Cover size guide
          </a>
          <a className="hover:text-white" href="/guides/change-spotify-playlist-cover/">
            How to change a cover
          </a>
          <a className="hover:text-white" href="/playlist-cover-templates/">
            All templates
          </a>
          <span className="w-full text-center text-[10px] text-neutral-600">
            Not affiliated with Spotify.
          </span>
        </nav>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            onImportFiles([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
