import type { BirdieAndClaireProductResponse } from "@/api/generated/types.gen";
import { zProductResponse } from "@/api/generated/zod.gen";
import type { Product } from "@/features/outfits/outfit-items";

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** A piece to start a new outfit with, set by Home's "Style this". */
    seedProduct?: Product;
  }
}

/** History state survives refreshes and hand edits, so the editor validates a seed first. */
export const seedProductSchema = zProductResponse.pick({
  id: true,
  title: true,
  handle: true,
  slot: true,
  source: true,
  image_url: true,
  secondary_type: true,
});

/** The fields the editor needs from a store product, small enough to carry in history state. */
export function toSeedProduct(product: BirdieAndClaireProductResponse): Product {
  const { id, title, handle, slot, source, image_url, secondary_type } = product;

  return { id, title, handle, slot, source, image_url, secondary_type };
}
