/** A small fan of real template previews, used as decoration in Help and on the start screen. */
import { templateById, type TemplateId } from "../utils/templates";
import { TemplatePreview } from "./TemplatePreview";

/** Real templates fanned out in the hero (and on the start screen). */
const FAN: TemplateId[] = ["polaroid", "retro-sun", "vinyl", "birthday"];

export function TemplateFan({
  className = "",
  card = "w-24",
  spread = 26,
}: {
  className?: string;
  card?: string;
  spread?: number;
}) {
  return (
    <div className={`relative ${className}`} aria-hidden>
      {FAN.map((id, i) => {
        const t = templateById(id);
        return (
          t && (
            <div
              key={id}
              className={`absolute top-1/2 left-1/2 ${card} -translate-x-1/2 -translate-y-1/2`}
              style={{ zIndex: i }}
            >
              <div
                className="rounded-md shadow-[0_10px_24px_rgba(0,0,0,0.5)] ring-1 ring-white/10"
                style={{
                  transform: `translateX(${(i - 1.5) * spread}px) translateY(${Math.abs(i - 1.5) * 6}px) rotate(${(i - 1.5) * 9}deg)`,
                }}
              >
                <TemplatePreview
                  template={t}
                  className="block aspect-square w-full rounded-md"
                />
              </div>
            </div>
          )
        );
      })}
    </div>
  );
}
