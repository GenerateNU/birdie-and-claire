import {
  ArrowSquareOutIcon,
  BookmarkSimpleIcon,
  CoatHangerIcon,
  HouseIcon,
  PlusIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useMatchRoute, useNavigate, type LinkProps } from "@tanstack/react-router";

import { listCollectionsOptions } from "@/api/generated/@tanstack/react-query.gen";
import { Sidebar, useToast } from "@/design-system";
import { currentUserQuery } from "@/features/account/account";
import { CollectionFormDialog } from "@/features/collections/collection-form-dialog";
import { useCreateCollection } from "@/features/collections/use-create-collection";
import { useSidebarCollapsed } from "@/features/navigation/use-sidebar-collapsed";
import { shoppingUrl, STORE_URL } from "@/lib/shopping-url";
import { useDialog } from "@/lib/use-dialog";
import { useMediaQuery } from "@/lib/use-media-query";

type AppSidebarItem = {
  label: string;
  icon: Icon;
  to: LinkProps["to"];
  /** The routes that mark this item, matched fuzzily so nested pages count, except "/", which matches only itself. */
  activeOn: LinkProps["to"][];
};

const homeItem: AppSidebarItem = { label: "Home", icon: HouseIcon, to: "/", activeOn: ["/"] };

const savedOutfitsItem: AppSidebarItem = {
  label: "Saved outfits",
  icon: BookmarkSimpleIcon,
  to: "/profile/outfits",
  activeOn: ["/profile/outfits", "/profile/collections", "/outfits/$outfitId"],
};

const myPiecesItem: AppSidebarItem = {
  label: "My pieces",
  icon: CoatHangerIcon,
  to: "/profile/pieces",
  activeOn: ["/profile/pieces"],
};

/** The signed-in app's navigation, beside every page that isn't a full-screen flow. */
export function AppSidebar() {
  const matchRoute = useMatchRoute();
  const navigate = useNavigate();

  const nameQuery = useQuery({
    ...currentUserQuery(),
    select: (user) => `${user.first_name} ${user.last_name}`.trim(),
  });

  const sidebar = useSidebarCollapsed();
  // Below lg the expanded sidebar would squeeze the page, so it stays a rail of icons there.
  const narrow = useMediaQuery("(max-width: 1023px)");
  const toast = useToast();
  const createDialog = useDialog<true>();
  const createCollectionMutation = useCreateCollection();

  function toSidebarItem({ label, icon, to, activeOn }: AppSidebarItem) {
    return {
      label,
      icon,
      to,
      active: activeOn.some((route) => Boolean(matchRoute({ to: route, fuzzy: route !== "/" }))),
    };
  }

  const savedOutfits = toSidebarItem(savedOutfitsItem);
  // The same first page the Collections tab lists, asked for only while the list is open.
  const collectionsQuery = useQuery({ ...listCollectionsOptions(), enabled: savedOutfits.active });

  // Drafts sits in this list in Figma, but waits on drafts existing (#205).
  const savedOutfitsSubItems = [
    {
      id: "all-outfits",
      label: "All outfits",
      to: "/profile/outfits" as const,
      active: Boolean(matchRoute({ to: "/profile/outfits" })),
    },
    ...(collectionsQuery.data?.items ?? []).map((collection) => ({
      id: collection.id,
      label: collection.name,
      onClick: () =>
        void navigate({
          to: "/profile/collections/$collectionId",
          params: { collectionId: collection.id },
        }),
      active: Boolean(
        matchRoute({
          to: "/profile/collections/$collectionId",
          params: { collectionId: collection.id },
        }),
      ),
    })),
    {
      id: "new-collection",
      label: "New collection",
      icon: PlusIcon,
      onClick: () => createDialog.show(true),
    },
  ];

  return (
    <>
      <Sidebar
        collapse={
          narrow
            ? { collapsed: true, onToggle: null }
            : { collapsed: sidebar.collapsed, onToggle: sidebar.toggle }
        }
        logoTo="/"
        action={{
          label: "Create New Outfit",
          onClick: () => void navigate({ to: "/create-outfit" }),
        }}
        items={[
          toSidebarItem(homeItem),
          // Open only on its own pages, so the list doesn't crowd the rest of the app.
          savedOutfits.active
            ? {
                ...savedOutfits,
                subItems: savedOutfitsSubItems,
                subItemsLoading: collectionsQuery.isPending,
              }
            : savedOutfits,
        ]}
        secondaryItems={[
          toSidebarItem(myPiecesItem),
          {
            label: "Shop Birdie & Claire",
            icon: ArrowSquareOutIcon,
            onClick: () => window.open(shoppingUrl(STORE_URL), "_blank", "noopener"),
          },
        ]}
        account={{ name: nameQuery.data ?? "", detail: "My account", to: "/profile/settings" }}
      />
      {createDialog.target && (
        <CollectionFormDialog
          open={createDialog.open}
          title="New collection"
          submitLabel="Create collection"
          saving={createCollectionMutation.isPending}
          onClose={createDialog.hide}
          onClosed={createDialog.clear}
          onSave={(values) =>
            createCollectionMutation.mutate(
              { body: values },
              {
                onSuccess: () => {
                  toast.show({ message: "Collection created", variant: "success" });
                  createDialog.hide();
                },
              },
            )
          }
        />
      )}
    </>
  );
}
