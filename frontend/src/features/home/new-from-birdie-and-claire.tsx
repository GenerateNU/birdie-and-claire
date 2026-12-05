import { ArrowRightIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { listBirdieAndClaireProductsOptions } from "@/api/generated/@tanstack/react-query.gen";
import { Box, ErrorState, ExternalLink, Skeleton, textLinkClasses } from "@/design-system";
import { HomeSection } from "@/features/home/home-section";
import { NewProductCard, newProductCardSize } from "@/features/home/new-product-card";
import { RETRY_ONCE } from "@/features/home/retry-once";
import { OUTFIT_CARDS } from "@/features/outfits/outfit-items";
import { shoppingUrl, STORE_URL } from "@/lib/shopping-url";

const PRODUCT_COUNT = 4;

// The endpoint requires `slot`. Several cards share the top slot, so each slot is listed once.
const ALL_SLOTS = [...new Set(OUTFIT_CARDS.map((card) => card.slot))];

export function NewFromBirdieAndClaire() {
  // Results come newest first with no demo filler
  const { data, isError, isFetching, refetch } = useQuery({
    ...listBirdieAndClaireProductsOptions({ query: { slot: ALL_SLOTS, limit: PRODUCT_COUNT } }),
    ...RETRY_ONCE,
  });

  if (data?.items.length === 0) {
    return null;
  }

  function renderBody() {
    if (data === undefined && isFetching) {
      return (
        <Box role="status" aria-label="Loading new pieces">
          <ProductRow>
            {Array.from({ length: PRODUCT_COUNT }, (_, index) => (
              <li key={index}>
                <Skeleton className={newProductCardSize} />
              </li>
            ))}
          </ProductRow>
        </Box>
      );
    }

    if (isError || data === undefined) {
      return <ErrorState message="Couldn't load new pieces." onRetry={() => void refetch()} />;
    }

    return (
      <ProductRow>
        {data.items.map((product) => (
          <li key={product.id}>
            <NewProductCard product={product} />
          </li>
        ))}
      </ProductRow>
    );
  }

  return (
    <HomeSection
      title={
        <>
          <em className="italic">New</em> from Birdie and Claire
        </>
      }
      link={
        <ExternalLink
          href={shoppingUrl(STORE_URL)}
          className={`inline-flex items-center gap-xxs ${textLinkClasses}`}
        >
          See all
          <ArrowRightIcon size={16} aria-hidden="true" />
        </ExternalLink>
      }
    >
      {renderBody()}
    </HomeSection>
  );
}

function ProductRow({ children }: { children: ReactNode }) {
  return <ul className="flex flex-wrap gap-xl">{children}</ul>;
}
