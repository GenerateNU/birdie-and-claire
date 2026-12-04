import type { BirdieAndClaireProductResponse } from "@/api/generated/types.gen";
import { Box, CardImage, TextLink } from "@/design-system";
import { toSeedProduct } from "@/features/outfits/seed-product";

// Shared with the loading skeleton, so the row doesn't move when the pieces arrive.
export const newProductCardSize = "h-home-product w-home-product";

type NewProductCardProps = {
  product: BirdieAndClaireProductResponse;
};

/** A new store piece on Home, with a link that starts an outfit around it. */
export function NewProductCard({ product }: NewProductCardProps) {
  return (
    <Box
      className={`flex flex-col gap-xs bg-card p-home-product text-primary ${newProductCardSize}`}
    >
      <Box className="flex h-home-product-tile shrink-0 items-center justify-center bg-surface">
        <CardImage
          src={product.image_url}
          fit="contain"
          className="h-home-product-image w-home-product-image"
        />
      </Box>
      <Box className="flex flex-col gap-xxs">
        {/* Not Text: its label-l-strong variant is uppercase, and Figma shows the name as typed. */}
        <Box className="truncate text-label-l-strong">{product.title}</Box>
        <TextLink
          to="/create-outfit/build"
          state={{ seedProduct: toSeedProduct(product) }}
          aria-label={`Style this: ${product.title}`}
          className="self-start"
        >
          Style this
        </TextLink>
      </Box>
    </Box>
  );
}
