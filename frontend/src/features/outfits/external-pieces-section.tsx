import { Box, ItemCard, SectionHeader } from "@/design-system";
import type { ProductResponse } from "@/api/generated/types.gen";

type ExternalPiecesSectionProps = {
  products: ProductResponse[];
};

/** The outfit's basics: staples from outside Birdie & Claire that aren't for sale. */
export function ExternalPiecesSection({ products }: ExternalPiecesSectionProps) {
  return (
    <section className="flex shrink-0 flex-col gap-lg">
      <Box className="px-sm">
        <SectionHeader
          title="External pieces"
          count={`${products.length} ${products.length === 1 ? "piece" : "pieces"}`}
          size="sm"
        />
      </Box>
      {products.length > 0 && (
        <ul className="grid grid-cols-[repeat(auto-fill,theme(width.item-sm))] justify-between gap-y-md">
          {products.map((product) => (
            <li key={product.id}>
              <ItemCard
                size="sm"
                name={product.title}
                // Basics have no brand, so the card names the kind of piece. Some have no type.
                detail={product.product_type ?? undefined}
                src={product.image_url}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
