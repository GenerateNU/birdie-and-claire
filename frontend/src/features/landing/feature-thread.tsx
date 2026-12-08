import { type RefObject, useEffect, useId, useRef, useState } from "react";

// The thread is drawn from the page's own layout, so it can't be an SVG file like the other
// assets: it has to follow the sections at every width, stacked or side by side.

type Point = { x: number; y: number };

type Rect = { left: number; top: number; width: number; height: number };

// A path from Figma as cubic curves, each a pair of control points and an end, measured from where
// the path starts.
type Stroke = [Point, Point, Point][];

// Where the thread runs down beside copy, and the height it must reach that line by: the top of the
// copy it is getting past.
type Gutter = { x: number; clearY: number };

// The column width the thread's sizes come from: Figma's 1040px feature column.
const DESIGN_WIDTH = 1040;

// How far past the copy the thread runs when it passes beside it.
const GUTTER = 24;

// How close the lead-in's curl and the hangers may come to the edge of the page.
const EDGE = 8;

const MAX_LOOP_SIZE = 24;

// How far above the copy the thread finishes swinging out to the gutter.
const CLEARANCE = 6;

// How far the run down the gutter sways either side.
const WAVE_SWAY = 28;

// Figma's lead-in, which drops from the hero's bottom edge, curls, and sweeps back left into the
// first section. Figma starts it 18px right of the feature column.
const LEAD_IN: Stroke = [
  [
    { x: 113, y: 175.5 },
    { x: 117, y: 233.5 },
    { x: 110, y: 251.5 },
  ],
  [
    { x: 103, y: 269.5 },
    { x: 60, y: 265 },
    { x: 73.5, y: 240.5 },
  ],
  [
    { x: 84.3, y: 220.9 },
    { x: 117.5, y: 216 },
    { x: 128.5, y: 240.5 },
  ],
  [
    { x: 139.5, y: 265 },
    { x: 85.6, y: 379.7 },
    { x: -22, y: 388.5 },
  ],
];

const LEAD_IN_OFFSET = 18;

// Where the lead-in ends, which is also its leftmost point.
const LEAD_IN_END = LEAD_IN[LEAD_IN.length - 1][2];

// The left edge of the lead-in's curl, by its leftmost control point.
const LEAD_IN_CURL_LEFT = Math.min(
  ...LEAD_IN.slice(1, 3).flatMap((curve) => curve.map(({ x }) => x)),
);

// Smaller than this, the lead-in's curl would be smaller than the loops in the gaps.
const LEAD_IN_MIN_SCALE = 0.45;

// The lead-in ends sweeping left, and turns down through a quarter circle this big to meet the run
// below, which leaves heading down.
const LEAD_IN_TURN = 24;

// Figma's heart, from the thread in the Features tab frame, measured from where the thread arrives.
// It climbs into the right lobe, dips to the notch, rounds the left lobe, crosses itself at the
// tip, and leaves as a tail curling down. At scale 1 it is about 66px wide.
const HEART: Stroke = [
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

// The way the tail is heading as it ends, from its last control point.
const HEART_TAIL_HEADING = {
  x: HEART_TAIL.x - HEART[HEART.length - 1][1].x,
  y: HEART_TAIL.y - HEART[HEART.length - 1][1].y,
};

// The direction the thread comes into the heart from: down and to the left of where it arrives.
const HEART_APPROACH = { x: -84, y: 64 };

// Where the heart's tail ends, from where the thread drops into the closing band: above it, and
// right of it so the drop carries on the way the tail curls.
const END_DROP = 100;

const END_SLANT = 60;

// Figma's two hangers in the closing band, each measured from the top of its thread, which hangs
// from the band's top edge. The left one holds a dress and trails off in a curl. The right one is
// empty, and the thread ends in it.
const LEFT_HANGER: Stroke = [
  [
    { x: 0, y: 0 },
    { x: 9.5, y: 13.5 },
    { x: 9.5, y: 13.5 },
  ],
  [
    { x: 24.5, y: 36.5 },
    { x: -33.5, y: 77.5 },
    { x: -33.5, y: 77.5 },
  ],
  [
    { x: -33.5, y: 77.5 },
    { x: -43, y: 97 },
    { x: -43.5, y: 105.5 },
  ],
  [
    { x: -44, y: 114 },
    { x: -36.5, y: 120 },
    { x: -34.5, y: 121 },
  ],
  [
    { x: -32.5, y: 122 },
    { x: -26.8, y: 121.8 },
    { x: -23.5, y: 121 },
  ],
  [
    { x: -23.5, y: 121 },
    { x: -23.5, y: 110 },
    { x: -23.5, y: 110 },
  ],
  [
    { x: -22.3, y: 110 },
    { x: -19, y: 113.1 },
    { x: -15, y: 125.5 },
  ],
  [
    { x: -11, y: 137.9 },
    { x: -13.3, y: 169.7 },
    { x: -15, y: 184 },
  ],
  [
    { x: -7.2, y: 184 },
    { x: 12.7, y: 182.7 },
    { x: 29.5, y: 177.5 },
  ],
  [
    { x: 46.3, y: 172.3 },
    { x: 63.2, y: 146.7 },
    { x: 69.5, y: 134.5 },
  ],
  [
    { x: 52.7, y: 142.5 },
    { x: 29.8, y: 121.5 },
    { x: 20.5, y: 110 },
  ],
  [
    { x: 11.2, y: 98.5 },
    { x: 13.5, y: 92.5 },
    { x: 13.5, y: 92.5 },
  ],
  [
    { x: 15.3, y: 94.7 },
    { x: 19.3, y: 98.8 },
    { x: 20.5, y: 98 },
  ],
  [
    { x: 21.7, y: 97.2 },
    { x: 24, y: 91.7 },
    { x: 25, y: 89 },
  ],
  [
    { x: 22.2, y: 86.3 },
    { x: 15.7, y: 80.3 },
    { x: 12.5, y: 77.5 },
  ],
  [
    { x: 9.3, y: 74.7 },
    { x: -0.8, y: 79.7 },
    { x: -5.5, y: 82.5 },
  ],
  [
    { x: -0.5, y: 94 },
    { x: -13, y: 96.5 },
    { x: -17.5, y: 95.5 },
  ],
  [
    { x: -21.1, y: 94.7 },
    { x: -23, y: 90.8 },
    { x: -23.5, y: 89 },
  ],
  [
    { x: -25.5, y: 89.7 },
    { x: -30.1, y: 91.5 },
    { x: -32.5, y: 93.5 },
  ],
  [
    { x: -34.9, y: 95.5 },
    { x: -36.2, y: 99.7 },
    { x: -36.5, y: 101.5 },
  ],
  [
    { x: -37.3, y: 106.7 },
    { x: -40.3, y: 117.4 },
    { x: -45.5, y: 119 },
  ],
  [
    { x: -52, y: 121 },
    { x: -58, y: 113.5 },
    { x: -51.5, y: 110 },
  ],
  [
    { x: -46.3, y: 107.2 },
    { x: -46, y: 111 },
    { x: -47.5, y: 113.5 },
  ],
  [
    { x: -49, y: 116 },
    { x: -67.3, y: 137.2 },
    { x: -88.5, y: 156 },
  ],
  [
    { x: -115, y: 179.5 },
    { x: -160, y: 188.5 },
    { x: -171, y: 166.5 },
  ],
  [
    { x: -173.5, y: 162 },
    { x: -177.2, y: 152.4 },
    { x: -172, y: 150 },
  ],
  [
    { x: -165.5, y: 147 },
    { x: -162.5, y: 154 },
    { x: -164, y: 158 },
  ],
  [
    { x: -165.5, y: 162 },
    { x: -181, y: 170.5 },
    { x: -185.5, y: 168.5 },
  ],
  [
    { x: -190, y: 166.5 },
    { x: -194.5, y: 164 },
    { x: -197, y: 160 },
  ],
];

const RIGHT_HANGER: Stroke = [
  [
    { x: 0, y: 0 },
    { x: -28.5, y: 31 },
    { x: -28.5, y: 31 },
  ],
  [
    { x: -30.2, y: 32.6 },
    { x: -32.7, y: 34.6 },
    { x: -35.5, y: 36.2 },
  ],
  [
    { x: -40.2, y: 39 },
    { x: -45.7, y: 40.8 },
    { x: -49, y: 37.5 },
  ],
  [
    { x: -55.5, y: 31 },
    { x: -40, y: 17.5 },
    { x: -36, y: 33.5 },
  ],
  [
    { x: -35.8, y: 34.5 },
    { x: -35.6, y: 35.4 },
    { x: -35.5, y: 36.2 },
  ],
  [
    { x: -33.9, y: 49.3 },
    { x: -48.4, y: 48.7 },
    { x: -47, y: 68 },
  ],
  [
    { x: -47, y: 69.4 },
    { x: -46.3, y: 71.8 },
    { x: -44, y: 73.1 },
  ],
  [
    { x: -43, y: 73.6 },
    { x: -41.7, y: 74 },
    { x: -40, y: 74 },
  ],
  [
    { x: -34.4, y: 74 },
    { x: -33.5, y: 84.5 },
    { x: -28.5, y: 86 },
  ],
  [
    { x: -23.5, y: 87.5 },
    { x: 9.6, y: 98.8 },
    { x: 28, y: 98 },
  ],
  [
    { x: 51, y: 97 },
    { x: 68, y: 126 },
    { x: 53, y: 125.5 },
  ],
  [
    { x: 38, y: 125 },
    { x: -134, y: 133 },
    { x: -134.5, y: 123.5 },
  ],
  [
    { x: -135, y: 114 },
    { x: -126.6, y: 98 },
    { x: -114, y: 98 },
  ],
  [
    { x: -83.5, y: 98 },
    { x: -62, y: 88.5 },
    { x: -57.5, y: 85.5 },
  ],
  [
    { x: -53, y: 82.5 },
    { x: -52.5, y: 75 },
    { x: -50, y: 74.5 },
  ],
  [
    { x: -47.1, y: 73.9 },
    { x: -45, y: 73.4 },
    { x: -44, y: 73.1 },
  ],
];

// Where each hanger's thread meets the band in Figma's 1512px frame, from the middle of the page.
const LEFT_HANGER_X = -382;

const RIGHT_HANGER_X = 481.5;

// The thread comes into the right hanger along the hanger's first stroke.
const RIGHT_HANGER_APPROACH = { x: -RIGHT_HANGER[0][2].x, y: -RIGHT_HANGER[0][2].y };

const LEAD_IN_REACH = reach(LEAD_IN);

const LEFT_HANGER_REACH = reach(LEFT_HANGER);

const RIGHT_HANGER_REACH = reach(RIGHT_HANGER);

// One stretch of thread, in the container's coordinates, and the part of the page it draws in with.
type Piece = { owner: HTMLElement; path: string };

// bandTop is where the ink turns light, so the thread shows on the closing band's dark ground.
type Thread = { pieces: Piece[]; bandTop: number };

type FeatureThreadProps = {
  // The positioned box the thread is measured against, from the hero's bottom edge through the
  // closing band.
  containerRef: RefObject<HTMLElement | null>;
};

/**
 * A hand-drawn style thread down the landing page. It drops from the hero, curls, runs behind each
 * feature screenshot, curls in the gaps, makes a heart, and drops into the closing band, where it
 * ends in a hanger beside a second one. The container marks what it passes through with
 * data-thread attributes. Each stretch draws along its length as the part that owns it scrolls in,
 * so the thread runs down the page with them.
 */
export function FeatureThread({ containerRef }: FeatureThreadProps) {
  const [drawing, setDrawing] = useState<Thread & { width: number; height: number }>();
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const inkId = useId();

  useEffect(() => {
    const container = containerRef.current;

    if (!container) return;

    function draw() {
      if (!container) return;
      const thread = threadPieces(container);
      setDrawing(
        thread
          ? { width: container.offsetWidth, height: container.offsetHeight, ...thread }
          : undefined,
      );
    }

    const observer = new ResizeObserver(draw);
    observer.observe(container);

    return () => observer.disconnect();
  }, [containerRef]);

  useEffect(() => {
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
      className="pointer-events-none absolute left-0 top-0 overflow-visible"
    >
      <defs>
        <linearGradient
          id={inkId}
          gradientUnits="userSpaceOnUse"
          x1={0}
          y1={drawing.bandTop - 1}
          x2={0}
          y2={drawing.bandTop}
        >
          <stop offset={0} stopColor="currentColor" className="text-primary" />
          <stop offset={1} stopColor="currentColor" className="text-inverse" />
        </linearGradient>
      </defs>
      {drawing.pieces.map((piece, index) => (
        <path
          // The pieces are rebuilt together in a fixed order: one per section, then the band's.
          key={index}
          ref={(path) => {
            pathRefs.current[index] = path;
          }}
          d={piece.path}
          pathLength={1}
          fill="none"
          stroke={`url(#${inkId})`}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

// How much of a stretch is drawn: none as its owner's top enters at the bottom of the screen, all
// of it once its middle reaches the middle of the screen. The closing band never gets that far,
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

function threadPieces(container: HTMLElement): Thread | undefined {
  const sections = [...container.querySelectorAll<HTMLElement>("[data-thread='section']")].map(
    (section) => ({
      element: section,
      copy: rectWithin(required(section, "copy"), container),
      image: rectWithin(required(section, "image"), container),
    }),
  );

  const columnElement = container.querySelector<HTMLElement>("[data-thread='column']");
  const band = container.querySelector<HTMLElement>("[data-thread='band']");
  const bandCopyElement = container.querySelector<HTMLElement>("[data-thread='band-copy']");

  if (sections.length === 0 || !columnElement || !band || !bandCopyElement) return undefined;

  const width = container.offsetWidth;
  const column = rectWithin(columnElement, container);
  const scale = Math.min(1, Math.max(0.55, column.width / DESIGN_WIDTH));
  const bandTop = rectWithin(band, container).top;
  const bandCopy = rectWithin(bandCopyElement, container);

  function gutterBeside(copy: Rect): Gutter {
    return {
      x: Math.min(right(column) + GUTTER / 3, right(copy) + GUTTER),
      clearY: copy.top - CLEARANCE,
    };
  }

  const pieces: Piece[] = [];
  let commands: string[];
  let current: Point;

  // The lead-in starts at the hero's bottom edge, moved left if its curl would run off the page.
  // It shrinks to stay clear of the first section: its curl clear of the screenshot beside the copy,
  // or all of it clear of copy stacked above the screenshot. Where that would leave it too small,
  // as on a phone, the thread drops straight into the gutter instead.
  const first = sections[0];
  const stacked = isAbove(first.copy, first.image);
  const clearOf = stacked ? right(first.copy) + GUTTER : right(column);
  const leftmost = stacked ? LEAD_IN_END.x - LEAD_IN_TURN : LEAD_IN_CURL_LEFT;
  const leadInScale = Math.min(scale, (width - EDGE - clearOf) / (LEAD_IN_REACH.right - leftmost));

  const leadInStart = {
    x: Math.min(
      right(column) + LEAD_IN_OFFSET * leadInScale,
      width - EDGE - LEAD_IN_REACH.right * leadInScale,
    ),
    y: 0,
  };

  if (leadInScale >= LEAD_IN_MIN_SCALE && leadInStart.x + leftmost * leadInScale >= clearOf) {
    commands = [`M ${point(leadInStart)}`];
    const end = trace(commands, LEAD_IN, leadInStart, leadInScale);
    const turn = LEAD_IN_TURN * leadInScale;
    current = { x: end.x - turn, y: end.y + turn };
    commands.push(
      `C ${point({ x: end.x - turn * 0.55, y: end.y })} ${point({ x: current.x, y: current.y - turn * 0.55 })} ${point(current)}`,
    );
  } else {
    current = { x: gutterBeside(first.copy).x, y: 0 };
    commands = [`M ${point(current)}`];
  }

  // Each section's stretch runs from the curl above it, through its screenshot, to the curl below.
  sections.forEach((section, index) => {
    if (index > 0) commands = [`M ${point(current)}`];

    const imageCenter = center(section.image);
    const gutter = isAbove(section.copy, section.image) ? gutterBeside(section.copy) : undefined;
    commands.push(curveTo(current, imageCenter, gutter));
    current = imageCenter;

    const next = sections[index + 1];
    const nextTop = next ? Math.min(next.copy.top, next.image.top) : bandTop;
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

  // The hangers hang either side of the band's copy, and only show when both fit beside it.
  const middle = width / 2;
  const leftHanger = { x: middle + LEFT_HANGER_X * scale, y: bandTop };
  const rightHanger = { x: middle + RIGHT_HANGER_X * scale, y: bandTop };

  const hangersFit =
    leftHanger.x + LEFT_HANGER_REACH.left * scale >= EDGE &&
    leftHanger.x + LEFT_HANGER_REACH.right * scale <= bandCopy.left - GUTTER &&
    rightHanger.x + RIGHT_HANGER_REACH.left * scale >= right(bandCopy) + GUTTER &&
    rightHanger.x + RIGHT_HANGER_REACH.right * scale <= width - EDGE;

  // Without the hangers, the thread drops into the band inside the column instead.
  const entry = hangersFit
    ? rightHanger
    : { x: Math.min(rightHanger.x, right(column) - GUTTER), y: bandTop };

  const endHeart = {
    x: entry.x + (END_SLANT - HEART_TAIL.x) * scale,
    y: bandTop - (HEART_TAIL.y + END_DROP) * scale,
  };

  commands = [`M ${point(current)}`];
  commands.push(curveTo(current, endHeart, undefined, scaled(HEART_APPROACH, scale)));
  const tail = trace(commands, HEART, endHeart, scale);

  // Leaves along the tail, so the drop into the band doesn't kink where the heart ends.
  const tailControl = {
    x: tail.x + HEART_TAIL_HEADING.x * scale,
    y: tail.y + HEART_TAIL_HEADING.y * scale,
  };

  const entryApproach = hangersFit ? scaled(RIGHT_HANGER_APPROACH, scale) : undefined;
  const entryControl = arrivalControl(entry, (entry.y - tail.y) / 2, entryApproach);
  commands.push(`C ${point(tailControl)} ${entryControl} ${point(entry)}`);

  if (hangersFit) trace(commands, RIGHT_HANGER, entry, scale);

  pieces.push(pieceOf(band, commands));

  if (hangersFit) {
    const leftCommands = [`M ${point(leftHanger)}`];
    trace(leftCommands, LEFT_HANGER, leftHanger, scale);
    pieces.push(pieceOf(band, leftCommands));
  }

  return { pieces, bandTop };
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

// Leaves heading straight down. It arrives heading straight down too, or, given an approach,
// coming from that side, the way Figma's thread climbs up and right into its heart. With a gutter,
// it swoops out to the side, runs down beside the copy, and swoops back in, so it never crosses
// text.
function curveTo(from: Point, to: Point, gutter?: Gutter, approach?: Point) {
  if (gutter === undefined) {
    const bend = Math.abs(to.y - from.y) / 2;

    return `C ${point({ x: from.x, y: from.y + bend })} ${arrivalControl(to, bend, approach)} ${point(to)}`;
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
    `C ${point({ x: gutter.x, y: back.y + swoop })} ${arrivalControl(to, swoop, approach)} ${point(to)}`,
  ].join(" ");
}

// A gentle S down the gutter, so the long straight run reads as thread rather than a rule.
function wave(from: Point, to: Point) {
  const third = (to.y - from.y) / 3;
  const sway = Math.min(WAVE_SWAY, third / 3);

  return `C ${point({ x: from.x + sway, y: from.y + third })} ${point({ x: to.x - sway, y: to.y - third })} ${point(to)}`;
}

function arrivalControl(to: Point, bend: number, approach?: Point) {
  if (approach === undefined) return point({ x: to.x, y: to.y - bend });

  return point({ x: to.x + approach.x, y: to.y + approach.y });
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

// Draws a Figma stroke from where it starts and returns where it ends.
function trace(commands: string[], stroke: Stroke, from: Point, scale: number) {
  const at = ({ x, y }: Point) => ({ x: from.x + x * scale, y: from.y + y * scale });

  for (const [first, second, end] of stroke) {
    commands.push(`C ${point(at(first))} ${point(at(second))} ${point(at(end))}`);
  }

  return at(stroke[stroke.length - 1][2]);
}

// How far a stroke reaches left and right of where it starts. Measured by its control points, which
// reach a little past the curve itself.
function reach(stroke: Stroke) {
  const xs = stroke.flatMap((curve) => curve.map(({ x }) => x));

  return { left: Math.min(0, ...xs), right: Math.max(0, ...xs) };
}

function scaled({ x, y }: Point, scale: number): Point {
  return { x: x * scale, y: y * scale };
}
