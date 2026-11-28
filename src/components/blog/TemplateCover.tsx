"use client";

import { useEffect, useRef } from "react";
import { COVER_HEIGHT, COVER_WIDTH, drawNovexaCover } from "@/lib/blogCoverTemplate";

/**
 * Live preview of the generated NovexaHub cover. Renders the exact canvas the
 * upload pipeline will submit — what the contributor sees is pixel-identical
 * to what gets stored — at the real 16:9 display aspect ratio.
 */
export function TemplateCoverPreview({
  title,
  category,
  className,
}: {
  title: string;
  category?: string;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let cancelled = false;
    const draw = () => {
      if (!cancelled) drawNovexaCover(ctx, { title, category });
    };
    draw();
    // The display font may still be streaming in — repaint once it settles so
    // the preview matches the file generated at submit time.
    void Promise.resolve(document.fonts?.ready).then(draw);
    return () => {
      cancelled = true;
    };
  }, [title, category]);

  return (
    <canvas
      ref={ref}
      width={COVER_WIDTH}
      height={COVER_HEIGHT}
      role="img"
      aria-label={`Preview of the generated NovexaHub cover for “${title || "your article"}”`}
      className={className ?? "block h-auto w-full"}
    />
  );
}
