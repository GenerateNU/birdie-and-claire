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
import { useSidebarCollapsed } from "@/features/navigation/use-sidebar-collapsed";
import { shoppingUrl, STORE_URL } from "@/lib/shopping-url";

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
  const nameQuery = useQuery({ ...getCurrentUserOptions(), select: (user) => user.name });
  const sidebar = useSidebarCollapsed();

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
      collapse={{ collapsed: sidebar.collapsed, onToggle: sidebar.toggle }}
      logoTo="/"
      action={{
        label: "Create New Outfit",
        onClick: () => void navigate({ to: "/create-outfit" }),
      }}
      items={mainItems.map(toSidebarItem)}
      secondaryItems={[
        toSidebarItem(myPiecesItem),
        {
          label: "Shop Birdie & Claire",
          icon: ArrowSquareOutIcon,
          onClick: () => window.open(shoppingUrl(STORE_URL), "_blank", "noopener"),
        },
      ]}
      // The name fills in once the account loads.
      account={{ name: nameQuery.data ?? "", detail: "My account", to: "/profile/settings" }}
    />
  );
}
