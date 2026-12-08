import {
  ArrowLeftIcon,
  BookmarkSimpleIcon,
  ExportIcon,
  NotePencilIcon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { useState, type CSSProperties } from "react";

import { Box, Button, EmptyState, ErrorState, Link, Spinner, Text } from "@/design-system";
import { SaveToCollections } from "@/features/collections/save-to-collections";
import { ExternalPiecesSection } from "@/features/outfits/external-pieces-section";
import { OutfitCanvas } from "@/features/outfits/outfit-canvas";
import { CANVAS_SIZE } from "@/features/outfits/outfit-items";
import { isOutfitNotFound, outfitQueryOptions } from "@/features/outfits/outfit-query";
import { PiecesSection } from "@/features/outfits/pieces-section";
import { ShareOutfitDialog } from "@/features/outfits/share-outfit";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav/outfits/$outfitId/")({
  component: OutfitDetailsPage,
});

// SAFETY: CSSProperties has no index for custom properties; the value is a plain string.
const canvasRatioStyle = {
  "--canvas-ratio": `${CANVAS_SIZE.width} / ${CANVAS_SIZE.height}`,
} as CSSProperties;

function OutfitDetailsPage() {
  const { outfitId } = Route.useParams();

  const outfitQuery = useQuery(outfitQueryOptions(outfitId));
  const navigate = useNavigate();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const [savePickerOpen, setSavePickerOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);

  // A shared or reloaded link has no in-app page to go back to.
  function goBack() {
    if (canGoBack) {
      router.history.back();

      return;
    }

    void navigate({ to: "/profile/outfits" });
  }

  if (outfitQuery.isPending) {
    return <Spinner className="m-lg" />;
  }

  if (isOutfitNotFound(outfitQuery.error)) {
    return (
      <EmptyState
        title="Outfit not found"
        action={{
          label: "Back to saved outfits",
          onClick: () => void navigate({ to: "/profile/outfits" }),
        }}
        className="p-lg"
      />
    );
  }

  // Checked rather than isError, so a failed background refetch keeps the outfit on screen.
  if (outfitQuery.data === undefined) {
    return (
      <ErrorState
        message="Couldn't load this outfit."
        onRetry={() => void outfitQuery.refetch()}
        className="p-lg"
      />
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
    <main className="flex flex-col gap-xl p-md lg:h-screen lg:flex-row lg:gap-xxxl lg:p-xxl">
      {/* On phones the back button leads the page and the canvas follows the header. From lg up they
          stack in the left column. */}
      <Box className="contents lg:flex lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-sm">
        <Button
          label="Back"
          variant="secondary"
          size="sm"
          leadingIcon={ArrowLeftIcon}
          onClick={goBack}
          className="self-start"
        />
        <Box
          style={canvasRatioStyle}
          className="order-2 aspect-[var(--canvas-ratio)] min-w-0 lg:order-none lg:aspect-auto lg:min-h-0 lg:flex-1"
        >
          <OutfitCanvas products={products} variant="panel" />
        </Box>
      </Box>
      {/* Content-box sizing keeps the content at content-md, while the padding and matching negative
          margin give card hover outlines room inside the scroll area. */}
      <section className="contents lg:-mx-card-hover lg:box-content lg:flex lg:min-h-0 lg:w-content-md lg:flex-col lg:gap-lg lg:overflow-y-auto lg:px-card-hover">
        <header className="order-1 flex shrink-0 flex-col gap-xxs border-b pb-lg">
          <Box className="flex flex-wrap justify-end gap-sm pb-sm">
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
              accessibleLabel="Save the outfit to a collection"
              variant="secondary"
              size="sm"
              leadingIcon={BookmarkSimpleIcon}
              onClick={() => setSavePickerOpen(true)}
            />
            <Button
              label="Share"
              size="sm"
              leadingIcon={ExportIcon}
              onClick={() => setShareDialogOpen(true)}
            />
          </Box>
          <Text variant="display" className="break-words">
            {name}
          </Text>
          {description && <Text variant="body-l">{description}</Text>}
          {tags.length > 0 && (
            // Not in Figma: testers took the chips for buttons, so a label names them as tags.
            <Box className="flex flex-wrap items-center gap-sm py-sm">
              <Text variant="caption" className="text-secondary">
                Tags
              </Text>
              <ul className="flex flex-wrap gap-sm">
                {tags.map((tag) => (
                  // Static text styled like a Chip: tags aren't selectable on this page.
                  <li
                    key={tag}
                    className="flex h-xl items-center bg-placeholder px-sm text-body-s text-primary"
                  >
                    {tag}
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
      {savePickerOpen && (
        <SaveToCollections outfitId={outfitId} onClose={() => setSavePickerOpen(false)} />
      )}
      {shareDialogOpen && (
        <ShareOutfitDialog outfit={outfitQuery.data} onClose={() => setShareDialogOpen(false)} />
      )}
    </main>
  );
}
