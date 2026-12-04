import {
  ArrowSquareOutIcon,
  BookmarkSimpleIcon,
  CoatHangerIcon,
  HouseIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useMatchRoute, useNavigate, type LinkProps } from "@tanstack/react-router";

import { getCurrentUserOptions } from "@/api/generated/@tanstack/react-query.gen";
import { Sidebar } from "@/design-system";
import { shoppingUrl } from "@/lib/shopping-url";

export const STORE_URL = "https://birdieandclaire.com";

type AppSidebarItem = {
  label: string;
  icon: Icon;
  to: LinkProps["to"];
  /** The routes that mark this item, matched fuzzily so nested pages count, except "/", which matches only itself. */
  activeOn: LinkProps["to"][];
};

const mainItems: AppSidebarItem[] = [
  { label: "Home", icon: HouseIcon, to: "/", activeOn: ["/"] },
  {
    label: "Saved outfits",
    icon: BookmarkSimpleIcon,
    to: "/profile/outfits",
    activeOn: ["/profile/outfits", "/profile/collections", "/outfits/$outfitId"],
  },
];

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

  // Shares its query key with Home's name query, so it adds no request.
  const accountQuery = useQuery({
    ...getCurrentUserOptions(),
    select: (user) => ({ name: user.name, pictureUrl: user.profile_picture_url }),
  });

  function toSidebarItem({ label, icon, to, activeOn }: AppSidebarItem) {
    return {
      label,
      icon,
      to,
      active: activeOn.some((route) => Boolean(matchRoute({ to: route, fuzzy: route !== "/" }))),
    };
  }

  return (
    <Sidebar
      collapse={null}
      logoTo="/"
      action={{ label: "New outfit", onClick: () => void navigate({ to: "/create-outfit" }) }}
      items={mainItems.map(toSidebarItem)}
      secondaryItems={[
        toSidebarItem(myPiecesItem),
        {
          label: "Shop Birdie & Claire",
          icon: ArrowSquareOutIcon,
          onClick: () => window.open(shoppingUrl(STORE_URL), "_blank", "noopener"),
        },
      ]}
      // The name and photo fill in once the account loads.
      account={{
        name: accountQuery.data?.name ?? "",
        pictureUrl: accountQuery.data?.pictureUrl ?? null,
        detail: "My account",
        to: "/profile/settings",
      }}
    />
  );
}
