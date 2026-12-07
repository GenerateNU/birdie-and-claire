import { useEffect, useRef, useState } from "react";

// The thread is drawn from the page's own layout, so it can't be an SVG file like the other
// assets: it has to follow the sections at every width, stacked or side by side.

type Point = { x: number; y: number };

type Rect = { left: number; top: number; width: number; height: number };

// Where the thread runs down beside copy, and the height it must reach that line by: the top of the
// copy it is getting past.
type Gutter = { x: number; clearY: number };

const HEART_SIZE = 28;

// How far past the content's right edge the thread runs when it has to pass beside copy.
const GUTTER = 8;

const MAX_LOOP_SIZE = 24;

// How far above the copy the thread finishes swinging out to the gutter.
const CLEARANCE = 6;

/**
 * A hand-drawn style thread behind the landing feature sections. It starts at a heart above the
 * first section, runs behind each screenshot, curls in the gaps, and ends in a heart beside the
 * closing call to action. Its parent marks what it passes through with data-thread attributes.
 */
export function FeatureThread() {
  const svgRef = useRef<SVGSVGElement>(null);
  const [drawing, setDrawing] = useState<{ width: number; height: number; path: string }>();

  useEffect(() => {
    const container = svgRef.current?.parentElement;

    if (!container) return;

    function draw() {
      if (!container) return;
      const path = threadPath(container);
      setDrawing(
        path ? { width: container.offsetWidth, height: container.offsetHeight, path } : undefined,
      );
    }

    const observer = new ResizeObserver(draw);
    observer.observe(container);

    return () => observer.disconnect();
  }, []);

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      width={drawing?.width ?? 0}
      height={drawing?.height ?? 0}
      className="pointer-events-none absolute left-0 top-0 overflow-visible text-primary"
    >
      {drawing && (
        <path
          d={drawing.path}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function threadPath(container: HTMLElement) {
  const sections = [...container.querySelectorAll<HTMLElement>("[data-thread='section']")].map(
    (section) => ({
      copy: rectWithin(required(section, "copy"), container),
      image: rectWithin(required(section, "image"), container),
    }),
  );

  const ctaCopy = container.querySelector<HTMLElement>("[data-thread='cta-copy']");

  if (sections.length === 0 || !ctaCopy) return undefined;

  const ctaButton = container.querySelector<HTMLElement>("[data-thread='cta']");
  const endCopy = rectWithin(ctaCopy, container);
  const endTarget = ctaButton ? rectWithin(ctaButton, container) : endCopy;
  const gutterX = container.offsetWidth + GUTTER;

  const startTip = { x: container.offsetWidth - HEART_SIZE, y: -CLEARANCE * 3 };
  const commands = [`M ${point(startTip)}`, heart(startTip, -1)];
  let current = startTip;

  sections.forEach((section, index) => {
    const imageCenter = center(section.image);
    const besideCopy = isAbove(section.copy, section.image);
    const gutter = besideCopy ? { x: gutterX, clearY: section.copy.top - CLEARANCE } : undefined;
    commands.push(curveTo(current, imageCenter, gutter));
    current = imageCenter;

    const next = sections[index + 1];
    const nextTop = next ? Math.min(next.copy.top, next.image.top) : endCopy.top;
    const gapTop = bottom(section.image);

    const gap = nextTop - gapTop;

    // High in the gap, so a stacked layout still has room to swing out to the gutter below it.
    const loopAt = {
      x: next ? (imageCenter.x + center(next.image).x) / 2 : imageCenter.x,
      y: gapTop + gap / 4,
    };

    commands.push(curveTo(current, loopAt), loop(gap / 6));
    current = loopAt;
  });

  const endTip = {
    x: endTarget.left + endTarget.width + HEART_SIZE,
    y: endTarget.top + endTarget.height / 2 + HEART_SIZE / 2,
  };

  const passesCopy = ctaButton !== null && isAbove(endCopy, endTarget);
  const endGutter = passesCopy ? { x: gutterX, clearY: endCopy.top - CLEARANCE } : undefined;
  commands.push(curveTo(current, endTip, endGutter), heart(endTip, 1));

  return commands.join(" ");
}

function required(section: HTMLElement, part: string) {
  const element = section.querySelector<HTMLElement>(`[data-thread='${part}']`);

  if (!element) throw new Error(`A feature section is missing its ${part} for the thread.`);

  return element;
}

// offsetTop and offsetLeft ignore transforms, so the parallax drift doesn't move the thread.
function rectWithin(element: HTMLElement, container: HTMLElement): Rect {
  let left = 0;
  let top = 0;
  let current: HTMLElement | null = element;

  while (current && current !== container) {
    left += current.offsetLeft;
    top += current.offsetTop;
    // SAFETY: offsetParent is always an HTMLElement or null for an HTMLElement in the page.
    current = current.offsetParent as HTMLElement | null;
  }

  return { left, top, width: element.offsetWidth, height: element.offsetHeight };
}

function center(rect: Rect): Point {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function bottom(rect: Rect) {
  return rect.top + rect.height;
}

function isAbove(upper: Rect, lower: Rect) {
  return bottom(upper) <= lower.top;
}

function point({ x, y }: Point) {
  return `${x.toFixed(1)},${y.toFixed(1)}`;
}

// Leaves and arrives heading straight down. With a gutter, it swoops out past the right edge, runs
// down beside the copy, and swoops back in to the target, so it never crosses text.
function curveTo(from: Point, to: Point, gutter?: Gutter) {
  if (gutter === undefined) {
    const bend = (to.y - from.y) / 2;

    return `C ${point({ x: from.x, y: from.y + bend })} ${point({ x: to.x, y: to.y - bend })} ${point(to)}`;
  }

  const out = { x: gutter.x, y: gutter.clearY };
  const drop = (out.y - from.y) / 2;
  const swoop = Math.min(120, (to.y - out.y) / 3);
  const back = { x: gutter.x, y: to.y - swoop };

  return [
    `C ${point({ x: from.x, y: from.y + drop })} ${point({ x: gutter.x, y: out.y - drop })} ${point(out)}`,
    `L ${point(back)}`,
    `C ${point({ x: gutter.x, y: to.y })} ${point({ x: to.x + swoop, y: to.y })} ${point(to)}`,
  ].join(" ");
}

// A teardrop curl to the right, like a cursive l, that ends where it started, still heading down.
function loop(space: number) {
  const size = Math.max(0, Math.min(MAX_LOOP_SIZE, space));

  if (size === 0) return "";

  const at = (dx: number, dy: number) => `${(dx * size).toFixed(1)},${(dy * size).toFixed(1)}`;

  return [
    `c ${at(0, 1.6)} ${at(1.8, 1.6)} ${at(1.6, 0)}`,
    `c ${at(-0.1, -1.5)} ${at(-1.7, -1.3)} ${at(-1.6, 0)}`,
  ].join(" ");
}

// A heart drawn from its bottom tip around both lobes and back. lean tilts the tail out of it.
function heart(tip: Point, lean: 1 | -1) {
  const size = HEART_SIZE;

  const at = (dx: number, dy: number) =>
    point({ x: tip.x + dx * size, y: tip.y - size + dy * size });

  return [
    `C ${at(0.1, 0.7)} ${at(0.6, 0.5)} ${at(0.5, 0.15)}`,
    `C ${at(0.45, -0.1)} ${at(0.1, -0.1)} ${at(0, 0.25)}`,
    `C ${at(-0.1, -0.1)} ${at(-0.45, -0.1)} ${at(-0.5, 0.15)}`,
    `C ${at(-0.6, 0.5)} ${at(-0.1, 0.7)} ${at(0.05 * lean, 1)}`,
  ].join(" ");
}
