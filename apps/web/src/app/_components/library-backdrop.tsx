"use client";

import { useEffect, useRef } from "react";
import { cn } from "@zchat/ui";

// The layers behind the library: a perspective "tunnel", a dot grid and a field of
// distant document fragments. The far layers shift slightly with the mouse for depth.

type Fragment = { x: number; y: number; rotate: number; size: "sm" | "md"; delay: number };

/** Repeatable pseudo-random numbers, so the layout is the same on the server and in the browser. */
function seededRandom(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

/** Small far-away pages, scattered in the left and right bands (never behind the chat). */
function makeFragments(count: number): Fragment[] {
  const random = seededRandom(42);
  return Array.from({ length: count }, (_, index) => {
    const onLeft = index % 2 === 0;
    const band = 2 + random() * 22;
    return {
      x: onLeft ? band : 100 - band,
      y: 3 + random() * 94,
      rotate: -25 + random() * 50,
      size: random() > 0.5 ? "md" : "sm",
      delay: random() * 9,
    };
  });
}

const fragments = makeFragments(30);

// Frames shrinking towards the centre, plus lines from the centre to points around the edge.
const tunnelFrames = [10, 22, 34];
const tunnelRays: Array<[number, number]> = [
  [0, 0], [25, 0], [50, 0], [75, 0], [100, 0],
  [100, 25], [100, 50], [100, 75],
  [100, 100], [75, 100], [50, 100], [25, 100], [0, 100],
  [0, 75], [0, 50], [0, 25],
];

/** Moves a layer opposite the mouse. `strength` is the most it moves, in px. */
function parallax(strength: number): React.CSSProperties {
  return {
    translate: `calc(var(--mouse-x, 0) * ${-strength}px) calc(var(--mouse-y, 0) * ${-strength}px)`,
    transition: "translate 600ms ease-out",
  };
}

export function LibraryBackdrop({ isEmpty }: { isEmpty: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  // Store the mouse position (-1 to 1 on each axis) in CSS variables. No re-renders needed.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    function handleMove(event: MouseEvent) {
      const x = (event.clientX / window.innerWidth) * 2 - 1;
      const y = (event.clientY / window.innerHeight) * 2 - 1;
      ref.current?.style.setProperty("--mouse-x", x.toFixed(3));
      ref.current?.style.setProperty("--mouse-y", y.toFixed(3));
    }

    window.addEventListener("mousemove", handleMove);
    return () => window.removeEventListener("mousemove", handleMove);
  }, []);

  return (
    <div ref={ref} aria-hidden="true" className="absolute inset-0">
      {/* Tunnel: fades out in the middle so it never sits behind the chat. */}
      <svg
        className="absolute -inset-4 h-[calc(100%+2rem)] w-[calc(100%+2rem)] mask-[radial-gradient(ellipse_at_center,transparent_30%,black_85%)]"
        style={parallax(6)}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {tunnelFrames.map((inset) => (
          <rect
            key={inset}
            x={inset}
            y={inset}
            width={100 - inset * 2}
            height={100 - inset * 2}
            fill="none"
            vectorEffect="non-scaling-stroke"
            className="stroke-border"
          />
        ))}
        {tunnelRays.map(([x, y]) => (
          <line key={`${x}-${y}`} x1={50} y1={50} x2={x} y2={y} vectorEffect="non-scaling-stroke" className="stroke-border" />
        ))}
      </svg>

      {/* Dot grid, also fading towards the centre. */}
      <div className="absolute inset-0 bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] bg-size-[22px_22px] mask-[radial-gradient(ellipse_at_center,transparent_35%,black_80%)]" />

      {/* Distant fragments. */}
      <div className="absolute inset-0" style={parallax(14)}>
        {fragments.map((fragment, index) => (
          <div
            key={index}
            className="absolute"
            style={{ left: `${fragment.x}%`, top: `${fragment.y}%`, transform: `translate(-50%, -50%) rotate(${fragment.rotate}deg)` }}
          >
            <div
              className={cn(
                "flex flex-col gap-1 rounded-sm p-1.5 opacity-60 blur-[1.5px] motion-safe:animate-float",
                fragment.size === "md" ? "h-14 w-11" : "h-10 w-8",
                isEmpty ? "border border-dashed border-border" : "border border-border bg-background shadow-raised-subtle",
              )}
              style={{ animationDelay: `${fragment.delay}s` }}
            >
              <div className="h-0.5 w-3/4 rounded-full bg-border" />
              <div className="h-0.5 w-full rounded-full bg-muted" />
              <div className="h-0.5 w-2/3 rounded-full bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
