import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useState } from "react";

import type { BirdieAndClaireProductResponse } from "@/api/generated/types.gen";
import { Box, Button, ItemCard, SearchField, SidePanel, TabBar } from "@/design-system";
import { withIncludedProduct } from "@/features/outfits/create-outfit/included-products";
import { useCatalogTabs, wholeCatalogFilter } from "@/features/pieces/birdie-and-claire-catalog";
import { Catalog } from "@/features/pieces/piece-picker";
import { SEARCH_MAX_LENGTH, useProductSearch } from "@/features/pieces/product-search";
import { useWarmEmbedder } from "@/lib/use-warm-embedder";

type IncludedProductsPickerProps = {
  initialProducts: BirdieAndClaireProductResponse[];
  onStyle: (products: BirdieAndClaireProductResponse[]) => void;
};

/** Picks the store products every recommended outfit includes. It edits its own copy of
 * initialProducts, so closing the modal without Style Items keeps the earlier picks. */
export function IncludedProductsPicker({ initialProducts, onStyle }: IncludedProductsPickerProps) {
  const [products, setProducts] = useState(initialProducts);
  const [showingSelectedProducts, setShowingSelectedProducts] = useState(false);
  const tabs = useCatalogTabs();
  const [tabValue, setTabValue] = useState(tabs[0].value);
  const tab = tabs.find((catalogTab) => catalogTab.value === tabValue) ?? tabs[0];
  const [typedSearch, setTypedSearch] = useState("");
  const search = useProductSearch(typedSearch);
  useWarmEmbedder();

  function toggle(product: BirdieAndClaireProductResponse, pressed: boolean) {
    const nextProducts = pressed
      ? withIncludedProduct(products, product)
      : products.filter((picked) => picked.id !== product.id);

    setProducts(nextProducts);

    if (nextProducts.length === 0) {
      setShowingSelectedProducts(false);
    }
  }

  const styleItemsButton = (
    <Button
      label="Style Items"
      disabled={products.length === 0}
      onClick={() => onStyle(products)}
    />
  );

  return (
    <Box className="flex flex-col gap-lg">
      <TabBar
        tabs={tabs}
        value={tab.value}
        onValueChange={setTabValue}
        disabled={false}
        trailing={
          <SearchField
            variant="bare"
            leadingIcon={MagnifyingGlassIcon}
            label="Search items"
            placeholder="Search items"
            value={typedSearch}
            onValueChange={setTypedSearch}
            maxLength={SEARCH_MAX_LENGTH}
            clipStart
            className="w-full"
          />
        }
      >
        {/* Sized like the Add Items grid in PiecePicker, which explains the height and padding. */}
        <Box className="scrollbar-thin -m-sm h-item-grid-fit overflow-y-auto p-sm">
          <Catalog
            // Keyed by tab, so a new tab doesn't show the last tab's results while loading.
            key={tab.value}
            filter={search === undefined ? tab.filter : wholeCatalogFilter}
            search={search}
            isSelected={(product) => products.some((picked) => picked.id === product.id)}
            onToggle={toggle}
            disabled={false}
            atLimit={false}
            markOwned
          />
        </Box>
      </TabBar>
      <Box className="flex justify-end gap-sm">
        <Button
          label={`${products.length} ${products.length === 1 ? "Item" : "Items"} Selected`}
          variant="secondary"
          disabled={products.length === 0}
          onClick={() => setShowingSelectedProducts(true)}
        />
        {styleItemsButton}
      </Box>
      <SidePanel
        open={showingSelectedProducts}
        onClose={() => setShowingSelectedProducts(false)}
        title={`${products.length} Selected ${products.length === 1 ? "Item" : "Items"}`}
        footer={styleItemsButton}
      >
        <ul className="grid grid-cols-2 gap-lg">
          {products.map((product) => (
            <li key={product.id}>
              <ItemCard
                name={product.title}
                src={product.image_url}
                size="sm"
                onRemove={() => toggle(product, false)}
              />
            </li>
          ))}
        </ul>
      </SidePanel>
    </Box>
  );
}
