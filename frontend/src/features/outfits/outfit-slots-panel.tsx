import { Box, OutfitSlot, Text } from "@/design-system";
import type { PanelTarget } from "@/features/outfits/editor-selection";
import type { DraftItem } from "@/features/outfits/outfit-draft";
import { cardFor, SLOT_ORDER, SLOT_NAMES, type OutfitCard } from "@/features/outfits/outfit-items";

type OutfitSlotsPanelProps = {
  items: DraftItem[];
  panel: PanelTarget | null;
  onAdd: (card: OutfitCard) => void;
  onSwap: (originId: string) => void;
};

/**
 * One card per piece in the draft, grouped by card, and an empty card for each card with nothing
 * in it. A card can show more than one piece, such as two tops from a base, but only an empty
 * card offers an add. A jacket counts toward the Jacket card only, so a draft whose one top is a
 * jacket still offers a Top.
 */
export function OutfitSlotsPanel({ items, panel, onAdd, onSwap }: OutfitSlotsPanelProps) {
  const selectedOriginId = panel !== null && "originId" in panel ? panel.originId : null;

  return (
    <Box className="flex flex-col gap-md">
      <Text variant="subheading" className="uppercase">
        Add items
      </Text>
      <ul className="grid grid-cols-2 gap-md">
        {SLOT_ORDER.flatMap((card) => {
          const filled = items.filter((item) => cardFor(item.product) === card);

          if (filled.length === 0) {
            return (
              <li key={card}>
                <OutfitSlot title={SLOT_NAMES[card].title} piece={null} onAdd={() => onAdd(card)} />
              </li>
            );
          }

          return filled.map(({ product, original }) => (
            <li key={original.id}>
              <OutfitSlot
                title={SLOT_NAMES[card].title}
                piece={{ src: product.image_url, bcStamp: product.source === "birdie_and_claire" }}
                onSwap={() => onSwap(original.id)}
                selected={original.id === selectedOriginId}
              />
            </li>
          ));
        })}
      </ul>
    </Box>
  );
}
