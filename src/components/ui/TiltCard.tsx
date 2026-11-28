"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export function TiltCard({
  children,
  className,
  max = 5,
  smoke = false,
}: {
  children: React.ReactNode;
  className?: string;
  max?: number;
  smoke?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const target = useRef({ x: 58, y: 42, on: 0 });
  const cur = useRef({ x: 58, y: 42, o: 0, rx: 0, ry: 0 });
  const [view, setView] = useState({ x: 58, y: 42, o: 0, rx: 0, ry: 0 });
  // Kick the animation loop from event handlers — it stops itself once the
  // easing settles instead of running a perpetual 60fps setState cycle.
  const wake = useRef<() => void>(() => undefined);

  const move = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    target.current = {
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
      on: 1,
    };
    wake.current();
  }, []);

  const leave = useCallback(() => {
    target.current.on = 0;
    wake.current();
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let frame = 0;
    let visible = false;

    function start() {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
    }

    function tick() {
      frame = 0;
      const t = target.current;
      const c = cur.current;
      c.x += (t.x - c.x) * 0.035;
      c.y += (t.y - c.y) * 0.035;
      c.o += ((t.on ? 0.9 : 0.22) - c.o) * 0.028;
      const nx = (c.x / 100 - 0.5) * max;
      const ny = (0.5 - c.y / 100) * max;
      c.ry += (nx - c.ry) * 0.04;
      c.rx += (ny - c.rx) * 0.04;
      setView({ x: c.x, y: c.y, o: c.o, rx: c.rx, ry: c.ry });
      // Settled: no pointer target and the smoke has eased back to rest —
      // stop scheduling frames until the next pointer event or re-entry.
      const settled =
        !t.on &&
        Math.abs(t.x - c.x) < 0.5 &&
        Math.abs(t.y - c.y) < 0.5 &&
        Math.abs(0.22 - c.o) < 0.01 &&
        Math.abs(c.rx) < 0.02 &&
        Math.abs(c.ry) < 0.02;
      if (!settled) start();
    }

    wake.current = start;
    // Hidden variants (e.g. the mobile hero on desktop) never intersect, so
    // their loop never starts; scrolled-off cards stop until they re-enter.
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
    });
    io.observe(node);
    const onVisibility = () => {
      if (document.hidden) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      } else {
        start();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      wake.current = () => undefined;
      if (frame) cancelAnimationFrame(frame);
    };
  }, [max]);

  return (
    <div className="h-full w-full [perspective:1400px]">
      <div
        ref={ref}
        onPointerMove={move}
        onPointerLeave={leave}
        className={cn("relative h-full w-full overflow-hidden", className)}
        style={{ transform: `rotateX(${view.rx}deg) rotateY(${view.ry}deg)`, transition: "none" }}
      >
        {children}
        {smoke ? (
          <div className="pointer-events-none absolute inset-0 z-[2]" aria-hidden>
            <div
              className="red-smoke absolute h-[520px] w-[520px] rounded-full"
              style={{ left: `${view.x}%`, top: `${view.y}%`, opacity: view.o }}
            />
            <div
              className="red-smoke-2 absolute h-[340px] w-[340px] rounded-full"
              style={{ left: `${view.x + 8}%`, top: `${view.y - 6}%`, opacity: view.o * 0.75 }}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
