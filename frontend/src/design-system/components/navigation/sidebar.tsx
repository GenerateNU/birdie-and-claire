import { Button as BaseButton } from "@base-ui/react/button";
import { GearIcon, PlusIcon, SidebarSimpleIcon, type Icon } from "@phosphor-icons/react";
import type { LinkProps } from "@tanstack/react-router";
import { motion } from "motion/react";

import stamp from "@/design-system/assets/stamp.png";
import { Button } from "@/design-system/components/buttons/button";
import { IconButton } from "@/design-system/components/buttons/icon-button";
import { Link } from "@/design-system/components/links/link";
import { Logo } from "@/design-system/components/logo/logo";
import { NavItem, type NavTarget } from "@/design-system/components/navigation/nav-item";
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
  active?: boolean;
} & NavTarget;

type SidebarItem = {
  label: string;
  icon: Icon;
  active?: boolean;
  /** Shown indented under the item while the sidebar is expanded. Leave out to keep it closed. */
  subItems?: SubItem[];
} & NavTarget;

type SidebarProps = {
  /** Adds the collapse button. Null keeps the sidebar expanded, with no button. */
  collapse: { collapsed: boolean; onToggle: () => void } | null;
  /** Where the logo goes. */
  logoTo: LinkProps["to"];
  /** The primary button under the logo, such as New outfit. */
  action: { label: string; onClick: () => void };
  items: SidebarItem[];
  /** A second group, pinned to the bottom above the account. */
  secondaryItems: SidebarItem[];
  /** The account row at the bottom, which opens the account settings. */
  account: { name: string; detail: string; onClick: () => void };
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
      className={`flex h-full flex-col gap-lg overflow-x-hidden whitespace-nowrap border-r bg-background px-md py-lg motion-safe:transition-all motion-safe:duration-300 motion-safe:ease-out ${
        collapsed ? "w-sidebar-collapsed items-center" : "w-sidebar"
      }`}
    >
      {/* Expanded, the button lines up with the bottom of the box: the logo's text sits low in its
          image, under the stamp, so the box's middle is above the text. */}
      <Box
        className={
          collapsed
            ? "flex flex-col items-center gap-sm"
            : "flex items-end justify-between gap-sm pl-sm pr-xxs"
        }
      >
        <Link to={logoTo} className="focus-ring">
          {collapsed ? (
            <img src={stamp} alt="Birdie & Claire" className="size-xxl mix-blend-multiply" />
          ) : (
            <Logo className="h-logo-sidebar w-logo-sidebar object-cover object-bottom" />
          )}
        </Link>
        {collapse && (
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
        <AccountButton account={account} collapsed={collapsed} />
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
      {items.map(({ subItems, ...item }) => (
        <li key={item.label}>
          <NavItem {...item} level={collapsed ? "collapsed" : "main"} />
          {!collapsed && subItems && (
            <ul className="mt-xxs flex flex-col gap-xxs">
              {subItems.map(({ id, ...subItem }) => (
                <li key={id}>
                  <NavItem {...subItem} level="sub" />
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </motion.ul>
  );
}

type AccountButtonProps = {
  account: SidebarProps["account"];
  collapsed: boolean;
};

function AccountButton({ account, collapsed }: AccountButtonProps) {
  const { name, detail, onClick } = account;

  // Sized like a nav row, with the same hover fill, so it reads as a control.
  return (
    <BaseButton
      type="button"
      onClick={onClick}
      aria-label={collapsed ? `${name}, ${detail}` : undefined}
      title={collapsed ? name : undefined}
      className={`group flex items-center gap-sm text-left hover:bg-hover focus-ring motion-safe:transition-colors ${
        collapsed ? "size-xxl justify-center" : "w-full px-sm py-xs"
      }`}
    >
      <Box className="flex size-xl shrink-0 items-center justify-center bg-surface text-label-l-strong uppercase">
        {name.charAt(0)}
      </Box>
      {!collapsed && (
        <>
          <Box className="flex min-w-0 flex-1 flex-col">
            <Box className="truncate text-label-l-strong">{name}</Box>
            <Box className="truncate text-body-s text-secondary">{detail}</Box>
          </Box>
          <GearIcon
            size={16}
            aria-hidden="true"
            className="text-secondary group-hover:text-primary"
          />
        </>
      )}
    </BaseButton>
  );
}
