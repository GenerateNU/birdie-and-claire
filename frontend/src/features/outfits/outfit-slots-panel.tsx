import { Box, OutfitSlot, Text } from "@/design-system";
import type { PanelTarget } from "@/features/outfits/editor-selection";
import type { DraftItem } from "@/features/outfits/outfit-draft";
import { cardFor, OUTFIT_CARDS, type OutfitCard } from "@/features/outfits/outfit-items";

type OutfitSlotsPanelProps = {
  items: DraftItem[];
  panel: PanelTarget | null;
  onAdd: (card: OutfitCard) => void;
  onSwap: (originId: string) => void;
};

/** One card per piece in the draft, plus an empty card offering an add wherever nothing is in it. */
export function OutfitSlotsPanel({ items, panel, onAdd, onSwap }: OutfitSlotsPanelProps) {
  const selectedOriginId = panel !== null && "originId" in panel ? panel.originId : null;

  return (
    <Box className="flex flex-col gap-md lg:h-full">
      <Text variant="subheading" className="uppercase">
        Add items
      </Text>
      <ul className="grid grid-cols-2 gap-md lg:min-h-0 lg:flex-1 lg:auto-rows-fr">
        {OUTFIT_CARDS.flatMap(({ id: card, title }) => {
          // A jacket fills only the Jacket card, so a draft whose one top is a jacket still offers a Top
          const filled = items.filter((item) => cardFor(item.product) === card);

          if (filled.length === 0) {
            return (
              <li key={card}>
                <OutfitSlot title={title} piece={null} onAdd={() => onAdd(card)} />
              </li>
            );
          }

          return filled.map(({ product, original }) => (
            <li key={original.id}>
              <OutfitSlot
                title={title}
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
