import { CoatHangerIcon, PlusIcon } from "@phosphor-icons/react";
import { useIsMutating } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState, type RefObject } from "react";

import { listCurrentUserPiecesInfiniteOptions } from "@/api/generated/@tanstack/react-query.gen";
import type { ProductCategory } from "@/api/generated/types.gen";
import {
  AddTile,
  Box,
  EmptyState,
  ErrorState,
  FilterMenu,
  LoadMoreSentinel,
  Modal,
  Skeleton,
  Text,
  useToast,
} from "@/design-system";
import { useCatalogTabs } from "@/features/pieces/birdie-and-claire-catalog";
import { OwnedPieceCard } from "@/features/pieces/owned-piece-card";
import { PiecePicker, saveOwnedPiecesMutationKey } from "@/features/pieces/piece-picker";
import { useLoadMore } from "@/lib/use-load-more";
import { usePagination } from "@/lib/use-pagination";

type OwnedPiecesPageProps = {
  /** Empty for every piece. */
  categories: ProductCategory[];
};

/** My Pieces, filtered to the pieces in any of `categories` when it has some. */
export function OwnedPiecesPage({ categories }: OwnedPiecesPageProps) {
  const navigate = useNavigate();
  const toast = useToast();
  const tabs = useCatalogTabs();
  const [adding, setAdding] = useState(false);

  function showCategories(nextCategories: ProductCategory[]) {
    void navigate({ to: "/profile/pieces", search: { category: nextCategories } });
  }

  const piecesRef = useRef<HTMLDivElement>(null);
  // A first save swaps the empty state, and the Add items button that opened the modal, for the
  // list, so focus goes to the pieces instead of the gone button. Dismissing keeps the default.
  const closedBySave = useRef(false);
  const savingPieces = useIsMutating({ mutationKey: saveOwnedPiecesMutationKey }) > 0;

  return (
    <>
      <Box className="mb-lg flex flex-col gap-sm">
        <Box className="flex items-center justify-between gap-md">
          <Text variant="heading">My Pieces</Text>
          <FilterMenu
            label="Filter"
            options={tabs}
            selected={categories}
            onSelectedChange={showCategories}
            onSelectAll={() => showCategories(tabs.map((tab) => tab.value))}
          />
        </Box>
        <Text variant="body-l">Pieces that I own from Birdie & Claire</Text>
      </Box>
      <OwnedPieces
        categories={categories}
        piecesRef={piecesRef}
        onAdd={() => {
          closedBySave.current = false;
          setAdding(true);
        }}
      />
      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add Items"
        actions={[]}
        dismissible
        busy={savingPieces}
        size="lg"
        finalFocus={() => (closedBySave.current ? piecesRef.current : true)}
      >
        <PiecePicker
          onSaved={() => {
            toast.show({ message: "Pieces saved", variant: "success" });
            closedBySave.current = true;
            setAdding(false);
          }}
        />
      </Modal>
    </>
  );
}

type OwnedPiecesProps = {
  categories: ProductCategory[];
  piecesRef: RefObject<HTMLDivElement | null>;
  onAdd: () => void;
};

function OwnedPieces({ categories, piecesRef, onAdd }: OwnedPiecesProps) {
  const tabs = useCatalogTabs();
  // Every category together covers every piece, so Select all lists the same pieces as no filter.
  const filtered = categories.length > 0 && !tabs.every((tab) => categories.includes(tab.value));

  const { data, isPending, isFetching, fetchNextPage, hasNextPage, isFetchNextPageError, refetch } =
    usePagination(
      listCurrentUserPiecesInfiniteOptions({
        // Left out rather than listed when unfiltered, so the unfiltered list has one cache entry.
        query: { limit: 20, category: filtered ? categories : undefined },
      }),
    );

  const loadMore = useLoadMore({ fetchNextPage, isFetching, isFetchNextPageError });

  // The pressed Remove button leaves with its card, so focus would fall back to the page.
  function focusPieces() {
    piecesRef.current?.focus();
  }

  if (isPending) {
    return (
      <Box
        role="status"
        aria-label="Loading your pieces"
        className="grid grid-cols-2 gap-md md:grid-cols-3 lg:grid-cols-4"
      >
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="aspect-portrait" />
        ))}
      </Box>
    );
  }

  if (!data) {
    return <ErrorState message="Couldn't load your pieces." onRetry={() => void refetch()} />;
  }

  const pieces = data.pages.flatMap((page) => page.items);

  return (
    // Takes focus after a removal. It wraps the empty state too, so focus survives removing the last
    // piece, when the empty state replaces the list.
    <Box
      ref={piecesRef}
      tabIndex={-1}
      role="group"
      aria-label="My pieces"
      className="flex flex-1 flex-col focus-ring"
    >
      {pieces.length === 0 ? (
        <NoPieces filtered={filtered} onAdd={onAdd} />
      ) : (
        <>
          {/* No scroll anchoring: when a removed piece above the fold leaves, Chrome would scroll up a
              row to hold the view still, pushing the load-more sentinel off screen after the user
              already reached the end. */}
          <ul className="flex flex-wrap gap-md [overflow-anchor:none]">
            {pieces.map((piece) => (
              <OwnedPieceCard key={piece.id} piece={piece} onRemoved={focusPieces} />
            ))}
            {/* Saved outfits hides its add tile while filtered too. */}
            {!filtered && (
              <li className="flex">
                <AddTile size="item" title="Something else?" label="Add your own" onClick={onAdd} />
              </li>
            )}
            {hasNextPage && <LoadMoreSentinel as="li" onVisible={loadMore} />}
          </ul>
          {isFetchNextPageError && (
            <ErrorState
              message="Couldn't load more pieces."
              onRetry={() => void fetchNextPage()}
              retryLabel="Retry"
            />
          )}
        </>
      )}
    </Box>
  );
}

function NoPieces({ filtered, onAdd }: { filtered: boolean; onAdd: () => void }) {
  const navigate = useNavigate();

  if (filtered) {
    return (
      <EmptyState
        icon={CoatHangerIcon}
        title="No pieces in the chosen categories yet"
        description="Pieces you add in these categories show up here"
        action={{
          label: "Show all pieces",
          onClick: () => void navigate({ to: "/profile/pieces" }),
        }}
        className="my-auto"
      />
    );
  }

  return (
    <EmptyState
      title="No pieces yet"
      description="Add the Birdie & Claire pieces you own"
      icon={CoatHangerIcon}
      action={{ label: "Add piece", icon: PlusIcon, onClick: onAdd }}
      className="my-auto"
    />
  );
}
