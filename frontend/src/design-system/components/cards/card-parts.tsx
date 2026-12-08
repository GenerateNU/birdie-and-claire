import { Button as BaseButton } from "@base-ui/react/button";
import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import { CheckIcon } from "@phosphor-icons/react";
import { motion, type Variants } from "motion/react";
import type { ReactNode } from "react";

import { Menu, type MenuProps } from "@/design-system/components/menu/menu";
import { Box } from "@/design-system/primitives/box";
import { joinClasses } from "@/design-system/utils/join-classes";

// The overlays below mark themselves with data attributes so the playground can hold a hover look
// still. They rely on the card's root carrying `group` and `relative`, and they leave hover out of
// a disabled card by not being rendered.

// The Figma prototype fades a card's hover look in and out over 0.15s.
const hoverFadeClasses =
  "motion-safe:transition-opacity motion-safe:duration-150 motion-safe:ease-out";

/** The light outline around a hovered card. */
export function CardHoverOutline() {
  return (
    <Box
      data-card-hover
      aria-hidden="true"
      className={`pointer-events-none absolute inset-card-hover border opacity-0 group-hover:opacity-100 ${hoverFadeClasses}`}
    />
  );
}

/** The wash over a hovered card's photo. Goes inside the photo. */
export function CardWash() {
  return (
    <Box
      data-card-wash
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 bg-background opacity-0 group-hover:opacity-wash ${hoverFadeClasses}`}
    />
  );
}

/** The ring around a selected photo. Goes inside the photo. */
export function CardSelectedRing() {
  return (
    <Box
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 border-thick border-primary"
    />
  );
}

/** The outline around a whole selected card, where the hover outline sits. Goes on the card's root,
 * after CardHoverOutline. */
export function CardSelectedOutline() {
  return (
    <Box
      aria-hidden="true"
      className="pointer-events-none absolute inset-card-hover border-thick border-primary"
    />
  );
}

// Wipes the check in from the left when the card's `hover` variant runs, standing in for the
// Playground prototype's stroke drawing: Phosphor's check is a filled shape, not a stroke.
const hoverCheckDraw: Variants = {
  rest: { clipPath: "inset(0 100% 0 0)" },
  hover: {
    clipPath: "inset(0 0% 0 0)",
    transition: { duration: 0.3, delay: 0.1, ease: [0, 0, 0.2, 1] },
  },
};

// The Playground prototype pops a check in whenever one appears: past full size, then settling back.
const checkPop = { duration: 0.26, ease: [0.2, 0.7, 0.2, 1] } as const;

type CardCheckBoxProps = {
  checked: boolean;
  iconSize: number;
  /** Sets the box's size, position and border width. An unchecked box shows only on hover when
   * `hoverOnly` is set, and draws its check in when the card runs the `hover` variant. */
  className: string;
  hoverOnly?: boolean;
};

/** A selection mark drawn on a photo. Only looks like a checkbox: the whole card is the control. */
export function CardCheckBox({
  checked,
  iconSize,
  className,
  hoverOnly = false,
}: CardCheckBoxProps) {
  const stateClasses = checked
    ? "border-primary bg-primary text-inverse"
    : "border-primary bg-card";

  const showOnHover = hoverOnly && !checked;
  const hoverClasses = showOnHover ? `opacity-0 group-hover:opacity-100 ${hoverFadeClasses}` : "";

  return (
    <Box
      data-card-hover={showOnHover ? true : undefined}
      aria-hidden="true"
      className={`pointer-events-none absolute flex items-center justify-center ${stateClasses} ${hoverClasses} ${className}`}
    >
      {checked && (
        <motion.span animate={{ scale: [0.4, 1.15, 1] }} transition={checkPop} className="flex">
          <CheckIcon size={iconSize} />
        </motion.span>
      )}
      {showOnHover && (
        <motion.span variants={hoverCheckDraw} className="flex">
          <CheckIcon size={iconSize} />
        </motion.span>
      )}
    </Box>
  );
}

type CardSelectCoverProps = {
  label: string;
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  disabled?: boolean;
};

// A button stretched over the card, so the ⋯ menu can sit above it without nesting buttons. It
// must come after the photo in the DOM and before the menu, which are the other positioned parts.
const coverClasses = "absolute inset-0 focus-ring";

/** Makes the whole card a toggle. */
export function CardSelectCover({
  label,
  pressed,
  onPressedChange,
  disabled = false,
}: CardSelectCoverProps) {
  return (
    <BaseToggle
      aria-label={label}
      pressed={pressed}
      onPressedChange={onPressedChange}
      disabled={disabled}
      className={`${coverClasses} ${disabled ? "" : "cursor-pointer"}`}
    />
  );
}

type CardOpenCoverProps = {
  label: string;
  onClick: () => void;
};

/** Makes the whole card a button that opens what it shows. */
export function CardOpenCover({ label, onClick }: CardOpenCoverProps) {
  return (
    <BaseButton
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`${coverClasses} cursor-pointer`}
    />
  );
}

type CardFooterProps = {
  children: ReactNode;
  menu?: MenuProps;
  className?: string;
};

/** The text under a card's photo, with the ⋯ menu beside it. */
export function CardFooter({ children, menu, className }: CardFooterProps) {
  return (
    <Box className={joinClasses("flex items-start", className)}>
      <Box className="flex min-w-0 flex-1 flex-col gap-xxs break-words">{children}</Box>
      {menu && (
        <Box className="relative shrink-0">
          <Menu {...menu} />
        </Box>
      )}
    </Box>
  );
}
