import { GearIcon, PlusIcon, SidebarSimpleIcon, type Icon } from "@phosphor-icons/react";
import type { LinkProps } from "@tanstack/react-router";
import { motion } from "motion/react";

import stamp from "@/design-system/assets/stamp.png";
import { Button } from "@/design-system/components/buttons/button";
import { IconButton } from "@/design-system/components/buttons/icon-button";
import { Link } from "@/design-system/components/links/link";
import { Logo } from "@/design-system/components/logo/logo";
import { NavItem, type NavTarget } from "@/design-system/components/navigation/nav-item";
import { Skeleton } from "@/design-system/components/status/skeleton";
import { Box } from "@/design-system/primitives/box";
import { Divider } from "@/design-system/primitives/divider";

const MotionBox = motion.create(Box);

// The nav's width runs on CSS, at duration-300 and ease-out. The header is taller collapsed, with
// the toggle under the stamp, so the rows below it would jump; these glide with the width instead.
const collapseTransition = { duration: 0.3, ease: [0, 0, 0.2, 1] } as const;

type SubItem = {
  /** Unique among its siblings, unlike a label: two collections can share a name. */
  id: string;
  label: string;
  icon?: Icon;
  active?: boolean;
} & NavTarget;

type SidebarItem = {
  label: string;
  icon: Icon;
  active?: boolean;
  /** Shown indented under the item while the sidebar is expanded. Leave out to keep it closed. */
  subItems?: SubItem[];
  /** Set while more sub items are on their way, so placeholder rows hold their place. */
  subItemsLoading?: boolean;
} & NavTarget;

type SidebarProps = {
  /** Adds the collapse button. Null keeps the sidebar expanded, with no button. A null `onToggle`
   * holds it in the given state with no button, as on a narrow screen. */
  collapse: { collapsed: boolean; onToggle: (() => void) | null } | null;
  logoTo: LinkProps["to"];
  /** The primary button under the logo, such as New outfit. */
  action: { label: string; onClick: () => void };
  items: SidebarItem[];
  /** A second group, pinned to the bottom above the account. */
  secondaryItems: SidebarItem[];
  account: { name: string; detail: string; to: LinkProps["to"] };
};

/** Home-base navigation. Expanded shows labels, collapsed only icons. Fills its parent's height. */
export function Sidebar({
  collapse,
  logoTo,
  action,
  items,
  secondaryItems,
  account,
}: SidebarProps) {
  const collapsed = collapse?.collapsed ?? false;

  return (
    <nav
      aria-label="Sidebar"
      className={`flex h-full flex-col gap-lg overflow-x-hidden whitespace-nowrap border-r bg-background px-md py-lg motion-safe:transition-[width,padding] motion-safe:duration-slow ${
        collapsed ? "w-sidebar-collapsed items-center" : "w-sidebar"
      }`}
    >
      <Box
        className={
          collapsed
            ? "flex flex-col items-center gap-sm"
            : "flex items-center justify-between gap-sm pl-sm pr-xxs"
        }
      >
        <Link to={logoTo} className="focus-ring">
          {collapsed ? (
            <img src={stamp} alt="Birdie & Claire" className="size-xxl mix-blend-multiply" />
          ) : (
            <Logo className="h-logo-sidebar w-logo-sidebar object-cover object-bottom" />
          )}
        </Link>
        {collapse?.onToggle && (
          <MotionBox layout="position" transition={collapseTransition}>
            <IconButton
              icon={SidebarSimpleIcon}
              label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              variant="ghost"
              size="sm"
              onClick={collapse.onToggle}
            />
          </MotionBox>
        )}
      </Box>

      <MotionBox
        layout="position"
        transition={collapseTransition}
        className={collapsed ? undefined : "w-full"}
      >
        {collapsed ? (
          <IconButton icon={PlusIcon} label={action.label} onClick={action.onClick} />
        ) : (
          <Button
            label={action.label}
            leadingIcon={PlusIcon}
            onClick={action.onClick}
            className="w-full"
          />
        )}
      </MotionBox>

      <SidebarGroup items={items} collapsed={collapsed} />

      <Box className="mt-auto flex w-full flex-col gap-lg">
        <SidebarGroup items={secondaryItems} collapsed={collapsed} />
        <Divider className="w-full" />
        <AccountLink account={account} collapsed={collapsed} />
      </Box>
    </nav>
  );
}

type SidebarGroupProps = {
  items: SidebarItem[];
  collapsed: boolean;
};

function SidebarGroup({ items, collapsed }: SidebarGroupProps) {
  return (
    <motion.ul
      layout="position"
      transition={collapseTransition}
      className="flex w-full flex-col gap-xxs"
    >
      {items.map(({ subItems, subItemsLoading = false, ...item }) => (
        <li key={item.label}>
          <NavItem {...item} level={collapsed ? "collapsed" : "main"} />
          {!collapsed && subItems && (
            <ul className="mt-xxs flex animate-fade-in flex-col gap-xxs">
              {subItems.map(({ id, ...subItem }) => (
                <li key={id} className="animate-fade-in">
                  <NavItem {...subItem} level="sub" />
                </li>
              ))}
              {subItemsLoading &&
                [0, 1].map((row) => (
                  <li key={row} aria-hidden="true" className="flex h-xl items-center pl-xxl pr-sm">
                    <Skeleton className="h-sm w-3/4" />
                  </li>
                ))}
            </ul>
          )}
        </li>
      ))}
    </motion.ul>
  );
}

type AccountLinkProps = {
  account: SidebarProps["account"];
  collapsed: boolean;
};

function AccountLink({ account, collapsed }: AccountLinkProps) {
  const { name, detail, to } = account;

  return (
    <Link
      to={to}
      aria-label={collapsed ? `${name}, ${detail}` : undefined}
      title={collapsed ? name : undefined}
      className={`flex items-center gap-sm focus-ring ${collapsed ? "" : "px-sm"}`}
    >
      {/* The name is empty until the account loads. */}
      {name === "" ? (
        <Skeleton className="size-xl shrink-0" />
      ) : (
        <Box className="flex size-xl shrink-0 animate-fade-in items-center justify-center bg-surface text-label-l-strong uppercase">
          {name.charAt(0)}
        </Box>
      )}
      {!collapsed && (
        <>
          <Box className="flex min-w-0 flex-1 animate-fade-in flex-col">
            {name === "" ? (
              <Skeleton className="my-xxxs h-sm w-3/4" />
            ) : (
              <Box className="truncate text-label-l-strong">{name}</Box>
            )}
            <Box className="truncate text-body-s text-secondary">{detail}</Box>
          </Box>
          <GearIcon size={16} aria-hidden="true" />
        </>
      )}
    </Link>
  );
}
