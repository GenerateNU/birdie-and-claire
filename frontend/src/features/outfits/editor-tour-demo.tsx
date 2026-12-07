import { QuestionIcon } from "@phosphor-icons/react";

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
  /** The picker open on a card, or null for the slot cards. `onTop` opens it on the top's spot. */
  picker: { card: "top" | "bottom"; onTop: boolean } | null;
};

type DemoPieces = { top: Product; otherTop: Product; bottom: Product };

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

/** The outfit editor at one step of the tour, scaled down and inert. Until the catalog loads, the
 * outfit stays empty. */
export function EditorTourDemo({ demo }: { demo: TourDemo }) {
  const pieces = useDemoPieces();
  const items = pieces === null ? [] : draftItems(demo, pieces);
  const shownItems = items.filter((item) => !item.hidden);
  const topItem = items.find((item) => item.original.id === pieces?.top.id);
  const spotItem = demo.picker?.onTop ? topItem : undefined;

  return (
    <Box className="h-help-tour-demo w-full overflow-hidden">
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
        <Box className="w-editor-panel shrink-0 overflow-hidden border-l px-xl py-lg">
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
  );
}
