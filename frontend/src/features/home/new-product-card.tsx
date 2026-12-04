import type { BirdieAndClaireProductResponse } from "@/api/generated/types.gen";
import { Box, CardImage, TextLink } from "@/design-system";
import { toSeedProduct } from "@/features/outfits/seed-product";

// Sizes from Figma's Home frame (no tokens), less its "4 colors" line, which the API lacks
export const newProductCardSize = "h-[21.375rem] w-[16.375rem]";

type NewProductCardProps = {
  product: BirdieAndClaireProductResponse;
};

/** A new store piece on Home, with a link that starts an outfit around it. */
export function NewProductCard({ product }: NewProductCardProps) {
  return (
    <Box className={`flex flex-col gap-xs bg-card p-[0.625rem] text-primary ${newProductCardSize}`}>
      <Box className="flex h-[17.5rem] shrink-0 items-center justify-center bg-surface">
        <CardImage src={product.image_url} fit="contain" className="h-[14.125rem] w-[9.375rem]" />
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
