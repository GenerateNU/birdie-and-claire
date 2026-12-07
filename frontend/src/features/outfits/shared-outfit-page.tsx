import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";

import {
  createOutfitMutation,
  getSharedOutfitOptions,
  listOutfitsInfiniteQueryKey,
} from "@/api/generated/@tanstack/react-query.gen";
import type { SharedOutfitResponse } from "@/api/generated/types.gen";
import {
  Box,
  Button,
  EmptyState,
  ErrorState,
  Link,
  PageHeader,
  Skeleton,
  Text,
  useToast,
} from "@/design-system";
import { accountStatusQuery } from "@/features/account/account";
import { rememberReturnPath } from "@/features/auth/return-path";
import { ExternalPiecesSection } from "@/features/outfits/external-pieces-section";
import { OutfitCanvas } from "@/features/outfits/outfit-canvas";
import { isOutfitNotFound, retryUnlessOutfitNotFound } from "@/features/outfits/outfit-query";
import { PiecesSection } from "@/features/outfits/pieces-section";

/** Who is looking at the share page, or null for a visitor who isn't signed in. */
export type SharedOutfitViewer = {
  id: string;
} | null;

type SharedOutfitPageProps = {
  outfitId: string;
  viewer: SharedOutfitViewer;
};

type SharedOutfitFrameProps = {
  children: ReactNode;
  title?: string;
};

type SaveActionProps = {
  outfit: SharedOutfitResponse;
  viewer: SharedOutfitViewer;
};

type SaveSharedOutfitProps = {
  outfit: SharedOutfitResponse;
};

/** What a share link opens: the outfit, who shared it, and a way to save a copy. */
export function SharedOutfitPage({ outfitId, viewer }: SharedOutfitPageProps) {
  const outfitQuery = useQuery({
    ...getSharedOutfitOptions({ path: { id: outfitId } }),
    retry: retryUnlessOutfitNotFound,
  });

  if (outfitQuery.isPending) {
    return (
      <SharedOutfitFrame>
        <Box
          role="status"
          aria-label="Loading this outfit"
          className="flex min-h-0 flex-1 flex-col gap-xl p-md lg:flex-row lg:gap-xxl lg:px-xxl"
        >
          <Skeleton className="h-1/2 min-w-0 lg:h-auto lg:flex-1" />
          <Box className="flex flex-col gap-md lg:w-content-md">
            <Skeleton className="h-md w-1/2" />
            <Skeleton className="h-xxxl w-3/4" />
            <Skeleton className="h-xxl w-1/3" />
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} className="h-row-thumbnail w-full" />
            ))}
          </Box>
        </Box>
      </SharedOutfitFrame>
    );
  }

  if (isOutfitNotFound(outfitQuery.error)) {
    return (
      <SharedOutfitFrame>
        <EmptyState
          title="This outfit isn't available"
          description="Its owner may have stopped sharing it, or deleted it."
          className="p-lg"
        />
      </SharedOutfitFrame>
    );
  }

  if (outfitQuery.data === undefined) {
    return (
      <SharedOutfitFrame>
        <ErrorState
          message="Couldn't load this outfit."
          onRetry={() => void outfitQuery.refetch()}
          retrying={outfitQuery.isFetching}
          className="p-lg"
        />
      </SharedOutfitFrame>
    );
  }

  const outfit = outfitQuery.data;

  if (viewer?.id === outfit.owner_id) {
    return <Navigate to="/outfits/$outfitId" params={{ outfitId: outfit.id }} replace />;
  }

  const storePieces = outfit.products.filter((product) => product.source !== "basic");
  const basics = outfit.products.filter((product) => product.source === "basic");

  return (
    <SharedOutfitFrame title={outfit.name}>
      <main className="flex min-h-0 flex-1 animate-fade-in flex-col gap-xl overflow-y-auto p-md lg:flex-row lg:gap-xxl lg:overflow-visible lg:px-xxl">
        <Box className="h-1/2 min-w-0 lg:h-auto lg:flex-1">
          <OutfitCanvas products={outfit.products} variant="panel" />
        </Box>
        <section className="flex min-h-0 flex-1 flex-col gap-md lg:w-content-md lg:flex-none lg:overflow-y-auto">
          <header className="flex shrink-0 flex-col gap-sm border-b pb-md">
            <Text variant="body" className="text-secondary">
              {outfit.owner_name === ""
                ? "Someone shared this outfit with you"
                : `${outfit.owner_name} shared this outfit with you`}
            </Text>
            {/* The page header's h1 already carries the name. */}
            <Text variant="display" as="h2" className="min-w-0 break-words max-md:text-heading-l">
              {outfit.name}
            </Text>
            <SaveAction outfit={outfit} viewer={viewer} />
          </header>
          <Box className="flex flex-col gap-xl">
            <PiecesSection products={storePieces} addAllToCartUrl={outfit.add_all_to_cart_url} />
            <ExternalPiecesSection products={basics} />
          </Box>
        </section>
      </main>
    </SharedOutfitFrame>
  );
}

function SharedOutfitFrame({ children, title = "Shared outfit" }: SharedOutfitFrameProps) {
  return (
    <Box className="flex h-dvh flex-col">
      <PageHeader title={title} logoTo="/" actions={null} />
      {children}
    </Box>
  );
}

/** Save for a viewer who can, otherwise the step that gets them there and back to this page. */
function SaveAction({ outfit, viewer }: SaveActionProps) {
  const sharePath = `/o/${outfit.id}`;

  // create-outfit needs at least one product, so an empty outfit has nothing to save.
  if (outfit.products.length === 0) {
    return null;
  }

  if (viewer === null) {
    return (
      <Link to="/login" search={{ redirect: sharePath }} variant="primary" className="self-start">
        Log in to save
      </Link>
    );
  }

  return <SignedInSaveAction outfit={outfit} viewerId={viewer.id} sharePath={sharePath} />;
}

type SignedInSaveActionProps = {
  outfit: SharedOutfitResponse;
  viewerId: string;
  sharePath: string;
};

function SignedInSaveAction({ outfit, viewerId, sharePath }: SignedInSaveActionProps) {
  const accountStatus = useQuery(accountStatusQuery(viewerId));

  // The Save button's own place, loading, so nothing moves when the check finishes.
  if (accountStatus.isPending) {
    return (
      <Button
        label="Save outfit"
        loading
        loadingLabel="Checking your account…"
        className="self-start"
      />
    );
  }

  if (accountStatus.data === undefined) {
    return (
      <ErrorState
        message="Couldn't check your account."
        onRetry={() => void accountStatus.refetch()}
        retrying={accountStatus.isFetching}
      />
    );
  }

  // Signed in with no users row yet, so create-outfit would fail on the foreign key.
  if (accountStatus.data === "none") {
    return (
      <Link
        to="/create-account"
        onClick={() => rememberReturnPath(sharePath)}
        variant="primary"
        className="self-start"
      >
        Finish your account to save
      </Link>
    );
  }

  return <SaveSharedOutfit key={outfit.id} outfit={outfit} />;
}

/** Copies the outfit into the viewer's own outfits. */
function SaveSharedOutfit({ outfit }: SaveSharedOutfitProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const copyLinkRef = useRef<HTMLAnchorElement>(null);

  const copy = useMutation({
    ...createOutfitMutation(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: listOutfitsInfiniteQueryKey() });
      toast.show({ message: "Saved to your outfits", variant: "success" });
    },
    onError: () =>
      toast.show({ message: "Couldn't save this outfit. Try again.", variant: "error" }),
  });

  // Save leaves with the save, so focus moves to the link that replaces it.
  useEffect(() => {
    if (copy.isSuccess) {
      copyLinkRef.current?.focus();
    }
  }, [copy.isSuccess]);

  if (copy.isSuccess) {
    return (
      <Link
        ref={copyLinkRef}
        to="/outfits/$outfitId"
        params={{ outfitId: copy.data.id }}
        variant="secondary"
        className="animate-fade-in self-start"
      >
        View your copy
      </Link>
    );
  }

  return (
    <Button
      label="Save outfit"
      loading={copy.isPending}
      loadingLabel="Saving…"
      onClick={() =>
        copy.mutate({
          body: { name: outfit.name, product_ids: outfit.products.map((product) => product.id) },
        })
      }
      className="self-start"
    />
  );
}
