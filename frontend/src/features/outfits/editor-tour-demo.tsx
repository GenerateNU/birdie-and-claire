import { CursorIcon, QuestionIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

import { Box, Button, Spinner } from "@/design-system";
import { OutfitCanvas } from "@/features/outfits/outfit-canvas";
import type { DraftItem } from "@/features/outfits/outfit-draft";
import type { Product } from "@/features/outfits/outfit-items";
import { OutfitSlotsPanel } from "@/features/outfits/outfit-slots-panel";
import { SlotPicker, slotProductsQuery } from "@/features/outfits/slot-picker";
import { UndoRedoControls } from "@/features/outfits/undo-redo-controls";
import { useSearchedProductPages } from "@/features/pieces/product-search";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

/** What the demo editor shows at one step of the tour. */
export type TourDemo = {
  top: "none" | "original" | "swapped";
  bottom: "none" | "shown" | "hidden";
  /** The picker open on a card, or null for the slot cards. `onSpot` opens it on the spot the
   * card's piece holds, as after a pick or a Swap. */
  picker: { card: "top" | "bottom"; onSpot: boolean } | null;
};

type DemoPieces = { top: Product; otherTop: Product; bottom: Product };

/** What the cursor clicks in the panel: a control by its accessible name, a slot's Swap, Hide, or
 * Show button, which are named for the piece in the slot, or a piece's card. */
export type TourClick =
  | { label: string }
  | { action: "Swap" | "Hide" | "Show"; piece: keyof DemoPieces }
  | { piece: keyof DemoPieces };

/** A control's box, in the demo frame's own pixels. */
type TargetBox = { left: number; top: number; width: number; height: number };

// Figma's editor frame below the page header. The demo lays the editor out at this size, then
// scales it down to whatever width the tour gives the demo.
const EDITOR_SIZE = { width: 1512, height: 902 };

/** How much the editor is scaled to fit the demo frame's measured width. */
function useDemoScale(frameRef: RefObject<HTMLElement | null>): number {
  const [scale, setScale] = useState(0);

  useLayoutEffect(() => {
    const frame = frameRef.current;

    if (frame === null) {
      return;
    }

    const observer = new ResizeObserver(() => setScale(frame.clientWidth / EDITOR_SIZE.width));

    observer.observe(frame);

    return () => observer.disconnect();
  }, [frameRef]);

  return scale;
}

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

  if (pieces === null) {
    return null;
  }

  return "action" in click
    ? `${click.action} ${pieces[click.piece].title}`
    : pieces[click.piece].title;
}

// The control's on-screen box is scaled down twice, by the demo and, on a small window, by the
// tour, so it's measured back into the frame's own pixels.
function boxIn(frame: HTMLElement, control: Element): TargetBox {
  const frameBox = frame.getBoundingClientRect();
  const controlBox = control.getBoundingClientRect();
  const toFramePixels = frame.offsetWidth / frameBox.width;

  return {
    left: (controlBox.left - frameBox.left) * toFramePixels,
    top: (controlBox.top - frameBox.top) * toFramePixels,
    width: controlBox.width * toFramePixels,
    height: controlBox.height * toFramePixels,
  };
}

const LOCATE_INTERVAL_MS = 100;

/** The control this step clicks, once it has rendered. Picker cards arrive with the catalog, so it
 * looks again until they do. */
function useTargetBox(
  frameRef: RefObject<HTMLElement | null>,
  panelRef: RefObject<HTMLElement | null>,
  label: string | null,
  demo: TourDemo,
): TargetBox | null {
  const [box, setBox] = useState<TargetBox | null>(null);

  useEffect(() => {
    // No target to find, such as while the demo's pieces load, so there's nothing to poll for.
    if (label === null) {
      return;
    }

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

      setBox(boxIn(frame, control));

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

  return box;
}

type TourCursorProps = { target: TargetBox; clicking: boolean };

/** A pointer that glides to the target and, while `clicking`, presses it: the pointer dips, a ring
 * ripples out from its tip, and the target darkens for a moment. */
function TourCursor({ target, clicking }: TourCursorProps) {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <>
      {clicking && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 bg-primary"
          style={target}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.18, 0] }}
          transition={{ duration: 0.5, times: [0, 0.3, 1] }}
        />
      )}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-10"
        initial={false}
        animate={{ x: target.left + target.width / 2, y: target.top + target.height / 2 }}
        transition={{ duration: reducedMotion ? 0 : 0.8, ease: "easeInOut" }}
      >
        {clicking && (
          <Box className="absolute -left-lg -top-lg size-xxxl">
            <motion.div
              className="size-full rounded-full border-thick border-primary bg-card"
              initial={{ scale: 0, opacity: 0.9 }}
              animate={{ scale: 1, opacity: 0 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
            />
          </Box>
        )}
        {/* Phosphor's arrow tip sits a little in from the icon's corner, so this puts the tip on
            the point. */}
        <motion.div
          className="-ml-xxs -mt-xxs origin-top-left"
          animate={{ scale: clicking ? [1, 0.75, 0.75, 1] : 1 }}
          transition={{ duration: 0.45, times: [0, 0.25, 0.6, 1] }}
        >
          {/* The drop shadows take the wrapper's color, so together they draw a crisp light outline
              around the dark arrow, which keeps it readable on the tan canvas and dark buttons. */}
          <Box className="text-inverse [filter:drop-shadow(1px_0_0)_drop-shadow(-1px_0_0)_drop-shadow(0_1px_0)_drop-shadow(0_-1px_0)]">
            {/* Phosphor draws the arrow on the diagonal. Turned about its tip, its left edge stands
                near upright like a system pointer. */}
            <CursorIcon
              size={28}
              weight="fill"
              className="origin-top-left rotate-12 text-primary"
            />
          </Box>
        </motion.div>
      </motion.div>
    </>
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
  const scale = useDemoScale(frameRef);
  const targetBox = useTargetBox(frameRef, panelRef, clickLabel(click, pieces), demo);
  const items = pieces === null ? [] : draftItems(demo, pieces);
  const shownItems = items.filter((item) => !item.hidden);
  const spotOriginalId = demo.picker?.card === "bottom" ? pieces?.bottom.id : pieces?.top.id;

  const spotItem = demo.picker?.onSpot
    ? items.find((item) => item.original.id === spotOriginalId)
    : undefined;

  return (
    <Box
      ref={frameRef}
      className="relative w-full overflow-hidden"
      style={{ aspectRatio: `${EDITOR_SIZE.width} / ${EDITOR_SIZE.height}` }}
    >
      <Box
        inert
        className="flex origin-top-left bg-background"
        style={{
          width: EDITOR_SIZE.width,
          height: EDITOR_SIZE.height,
          transform: `scale(${scale})`,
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
          {/* The slot cards and the picker crossfade as the demo moves between them. */}
          <Box key={demo.picker === null ? "slots" : demo.picker.card} className="animate-fade-in">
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
      </Box>
      {pieces === null && (
        <Box className="absolute inset-0 flex items-center justify-center bg-surface text-primary">
          <Spinner label="Loading the demo" />
        </Box>
      )}
      {targetBox !== null && <TourCursor target={targetBox} clicking={clicking} />}
    </Box>
  );
}
