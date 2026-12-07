import { Button as BaseButton } from "@base-ui/react/button";
import type { Icon } from "@phosphor-icons/react";
import type { LinkProps } from "@tanstack/react-router";

import { ExternalLink, Link } from "@/design-system/components/links/link";
import { Box } from "@/design-system/primitives/box";
import { joinClasses } from "@/design-system/utils/join-classes";

const navItemBaseClasses =
  "relative flex items-center whitespace-nowrap text-left focus-ring motion-safe:transition-colors";

const levelClasses = {
  main: "h-xxl w-full gap-xs px-sm",
  sub: "h-xl w-full gap-sm pl-xxl pr-sm",
  collapsed: "size-xxl justify-center",
} as const;

// An active row keeps its fill on hover, so the two never look alike. A sub row has no fill at all,
// only the tick.
function stateClasses(level: keyof typeof levelClasses, active: boolean) {
  if (active) {
    return level === "sub"
      ? "text-label-l-strong text-primary"
      : "bg-surface text-label-l-strong text-primary";
  }

  return level === "sub"
    ? "text-label-l text-secondary hover:bg-hover"
    : "text-label-l text-secondary hover:bg-hover hover:text-primary";
}

export type NavTarget =
  | { to: LinkProps["to"]; params?: LinkProps["params"] }
  /** A page outside the app, opened in a new tab. */
  | { href: string }
  | { onClick: () => void };

type NavItemCommon = {
  label: string;
  /** Marks the row for the current screen. */
  active?: boolean;
  className?: string;
} & NavTarget;

type NavItemProps = NavItemCommon &
  (
    | { level: "main" | "collapsed"; icon: Icon }
    // A sub item is indented text, with an icon only for an action like New collection.
    | { level: "sub"; icon?: Icon }
  );

/**
 * One sidebar row. A collapsed row shows only its icon, so it carries the label as its accessible
 * name and a native tooltip.
 */
export function NavItem(props: NavItemProps) {
  const { label, active = false, level, className } = props;
  const ItemIcon = props.icon;
  const collapsed = level === "collapsed";

  const classes = joinClasses(
    `${navItemBaseClasses} ${levelClasses[level]} ${stateClasses(level, active)}`,
    className,
  );

  const collapsedProps = collapsed ? { "aria-label": label, title: label } : {};

  const showTick = level === "sub" && active;

  const content = (
    <>
      {ItemIcon && <ItemIcon size={20} aria-hidden="true" />}
      {!collapsed && <span className="min-w-0 flex-1 animate-fade-in truncate">{label}</span>}
      {showTick && (
        <Box className="absolute left-nav-tick top-xs h-md animate-fade-in border-l-thick border-primary" />
      )}
    </>
  );

  if ("to" in props) {
    return (
      <Link
        to={props.to}
        params={props.params}
        // Only an exact match lets the router set aria-current, so a parent row stays quiet while
        // its sub item is the current page.
        activeOptions={{ exact: true }}
        aria-current={active ? "page" : undefined}
        className={classes}
        {...collapsedProps}
      >
        {content}
      </Link>
    );
  }

  if ("href" in props) {
    return (
      <ExternalLink
        href={props.href}
        className={classes}
        {...collapsedProps}
        // A collapsed row's aria-label replaces the link's hidden new-tab note, so it says so itself.
        aria-label={collapsed ? `${label} (opens in a new tab)` : undefined}
      >
        {content}
      </ExternalLink>
    );
  }

  return (
    <BaseButton
      type="button"
      onClick={props.onClick}
      aria-current={active ? "page" : undefined}
      className={classes}
      {...collapsedProps}
    >
      {content}
    </BaseButton>
  );
}
