import { BookmarkSimpleIcon } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";

import { Box, EmptyState, ErrorState, PageHeader, Text } from "@/design-system";
import { OutfitList, OutfitListSkeleton } from "@/features/outfits/outfit-list";
import { isEmptyList } from "@/features/outfits/saved-outfits";
import { useSavedOutfits } from "@/features/outfits/use-saved-outfits";

/** Picks a saved outfit to start a new one from. The saved outfit itself is never changed. */
export function BasePicker() {
  return (
    <Box className="flex min-h-dvh animate-fade-in flex-col">
      <PageHeader title="Create new outfit" logoTo="/profile/outfits" actions={null} />
      <main className="flex flex-col gap-lg p-md md:p-xl lg:p-xxxl">
        <Box className="flex flex-col gap-xs">
          <Text variant="heading-l" as="h2">
            Pick a base
          </Text>
          <Text variant="body-l" className="text-secondary">
            Start from one of your saved outfits. It stays as it is.
          </Text>
        </Box>
        <SavedOutfitBases />
      </main>
    </Box>
  );
}

function SavedOutfitBases() {
  const saved = useSavedOutfits([]);
  const navigate = useNavigate();

  if (saved.status === "loading") {
    return <OutfitListSkeleton label="Loading your outfits" />;
  }

  if (saved.status === "error") {
    return <ErrorState message={saved.message} onRetry={saved.retry} retrying={saved.retrying} />;
  }

  if (isEmptyList(saved.outfits.length, saved.hasMore)) {
    return (
      <EmptyState
        icon={BookmarkSimpleIcon}
        title="No saved outfits yet"
        description="Save an outfit to use it as a base"
        action={{
          label: "Start from scratch",
          onClick: () => void navigate({ to: "/create-outfit/build" }),
        }}
      />
    );
  }

  return (
    <>
      <OutfitList
        outfits={saved.outfits}
        hasMore={saved.hasMore}
        onLoadMore={saved.loadMore}
        loadingMore={saved.loadingMore}
        onOpen={(outfitId) =>
          void navigate({ to: "/create-outfit/build", search: { base: outfitId } })
        }
        addTile={false}
      />
      {saved.loadMoreError && (
        <ErrorState message={saved.loadMoreError} onRetry={saved.retryLoadMore} />
      )}
    </>
  );
}
