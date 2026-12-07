import { type RefObject, useLayoutEffect, useRef, useState } from "react";

// The thread is drawn from the page's own layout, so it can't be an SVG file like the other
// assets: it has to follow the sections at every width, stacked or side by side.

type Point = { x: number; y: number };

type Rect = { left: number; top: number; width: number; height: number };

// Where the thread runs down beside copy, and the height it must reach that line by: the top of the
// copy it is getting past.
type Gutter = { x: number; clearY: number };

// The column width the thread's sizes come from: Figma's 1040px feature column.
const DESIGN_WIDTH = 1040;

// How far past the copy the thread runs when it passes beside it.
const GUTTER = 24;

const MAX_LOOP_SIZE = 24;

// How far above the copy the thread finishes swinging out to the gutter.
const CLEARANCE = 6;

// How far the run down the gutter sways either side.
const WAVE_SWAY = 28;

// Figma's heart, from the thread in the Features tab frame, measured from where the thread arrives.
// It climbs into the right lobe, dips to the notch, rounds the left lobe, crosses itself at the
// tip, and leaves as a tail curling down. At scale 1 it is about 66px wide.
const HEART: [Point, Point, Point][] = [
  [
    { x: 30, y: -22.8 },
    { x: 29.6, y: -33.9 },
    { x: 24.6, y: -39.9 },
  ],
  [
    { x: 18.9, y: -46.7 },
    { x: 7.2, y: -47.9 },
    { x: 1.1, y: -40.4 },
  ],
  [
    { x: -4.7, y: -33.4 },
    { x: -3.7, y: -32 },
    { x: -5.4, y: -30.9 },
  ],
  [
    { x: -5.7, y: -30 },
    { x: -8.7, y: -43.1 },
    { x: -15.4, y: -47.4 },
  ],
  [
    { x: -25.4, y: -53.9 },
    { x: -35.4, y: -47.4 },
    { x: -35.9, y: -37.9 },
  ],
  [
    { x: -36.4, y: -28.4 },
    { x: -27.8, y: -13.8 },
    { x: -17.4, y: -3.4 },
  ],
  [
    { x: -3.9, y: 11.1 },
    { x: 7.6, y: 16.6 },
    { x: 22, y: 26.6 },
  ],
  [
    { x: 40, y: 39.1 },
    { x: 59, y: 73.3 },
    { x: 40.5, y: 98.9 },
  ],
];

const HEART_TAIL = HEART[HEART.length - 1][2];

// How far the left lobe reaches left of the arrival point, and how far below it the thread crosses.
const HEART_LEFT = -36.4;

const HEART_CROSSING_DEPTH = 27;

// The direction the thread comes into the heart from: down and to the left of where it arrives.
const HEART_APPROACH = { x: -84, y: 64 };

// One stretch of thread, in the container's coordinates, and the section it draws in with.
type Piece = { owner: HTMLElement; path: string };

type FeatureThreadProps = {
  // The positioned box the thread is measured against, holding the sections and the closing row.
  containerRef: RefObject<HTMLElement | null>;
};

/**
 * A hand-drawn style thread through the landing feature sections. It starts at a heart above the
 * first section, runs behind each screenshot, curls in the gaps, and ends in a heart beside the
 * closing call to action. The container marks what it passes through with data-thread attributes.
 * Each section's stretch draws along its length as that section scrolls in, so the thread runs
 * down the page with them.
 */
export function FeatureThread({ containerRef }: FeatureThreadProps) {
  const [drawing, setDrawing] = useState<{ width: number; height: number; pieces: Piece[] }>();
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);

  useLayoutEffect(() => {
    const container = containerRef.current;

    if (!container) return;

    function draw() {
      if (!container) return;
      const pieces = threadPieces(container);
      setDrawing(
        pieces
          ? { width: container.offsetWidth, height: container.offsetHeight, pieces }
          : undefined,
      );
    }

    const observer = new ResizeObserver(draw);
    observer.observe(container);

    return () => observer.disconnect();
  }, [containerRef]);

  useLayoutEffect(() => {
    if (!drawing) return;

    const pieces = drawing.pieces;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    function update() {
      frame = 0;
      pieces.forEach((piece, index) => {
        const path = pathRefs.current[index];

        if (path) path.style.strokeDashoffset = String(1 - drawnShare(piece.owner));
      });
    }

    function schedule() {
      if (frame) return;
      frame = requestAnimationFrame(update);
    }

    // With pathLength 1, a dash and a gap of 1 each let the offset run from hidden (1) to drawn (0).
    function start() {
      for (const path of pathRefs.current) {
        if (path) path.style.strokeDasharray = "1 1";
      }

      update();
      window.addEventListener("scroll", schedule, { passive: true });
      window.addEventListener("resize", schedule);
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);

      for (const path of pathRefs.current) {
        if (!path) continue;
        path.style.strokeDasharray = "";
        path.style.strokeDashoffset = "";
      }
    }

    // The setting can change while the page is open, so follow it rather than reading it once.
    function followPreference() {
      if (reduceMotion.matches) stop();
      else start();
    }

    if (!reduceMotion.matches) start();
    reduceMotion.addEventListener("change", followPreference);

    return () => {
      reduceMotion.removeEventListener("change", followPreference);
      stop();
    };
  }, [drawing]);

  if (!drawing) return null;

  // Painted before the sections, which are positioned, so it sits behind their copy and
  // screenshots. It sits outside them so their fade-in doesn't fade the thread too.
  return (
    <svg
      aria-hidden="true"
      width={drawing.width}
      height={drawing.height}
      className="pointer-events-none absolute left-0 top-0 overflow-visible text-primary"
    >
      {drawing.pieces.map((piece, index) => (
        <path
          // The pieces are rebuilt together in a fixed order, one per section.
          key={index}
          ref={(path) => {
            pathRefs.current[index] = path;
          }}
          d={piece.path}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

// How much of a section's stretch is drawn: none as its top enters at the bottom of the screen,
// all of it once its middle reaches the middle of the screen. The closing row never gets that far,
// since the page ends first, so a stretch is also done once the page is scrolled to the bottom.
function drawnShare(owner: HTMLElement) {
  const viewport = window.innerHeight;
  const rect = owner.getBoundingClientRect();
  const top = rect.top + window.scrollY;
  const start = top - viewport;
  const centered = top + rect.height / 2 - viewport / 2;
  const bottom = document.documentElement.scrollHeight - viewport;
  const end = Math.min(centered, bottom);

  if (end <= start) return 1;

  return Math.max(0, Math.min(1, (window.scrollY - start) / (end - start)));
}

function threadPieces(container: HTMLElement): Piece[] | undefined {
  const sections = [...container.querySelectorAll<HTMLElement>("[data-thread='section']")].map(
    (section) => ({
      element: section,
      copy: rectWithin(required(section, "copy"), container),
      image: rectWithin(required(section, "image"), container),
    }),
  );

  const ctaRow = container.querySelector<HTMLElement>("[data-thread='cta-row']");
  const ctaCopy = container.querySelector<HTMLElement>("[data-thread='cta-copy']");

  if (sections.length === 0 || !ctaRow || !ctaCopy) return undefined;

  const width = container.offsetWidth;
  const scale = Math.min(1, Math.max(0.55, width / DESIGN_WIDTH));
  const ctaButton = container.querySelector<HTMLElement>("[data-thread='cta']");
  const endCopy = rectWithin(ctaCopy, container);
  const endTarget = ctaButton ? rectWithin(ctaButton, container) : endCopy;

  function gutterBeside(copy: Rect): Gutter {
    return { x: Math.min(width + GUTTER / 3, right(copy) + GUTTER), clearY: copy.top - CLEARANCE };
  }

  // The first heart sits in the room above the first section's top right corner, its tail
  // dropping into it.
  const startHeart = {
    x: width - HEART_TAIL.x * scale,
    y: -HEART_CROSSING_DEPTH * scale - CLEARANCE,
  };

  const leadIn = {
    x: startHeart.x + HEART_APPROACH.x * scale,
    y: startHeart.y + HEART_APPROACH.y * scale * 0.5,
  };

  const pieces: Piece[] = [];
  let commands = [`M ${point(leadIn)}`, arriveAt(leadIn, startHeart, scale)];
  let current = heart(commands, startHeart, scale);

  // Each section's stretch runs from the curl above it, through its screenshot, to the curl below.
  sections.forEach((section, index) => {
    if (index > 0) commands = [`M ${point(current)}`];

    const imageCenter = center(section.image);
    const gutter = isAbove(section.copy, section.image) ? gutterBeside(section.copy) : undefined;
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
    pieces.push(pieceOf(section.element, commands));
  });

  commands = [`M ${point(current)}`];

  // The last heart sits above and right of the button, its tail curling down to the button's side.
  // When the copy is stacked above the button, the heart moves right of the copy so it doesn't
  // cover it.
  const passesCopy = ctaButton !== null && isAbove(endCopy, endTarget);
  const besideButton = right(endTarget) + GUTTER / 2 - HEART_TAIL.x * scale;
  const besideCopy = right(endCopy) + GUTTER - HEART_LEFT * scale;

  const endHeart = {
    x: passesCopy ? Math.max(besideButton, besideCopy) : besideButton,
    y: center(endTarget).y - HEART_TAIL.y * scale,
  };

  const endGutter = passesCopy ? gutterBeside(endCopy) : undefined;
  commands.push(curveTo(current, endHeart, endGutter, scale));
  heart(commands, endHeart, scale);
  pieces.push(pieceOf(ctaRow, commands));

  return pieces;
}

function pieceOf(owner: HTMLElement, commands: string[]): Piece {
  return { owner, path: commands.join(" ") };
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

function right(rect: Rect) {
  return rect.left + rect.width;
}

// Leaves heading straight down. It arrives heading straight down too, or, given a heart scale,
// climbing up and right into the heart the way Figma's thread does. With a gutter, it swoops out
// to the side, runs down beside the copy, and swoops back in, so it never crosses text.
function curveTo(from: Point, to: Point, gutter?: Gutter, heartScale?: number) {
  if (gutter === undefined) {
    const bend = Math.abs(to.y - from.y) / 2;

    return `C ${point({ x: from.x, y: from.y + bend })} ${arrivalControl(to, bend, heartScale)} ${point(to)}`;
  }

  // Starting right of the copy, as from the first heart's tail, it can drop as it swings in. From
  // over the copy it has to reach the gutter in the gap above it.
  const startsBeside = from.x >= gutter.x;
  const reach = Math.min(120, Math.max(0, to.y - from.y) / 3);

  const out = {
    x: gutter.x,
    y: startsBeside ? from.y + reach : Math.max(gutter.clearY, from.y + CLEARANCE),
  };

  const drop = (out.y - from.y) / 2;
  const swoop = Math.min(120, Math.max(0, to.y - out.y) / 3);
  const back = { x: gutter.x, y: Math.max(out.y, to.y - swoop) };

  return [
    `C ${point({ x: from.x, y: from.y + drop })} ${point({ x: gutter.x, y: out.y - drop })} ${point(out)}`,
    wave(out, back),
    `C ${point({ x: gutter.x, y: back.y + swoop })} ${arrivalControl(to, swoop, heartScale)} ${point(to)}`,
  ].join(" ");
}

// A gentle S down the gutter, so the long straight run reads as thread rather than a rule.
function wave(from: Point, to: Point) {
  const third = (to.y - from.y) / 3;
  const sway = Math.min(WAVE_SWAY, third / 3);

  return `C ${point({ x: from.x + sway, y: from.y + third })} ${point({ x: to.x - sway, y: to.y - third })} ${point(to)}`;
}

function arrivalControl(to: Point, bend: number, heartScale?: number) {
  if (heartScale === undefined) return point({ x: to.x, y: to.y - bend });

  return point({
    x: to.x + HEART_APPROACH.x * heartScale,
    y: to.y + HEART_APPROACH.y * heartScale,
  });
}

function arriveAt(from: Point, to: Point, scale: number) {
  return `C ${point(from)} ${arrivalControl(to, 0, scale)} ${point(to)}`;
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

// Draws Figma's heart from where the thread arrives and returns where its tail ends.
function heart(commands: string[], arrival: Point, scale: number) {
  const at = ({ x, y }: Point) => point({ x: arrival.x + x * scale, y: arrival.y + y * scale });

  for (const [first, second, end] of HEART) {
    commands.push(`C ${at(first)} ${at(second)} ${at(end)}`);
  }

  return { x: arrival.x + HEART_TAIL.x * scale, y: arrival.y + HEART_TAIL.y * scale };
}
