import { AnimatePresence, motion } from "motion/react";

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
  onHiddenChange: (productId: string, hidden: boolean) => void;
};

/** One card per piece in the draft, plus an empty card offering an add wherever there's room. */
export function OutfitSlotsPanel({
  items,
  selectedOriginId,
  onAdd,
  onSwap,
  onHighlight,
  onHiddenChange,
}: OutfitSlotsPanelProps) {
  return (
    <Box className="flex flex-col gap-md lg:h-full">
      <Text variant="subheading" className="uppercase">
        Add items
      </Text>
      {/* Rows share the height evenly but never drop below a slot's smallest size, so a long draft
          scrolls the panel instead of overlapping. fillCell is what makes min-content that smallest size
          rather than the Figma photo height. Cards that come and go fade, and the rest slide into
          their new places. */}
      <ul className="grid grid-cols-1 gap-md sm:grid-cols-2 lg:min-h-0 lg:flex-1 lg:auto-rows-[minmax(min-content,1fr)]">
        <AnimatePresence initial={false} mode="popLayout">
          {OUTFIT_CARDS.flatMap(({ id: card, title }) => {
            // A jacket fills only the Jacket card, so a draft whose one top is a jacket still offers a Top
            const filled = items.filter((item) => cardFor(item.product) === card);

            const slots = filled.map(({ product, original, hidden }) => (
              <motion.li
                key={original.id}
                layout="position"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
              >
                <OutfitSlot
                  title={title}
                  piece={{
                    src: product.image_url,
                    bcStamp: product.source === "birdie_and_claire",
                    name: product.title,
                  }}
                  onSwap={() => onSwap(original.id)}
                  visibility={{
                    hidden,
                    onHiddenChange: (nextHidden) => onHiddenChange(product.id, nextHidden),
                  }}
                  selection={{
                    selected: original.id === selectedOriginId,
                    // A hidden piece can't be selected, so its photo offers no tap.
                    onSelectedChange: hidden
                      ? undefined
                      : (selected) => onHighlight(selected ? original.id : null),
                  }}
                  fillCell
                />
              </motion.li>
            ));

            if (filled.length === 0 || CARDS_TAKING_SEVERAL.includes(card)) {
              slots.push(
                <motion.li
                  key={card}
                  layout="position"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                >
                  <OutfitSlot title={title} piece={null} onAdd={() => onAdd(card)} fillCell />
                </motion.li>,
              );
            }

            return slots;
          })}
        </AnimatePresence>
      </ul>
    </Box>
  );
}
