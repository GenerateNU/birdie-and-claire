import { useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";

import {
  listCurrentUserPiecesInfiniteQueryKey,
  removeCurrentUserPieceMutation,
} from "@/api/generated/@tanstack/react-query.gen";
import type { OwnedProductResponse } from "@/api/generated/types.gen";
import { ItemCard, Text } from "@/design-system";
import { invalidateBirdieAndClaireCatalog } from "@/features/pieces/birdie-and-claire-catalog";
import { shoppingUrl, STORE_PRODUCT_URL } from "@/lib/shopping-url";

type OwnedPieceCardProps = {
  piece: OwnedProductResponse;
  onRemoved: () => void;
};

export function OwnedPieceCard({ piece, onRemoved }: OwnedPieceCardProps) {
  const queryClient = useQueryClient();

  // One mutation per card, so removing a second piece doesn't clear the first one's pending state.
  const removeMutation = useMutation({
    ...removeCurrentUserPieceMutation(),
    onSuccess: onRemoved,
    // The catalog marks owned pieces, so a removed piece shows unselected in the picker. Refreshed
    // on failure too: a 404 means the piece is already gone, and the list should stop showing it.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: listCurrentUserPiecesInfiniteQueryKey() }),
        invalidateBirdieAndClaireCatalog(queryClient),
      ]),
  });

  // There's no piece page in the app, so a piece opens on the store, like the outfit page's View
  // item. A demo or basic piece isn't sold there, so it doesn't open.
  const storeHandle = piece.source === "birdie_and_claire" ? piece.handle : null;

  return (
    <motion.li
      layout="position"
      exit={{ opacity: 0, scale: 0.96 }}
      className="flex animate-fade-in flex-col gap-xs"
    >
      <ItemCard
        name={piece.title}
        detail="Owned"
        src={piece.image_url}
        bcStamp
        disabled={removeMutation.isPending}
        onOpen={
          storeHandle === null
            ? undefined
            : () =>
                window.open(
                  shoppingUrl(`${STORE_PRODUCT_URL}/${encodeURIComponent(storeHandle)}`),
                  "_blank",
                  "noopener",
                )
        }
        menu={{
          label: `Actions for ${piece.title}`,
          actions: [
            {
              label: "Remove",
              destructive: true,
              disabled: removeMutation.isPending,
              onSelect: () => removeMutation.mutate({ path: { product_id: piece.id } }),
            },
          ],
        }}
      />
      {removeMutation.isError && (
        <Text variant="caption" role="alert" className="animate-fade-in text-error">
          Couldn't remove this piece. Try again.
        </Text>
      )}
    </motion.li>
  );
}
