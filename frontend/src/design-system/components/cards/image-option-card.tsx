import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import type { LinkProps } from "@tanstack/react-router";
import { motion } from "motion/react";

import { CardImage } from "@/design-system/components/cards/card-image";
import {
  CardCheckBox,
  CardHoverOutline,
  CardSelectedRing,
  CardWash,
} from "@/design-system/components/cards/card-parts";
import { Link } from "@/design-system/components/links/link";
import { Box } from "@/design-system/primitives/box";
import { PressScale } from "@/design-system/tokens/motion";

// fill takes the width its container gives it.
const sizeClasses = {
  fill: { card: "", photo: "aspect-portrait", title: "text-heading-s" },
  xs: { card: "w-card-xs", photo: "h-card-xs", title: "text-label-l-strong" },
  sm: { card: "w-card-sm", photo: "h-card-sm", title: "text-label-l-strong" },
  lg: { card: "w-card-lg", photo: "h-card-lg", title: "text-heading-s" },
  // lg from the sm breakpoint up. On phones it fills its container like fill, so two fit across.
  "lg-fluid": {
    card: "sm:w-card-lg",
    photo: "aspect-portrait sm:aspect-auto sm:h-card-lg",
    title: "text-heading-s",
  },
};

type ImageOptionCardProps = {
  label: string;
  subtitle?: string;
  src: string | null;
  size?: keyof typeof sizeClasses;
  /** `multi` marks the card with a checkbox in its top-right corner. */
  selection?: "single" | "multi";
  fit?: "cover" | "contain";
  /** Borders the whole card, dark when pressed, in place of the ring around the photo, and always
   * shows a `multi` card's checkbox. */
  framed?: boolean;
  disabled?: boolean;
} & (
  | { pressed: boolean; onPressedChange: (pressed: boolean) => void }
  /** Makes the card a link that goes somewhere, rather than a choice that stays picked. */
  | { to: LinkProps["to"] }
);

/** A photo you choose, with a title and an optional subtitle. Has no frame of its own unless
 * `framed`. */
export function ImageOptionCard(props: ImageOptionCardProps) {
  const {
    label,
    subtitle,
    src,
    size = "fill",
    selection = "single",
    fit = "cover",
    framed = false,
    disabled = false,
  } = props;

  const pressed = "pressed" in props && props.pressed;
  const { card, photo, title } = sizeClasses[size];
  const stateClasses = disabled ? "text-disabled" : "cursor-pointer text-primary";
  const frameClasses = framed ? `box-content border p-xxs ${pressed ? "border-primary" : ""}` : "";

  const classes = `group relative flex min-w-0 flex-col gap-sm text-left focus-ring ${stateClasses} ${frameClasses} ${card}`;

  const content = (
    <>
      <Box className={`relative w-full shrink-0 ${photo} ${fit === "contain" ? "bg-surface" : ""}`}>
        <CardImage
          src={src}
          fit={fit}
          className={`size-full ${disabled ? "opacity-disabled" : ""}`}
        />
        {!disabled && <CardWash />}
        {pressed && !framed && <CardSelectedRing />}
        {selection === "multi" && (pressed || !disabled) && (
          <CardCheckBox
            checked={pressed}
            hoverOnly={!framed}
            iconSize={14}
            className="right-xs top-xs size-lg border-medium"
          />
        )}
      </Box>
      <Box className="flex w-full flex-col gap-xxs break-words">
        <Box className={`${title} ${framed ? "px-xxs" : ""}`}>{label}</Box>
        {subtitle && (
          <Box className={`text-body-s ${disabled ? "" : "text-secondary"}`}>{subtitle}</Box>
        )}
      </Box>
      {!disabled && !framed && <CardHoverOutline />}
    </>
  );

  if ("to" in props) {
    return (
      <Link
        to={props.to}
        className={`${classes} motion-safe:transition-transform motion-safe:active:scale-press`}
      >
        {content}
      </Link>
    );
  }

  return (
    <BaseToggle
      render={<motion.button whileTap={{ scale: PressScale }} />}
      pressed={pressed}
      onPressedChange={props.onPressedChange}
      disabled={disabled}
      className={classes}
    >
      {content}
    </BaseToggle>
  );
}
