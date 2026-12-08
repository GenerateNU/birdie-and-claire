import { TrashSimpleIcon } from "@phosphor-icons/react";

import stamp from "@/design-system/assets/stamp.png";
import { IconButton } from "@/design-system/components/buttons/icon-button";
import { CardImage } from "@/design-system/components/cards/card-image";
import {
  CardCheckBox,
  CardFooter,
  CardHoverOutline,
  CardOpenCover,
  CardSelectCover,
  CardSelectedOutline,
  CardWash,
} from "@/design-system/components/cards/card-parts";
import type { MenuProps } from "@/design-system/components/menu/menu";
import { Box } from "@/design-system/primitives/box";
import { BackgroundColor } from "@/design-system/tokens/color";

const sizeClasses = {
  md: {
    card: "w-item-md",
    photo: "h-item-md",
    name: "text-label-l-strong",
    stamp: "size-stamp-md",
    checkBox: "size-lg",
    checkIconSize: 16,
  },
  sm: {
    card: "w-item-sm",
    photo: "h-item-sm",
    name: "text-label-s",
    stamp: "size-stamp-sm",
    checkBox: "size-control",
    checkIconSize: 12,
  },
  // md from the sm breakpoint up, narrowing to its grid cell when four md cards don't fit across, as
  // on a tablet. On phones it fills its cell, with sm's photo height, so two fit across a modal.
  "md-fluid": {
    card: "w-full sm:w-item-md sm:max-w-full",
    photo: "h-item-sm sm:h-item-md",
    name: "text-label-l-strong",
    stamp: "size-stamp-md",
    checkBox: "size-lg",
    checkIconSize: 16,
  },
  xs: {
    card: "w-item-xs",
    photo: "h-item-xs",
    name: "text-label-s",
    stamp: "size-stamp-sm",
    checkBox: "size-control",
    checkIconSize: 12,
  },
};

type ItemCardProps = {
  name: string;
  detail?: string;
  src: string | null;
  /** Marks a Birdie & Claire catalog piece. */
  bcStamp?: boolean;
  size?: keyof typeof sizeClasses;
  /** Makes the card selectable, with a check on the photo when selected. */
  selection?: { selected: boolean; onSelectedChange: (selected: boolean) => void };
  /** Makes the whole card a button that opens the piece. */
  onOpen?: () => void;
  /** The ⋯ menu beside the name. */
  menu?: MenuProps;
  /** Adds a trash button on the photo and a thin ring around it, for a list of picks. */
  onRemove?: () => void;
  disabled?: boolean;
};

/** One clothing piece: its photo on white, a name, and an optional detail line. */
export function ItemCard({
  name,
  detail,
  src,
  bcStamp = false,
  size = "md",
  selection,
  onOpen,
  menu,
  onRemove,
  disabled = false,
}: ItemCardProps) {
  const {
    card,
    photo,
    name: nameClasses,
    stamp: stampClasses,
    checkBox,
    checkIconSize,
  } = sizeClasses[size];

  const selected = selection?.selected ?? false;
  // A selected card already shows its outline, so it drops the hover look.
  const showHover = !disabled && !selected;

  return (
    <Box
      className={`group relative flex flex-col gap-xs text-primary ${card} ${disabled ? "opacity-disabled-item" : ""}`}
    >
      <Box className={`relative w-full shrink-0 bg-card ${photo}`}>
        <CardImage src={src} fit="contain" className="size-full" />
        {showHover && <CardWash />}
        {onRemove && (
          <Box
            aria-hidden="true"
            className="pointer-events-none absolute inset-card-ring border border-primary"
          />
        )}
        {bcStamp && (
          <img
            src={stamp}
            alt=""
            className={`absolute right-xs top-xs mix-blend-multiply ${stampClasses}`}
          />
        )}
        {selected && (
          <CardCheckBox checked iconSize={checkIconSize} className={`left-xs top-xs ${checkBox}`} />
        )}
      </Box>
      {selection && (
        <CardSelectCover
          label={name}
          pressed={selected}
          onPressedChange={selection.onSelectedChange}
          disabled={disabled}
        />
      )}
      {onOpen && !disabled && <CardOpenCover label={name} onClick={onOpen} />}
      {onRemove && (
        // After the select cover, so it stays clickable above it.
        <IconButton
          icon={TrashSimpleIcon}
          label={`Remove ${name}`}
          variant="ghost-destructive"
          size="sm"
          disabled={disabled}
          onClick={onRemove}
          className="absolute left-xs top-xs"
          iconStyle={{ filter: `drop-shadow(0 0 2px ${BackgroundColor.card})` }}
        />
      )}
      <CardFooter menu={menu} className="gap-xxs">
        <Box className={nameClasses}>{name}</Box>
        {detail && <Box className="text-body-s text-secondary">{detail}</Box>}
      </CardFooter>
      {showHover && <CardHoverOutline />}
      {selected && <CardSelectedOutline />}
    </Box>
  );
}
