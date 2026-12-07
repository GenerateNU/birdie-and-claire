import {
  ArrowLeftIcon,
  BookmarkSimpleIcon,
  ExportIcon,
  NotePencilIcon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import type { CSSProperties } from "react";

import {
  Box,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Link,
  Skeleton,
  Tag,
  Text,
} from "@/design-system";
import { SaveToCollections } from "@/features/collections/save-to-collections";
import { ExternalPiecesSection } from "@/features/outfits/external-pieces-section";
import { OutfitCanvas } from "@/features/outfits/outfit-canvas";
import { CANVAS_SIZE } from "@/features/outfits/outfit-items";
import { outfitQueryOptions } from "@/features/outfits/outfit-query";
import { PiecesSection } from "@/features/outfits/pieces-section";
import { ShareOutfitDialog } from "@/features/outfits/share-outfit";
import { useDialog } from "@/lib/use-dialog";
import { isNotFound } from "@/lib/not-found";

// SAFETY: CSSProperties has no index for custom properties; the value is a plain string.
const canvasRatioStyle = {
  "--canvas-ratio": `${CANVAS_SIZE.width} / ${CANVAS_SIZE.height}`,
} as CSSProperties;

type OutfitDetailsPageProps = {
  outfitId: string;
};

/** A saved outfit: its canvas beside its name, tags, and pieces, with Customize, save and share. */
export function OutfitDetailsPage({ outfitId }: OutfitDetailsPageProps) {
  const outfitQuery = useQuery(outfitQueryOptions(outfitId));
  const navigate = useNavigate();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const saveDialog = useDialog<true>();
  const shareDialog = useDialog<true>();

  // A shared or reloaded link has no in-app page to go back to.
  function goBack() {
    if (canGoBack) {
      router.history.back();

      return;
    }

    void navigate({ to: "/profile/outfits" });
  }

  if (outfitQuery.isPending) {
    return <OutfitDetailsSkeleton />;
  }

  if (isNotFound(outfitQuery.error)) {
    return (
      <main>
        <EmptyState
          title="Outfit not found"
          action={{
            label: "Back to saved outfits",
            onClick: () => void navigate({ to: "/profile/outfits" }),
          }}
          className="p-lg"
        />
      </main>
    );
  }

  // Checked rather than isError, so a failed background refetch keeps the outfit on screen.
  if (outfitQuery.data === undefined) {
    return (
      <main>
        <ErrorState
          message="Couldn't load this outfit."
          onRetry={() => void outfitQuery.refetch()}
          retrying={outfitQuery.isFetching}
          className="p-lg"
        />
      </main>
    );
  }

  const {
    name,
    description,
    tags,
    products,
    add_all_to_cart_url: addAllToCartUrl,
  } = outfitQuery.data;

  const storePieces = products.filter((product) => product.source !== "basic");
  const basics = products.filter((product) => product.source === "basic");

  return (
    <main className="flex animate-fade-in flex-col gap-xl p-md md:p-xl xl:h-dvh xl:flex-row xl:gap-xxxl xl:p-xxl">
      <Box
        style={canvasRatioStyle}
        className="order-2 aspect-[var(--canvas-ratio)] min-w-0 xl:order-none xl:aspect-auto xl:flex-1"
      >
        <OutfitCanvas products={products} variant="panel" />
      </Box>
      {/* Content-box sizing keeps the content at content-md, while the padding and matching negative
          margin give card hover outlines room inside the scroll area. */}
      <section className="contents xl:-mx-card-hover xl:box-content xl:flex xl:min-h-0 xl:w-content-md xl:flex-col xl:gap-lg xl:overflow-y-auto xl:px-card-hover">
        <header className="order-1 flex shrink-0 flex-col gap-xxs border-b pb-lg">
          <Box className="flex items-start justify-between gap-sm pb-sm">
            <IconButton
              icon={ArrowLeftIcon}
              label="Back"
              variant="ghost"
              size="sm"
              onClick={goBack}
            />
            <Box className="flex flex-wrap justify-end gap-sm">
              <Link
                to="/outfits/$outfitId/edit"
                params={{ outfitId }}
                variant="secondary"
                size="sm"
                leadingIcon={NotePencilIcon}
              >
                Customize
              </Link>
              <Button
                label="Add to Collection"
                variant="secondary"
                size="sm"
                leadingIcon={BookmarkSimpleIcon}
                onClick={() => saveDialog.show(true)}
              />
              <Button
                label="Share"
                size="sm"
                leadingIcon={ExportIcon}
                onClick={() => shareDialog.show(true)}
              />
            </Box>
          </Box>
          <Text variant="display" className="break-words">
            {name}
          </Text>
          {description && (
            <Text variant="body-l" className="uppercase text-secondary">
              {description}
            </Text>
          )}
          {tags.length > 0 && (
            // Not in Figma: testers took the chips for buttons, so a label names them as tags.
            <Box className="flex flex-wrap items-center gap-sm py-sm">
              <Text variant="caption" className="text-secondary">
                Tags
              </Text>
              <ul className="flex flex-wrap gap-sm">
                {tags.map((tag) => (
                  <li key={tag}>
                    <Tag label={tag} />
                  </li>
                ))}
              </ul>
            </Box>
          )}
        </header>
        <Box className="order-3 flex flex-col gap-xl">
          <PiecesSection products={storePieces} addAllToCartUrl={addAllToCartUrl} />
          <ExternalPiecesSection products={basics} />
        </Box>
      </section>
      {saveDialog.target && (
        <SaveToCollections
          outfitId={outfitId}
          open={saveDialog.open}
          onClose={saveDialog.hide}
          onClosed={saveDialog.clear}
        />
      )}
      {shareDialog.target && (
        <ShareOutfitDialog
          outfit={outfitQuery.data}
          open={shareDialog.open}
          onClose={shareDialog.hide}
          onClosed={shareDialog.clear}
        />
      )}
    </main>
  );
}

function OutfitDetailsSkeleton() {
  return (
    <Box
      role="status"
      aria-label="Loading this outfit"
      className="flex flex-col gap-xl p-md md:p-xl xl:h-dvh xl:flex-row xl:gap-xxxl xl:p-xxl"
    >
      <Box
        style={canvasRatioStyle}
        className="aspect-[var(--canvas-ratio)] xl:aspect-auto xl:flex-1"
      >
        <Skeleton className="size-full" />
      </Box>
      <Box className="flex flex-col gap-lg xl:w-content-md">
        <Box className="flex justify-between gap-sm">
          <Skeleton className="size-xl" />
          <Skeleton className="h-xl w-1/2" />
        </Box>
        <Skeleton className="h-xxxl w-3/4" />
        <Skeleton className="h-md w-1/2" />
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} className="h-row-thumbnail w-full" />
        ))}
      </Box>
    </Box>
  );
}
