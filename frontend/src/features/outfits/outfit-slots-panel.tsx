import { Box, OutfitSlot, Text } from "@/design-system";
import type { DraftItem } from "@/features/outfits/outfit-draft";
import {
  CARDS_TAKING_SEVERAL,
  cardFor,
  OUTFIT_CARDS,
  type OutfitCard,
} from "@/features/outfits/outfit-items";

type OutfitSlotsPanelProps = {
  items: DraftItem[];
  selectedOriginId: string | null;
  onAdd: (card: OutfitCard) => void;
  onSwap: (originId: string) => void;
  onHighlight: (originId: string | null) => void;
};

/** One card per piece in the draft, plus an empty card offering an add wherever there's room. */
export function OutfitSlotsPanel({
  items,
  selectedOriginId,
  onAdd,
  onSwap,
  onHighlight,
}: OutfitSlotsPanelProps) {
  return (
    <Box className="flex flex-col gap-md">
      <Text variant="subheading" className="uppercase">
        Add items
      </Text>
      <ul className="grid grid-cols-2 gap-md">
        {OUTFIT_CARDS.flatMap(({ id: card, title }) => {
          // A jacket fills only the Jacket card, so a draft whose one top is a jacket still offers a Top
          const filled = items.filter((item) => cardFor(item.product) === card);

          const slots = filled.map(({ product, original }) => (
            <li key={original.id}>
              <OutfitSlot
                title={title}
                piece={{ src: product.image_url, bcStamp: product.source === "birdie_and_claire" }}
                onSwap={() => onSwap(original.id)}
                selection={{
                  selected: original.id === selectedOriginId,
                  onSelectedChange: (selected) => onHighlight(selected ? original.id : null),
                }}
              />
            </li>
          ));

          if (filled.length === 0 || CARDS_TAKING_SEVERAL.includes(card)) {
            slots.push(
              <li key={card}>
                <OutfitSlot title={title} piece={null} onAdd={() => onAdd(card)} />
              </li>,
            );
          }

          return slots;
        })}
      </ul>
    </Box>
  );
}
