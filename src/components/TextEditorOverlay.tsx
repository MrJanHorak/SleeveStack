/**
 * In-place text editing. Konva has no native text input, so a <textarea> is positioned exactly
 * over the text layer (same center, rotation, font metrics in screen px) while the Konva text hides.
 * Enter commits (Shift+Enter = newline), Esc cancels, blur commits.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import type { TextLayer } from '../types/project';
import { fontSizePx } from '../utils/textLayout';

export function TextEditorOverlay({
  layer,
  scale,
  originX,
  originY,
  onCommit,
  onCancel,
}: {
  layer: TextLayer;
  scale: number;
  originX: number;
  originY: number;
  onCommit: (text: string) => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState(layer.text);
  const done = useRef(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.select();
  }, []);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight}px`;
  }, [value, scale]);

  const finish = (commit: boolean) => {
    if (done.current) return;
    done.current = true;
    if (commit) onCommit(value);
    else onCancel();
  };

  const fs = fontSizePx(layer) * scale;
  const w = layer.width * scale;

  return (
    <textarea
      ref={ref}
      aria-label="Edit text"
      value={value}
      spellCheck={false}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => finish(true)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          finish(true);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          finish(false);
        }
      }}
      className="absolute z-10 resize-none overflow-hidden border-0 bg-black/30 p-0 outline-2 outline-offset-2 outline-[#1ed760] outline-dashed"
      style={{
        left: originX + layer.x * scale - w / 2,
        top: originY + layer.y * scale,
        width: w,
        transform: `translateY(-50%) rotate(${layer.rotation}deg)`,
        transformOrigin: 'center center',
        font: `${layer.fontStyle} ${fs}px ${layer.fontFamily}`,
        lineHeight: layer.lineHeight,
        letterSpacing: `${layer.letterSpacing * scale}px`,
        textAlign: layer.align,
        color: layer.color,
        whiteSpace: 'pre-wrap',
        overflowWrap: 'break-word',
      }}
    />
  );
}
