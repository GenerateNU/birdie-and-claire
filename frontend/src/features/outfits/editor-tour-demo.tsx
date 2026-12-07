import { CursorIcon, QuestionIcon } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type RefObject } from "react";

import { Box, Button } from "@/design-system";
import { OutfitCanvas } from "@/features/outfits/outfit-canvas";
import type { DraftItem } from "@/features/outfits/outfit-draft";
import type { Product } from "@/features/outfits/outfit-items";
import { OutfitSlotsPanel } from "@/features/outfits/outfit-slots-panel";
import { SlotPicker, slotProductsQuery } from "@/features/outfits/slot-picker";
import { UndoRedoControls } from "@/features/outfits/undo-redo-controls";
import { useSearchedProductPages } from "@/features/pieces/product-search";

/** What the demo editor shows at one step of the tour. */
export type TourDemo = {
  top: "none" | "original" | "swapped";
  bottom: "none" | "shown" | "hidden";
  /** The picker open on a card, or null for the slot cards. `onSpot` opens it on the spot the
   * card's piece holds, as after a pick or a Swap. */
  picker: { card: "top" | "bottom"; onSpot: boolean } | null;
};

type DemoPieces = { top: Product; otherTop: Product; bottom: Product };

/** What the cursor clicks in the panel: a control by its accessible name, or a piece's card. */
export type TourClick = { label: string } | { piece: keyof DemoPieces };

type CursorPoint = { x: number; y: number };

// Figma's editor frame below the page header. The demo lays the editor out at this size, then
// scales it down to the demo's width, the tour frame's 1017px less its padding.
const EDITOR_SIZE = { width: 1512, height: 902 };

const DEMO_WIDTH = 913;

function ignore() {}

// The picker's own catalog queries, so the demo shows pieces the picker lists, loaded once.
function useDemoPieces(): DemoPieces | null {
  const tops = useSearchedProductPages(slotProductsQuery("top", "catalog", undefined));
  const bottoms = useSearchedProductPages(slotProductsQuery("bottom", "catalog", undefined));
  const [top, otherTop] = tops.data?.pages[0]?.items ?? [];
  const [bottom] = bottoms.data?.pages[0]?.items ?? [];

  if (top === undefined || otherTop === undefined || bottom === undefined) {
    return null;
  }

  return { top, otherTop, bottom };
}

function draftItems(demo: TourDemo, pieces: DemoPieces): DraftItem[] {
  const items: DraftItem[] = [];

  if (demo.top !== "none") {
    items.push({
      product: demo.top === "swapped" ? pieces.otherTop : pieces.top,
      original: pieces.top,
      hidden: false,
    });
  }

  if (demo.bottom !== "none") {
    items.push({
      product: pieces.bottom,
      original: pieces.bottom,
      hidden: demo.bottom === "hidden",
    });
  }

  return items;
}

function clickLabel(click: TourClick, pieces: DemoPieces | null): string | null {
  if ("label" in click) {
    return click.label;
  }

  return pieces === null ? null : pieces[click.piece].title;
}

// The control's center, in the demo frame's own pixels: its on-screen box is scaled down twice,
// by the demo and, on a small window, by the tour.
function centerIn(frame: HTMLElement, control: Element): CursorPoint {
  const frameBox = frame.getBoundingClientRect();
  const controlBox = control.getBoundingClientRect();
  const toFramePixels = frame.offsetWidth / frameBox.width;

  return {
    x: (controlBox.left + controlBox.width / 2 - frameBox.left) * toFramePixels,
    y: (controlBox.top + controlBox.height / 2 - frameBox.top) * toFramePixels,
  };
}

const LOCATE_INTERVAL_MS = 100;

/** Where the cursor should sit for this step, once the control it clicks has rendered. Picker cards
 * arrive with the catalog, so it looks again until they do. */
function useCursorPoint(
  frameRef: RefObject<HTMLElement | null>,
  panelRef: RefObject<HTMLElement | null>,
  label: string | null,
  demo: TourDemo,
): CursorPoint | null {
  const [point, setPoint] = useState<CursorPoint | null>(null);

  useEffect(() => {
    function locate(): boolean {
      const frame = frameRef.current;
      const panel = panelRef.current;

      if (frame === null || panel === null || label === null) {
        return false;
      }

      // The panel only: the canvas's garment buttons share the pieces' names.
      const control = [...panel.querySelectorAll("button")].find(
        (button) => (button.getAttribute("aria-label") ?? button.textContent?.trim()) === label,
      );

      if (control === undefined) {
        return false;
      }

      setPoint(centerIn(frame, control));

      return true;
    }

    if (locate()) {
      return;
    }

    const timer = setInterval(() => {
      if (locate()) {
        clearInterval(timer);
      }
    }, LOCATE_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [frameRef, panelRef, label, demo]);

  return point;
}

type TourCursorProps = { point: CursorPoint; clicking: boolean };

function TourCursor({ point, clicking }: TourCursorProps) {
  const reducedMotion = useReducedMotion() === true;

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-0 z-10 text-primary"
      initial={false}
      animate={{ x: point.x, y: point.y }}
      transition={{ duration: reducedMotion ? 0 : 0.8, ease: "easeInOut" }}
    >
      {clicking && (
        <Box className="absolute -left-md -top-md size-xl">
          <motion.div
            className="size-full rounded-full border-thick border-primary"
            initial={{ scale: 0.3, opacity: 1 }}
            animate={{ scale: 1.4, opacity: 0 }}
            transition={{ duration: 0.6 }}
          />
        </Box>
      )}
      {/* Phosphor's arrow tip sits a little in from the icon's corner, so this puts the tip on the point. */}
      <motion.div
        className="-ml-xxs -mt-xxs"
        animate={{ scale: clicking ? [1, 0.8, 1] : 1 }}
        transition={{ duration: 0.3 }}
      >
        <CursorIcon size={28} weight="fill" />
      </motion.div>
    </motion.div>
  );
}

type EditorTourDemoProps = {
  demo: TourDemo;
  click: TourClick;
  /** Pulses the cursor on what it points at. */
  clicking: boolean;
};

/** The outfit editor at one step of the tour, scaled down and inert, with a cursor on what the step
 * clicks. Until the catalog loads, the outfit stays empty. */
export function EditorTourDemo({ demo, click, clicking }: EditorTourDemoProps) {
  const pieces = useDemoPieces();
  const frameRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const cursorPoint = useCursorPoint(frameRef, panelRef, clickLabel(click, pieces), demo);
  const items = pieces === null ? [] : draftItems(demo, pieces);
  const shownItems = items.filter((item) => !item.hidden);
  const spotOriginalId = demo.picker?.card === "bottom" ? pieces?.bottom.id : pieces?.top.id;

  const spotItem = demo.picker?.onSpot
    ? items.find((item) => item.original.id === spotOriginalId)
    : undefined;

  return (
    <Box ref={frameRef} className="relative h-help-tour-demo w-full overflow-hidden">
      <Box
        inert
        className="flex origin-top-left bg-background"
        style={{
          width: EDITOR_SIZE.width,
          height: EDITOR_SIZE.height,
          transform: `scale(${DEMO_WIDTH / EDITOR_SIZE.width})`,
        }}
      >
        <Box className="min-w-0 flex-1">
          <OutfitCanvas
            products={shownItems.map((item) => item.product)}
            editing={{
              originIdByProductId: new Map(
                shownItems.map((item) => [item.product.id, item.original.id]),
              ),
              hiddenProducts: items.filter((item) => item.hidden).map((item) => item.product),
              selectedOriginId: spotItem?.original.id ?? null,
              onSelect: ignore,
              onRemove: ignore,
            }}
          >
            <Button
              label="Help"
              variant="ghost"
              size="sm"
              leadingIcon={QuestionIcon}
              className="absolute left-md top-md z-10"
            />
            <Box className="absolute right-md top-md z-10">
              <UndoRedoControls
                canUndo={items.length > 0}
                canRedo={false}
                onUndo={ignore}
                onRedo={ignore}
              />
            </Box>
          </OutfitCanvas>
        </Box>
        <Box
          ref={panelRef}
          className="w-editor-panel shrink-0 overflow-hidden border-l px-xl py-lg"
        >
          {demo.picker === null ? (
            <OutfitSlotsPanel
              items={items}
              selectedOriginId={null}
              onAdd={ignore}
              onSwap={ignore}
              onHighlight={ignore}
              onHiddenChange={ignore}
            />
          ) : (
            <SlotPicker
              key={demo.picker.card}
              card={demo.picker.card}
              spot={
                spotItem === undefined
                  ? null
                  : { original: spotItem.original, currentProductId: spotItem.product.id }
              }
              suggestionsOutfitId={null}
              takenProductIds={
                new Set(items.filter((item) => item !== spotItem).map((item) => item.product.id))
              }
              onPick={ignore}
              onRemove={ignore}
              onBack={ignore}
            />
          )}
        </Box>
      </Box>
      {cursorPoint !== null && <TourCursor point={cursorPoint} clicking={clicking} />}
    </Box>
  );
}
