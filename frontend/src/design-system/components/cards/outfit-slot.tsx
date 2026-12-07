import { Button as BaseButton } from "@base-ui/react/button";
import { ArrowsLeftRightIcon, EyeIcon, EyeSlashIcon, PlusIcon } from "@phosphor-icons/react";

import stamp from "@/design-system/assets/stamp.png";
import { Button } from "@/design-system/components/buttons/button";
import { CardImage } from "@/design-system/components/cards/card-image";
import { CardSelectCover } from "@/design-system/components/cards/card-parts";
import { Box } from "@/design-system/primitives/box";

type SlotBaseProps = {
  title: string;
  /** From lg up, sizes the photo to the cell, down to min-h-outfit-slot-photo, instead of Figma's
   * height. For a grid whose rows split a fixed height. */
  fillCell?: boolean;
};

type EmptySlotProps = SlotBaseProps & {
  piece: null;
  onAdd: () => void;
};

type FilledSlotProps = SlotBaseProps & {
  /** `name` tells apart the buttons of two slots with the same title, like two accessories. */
  piece: { src: string | null; bcStamp: boolean; name: string };
  onSwap?: () => void;
  /** Adds Hide/Show, which fades the photo. Left out where pieces can't be hidden. */
  visibility?: { hidden: boolean; onHiddenChange: (hidden: boolean) => void };
  /** Outlines the slot. With onSelectedChange, the photo toggles it. */
  selection?: { selected: boolean; onSelectedChange?: (selected: boolean) => void };
};

type OutfitSlotProps = EmptySlotProps | FilledSlotProps;

/** One piece slot in the outfit editor's panel. Its photo grows to fill a taller cell, and with
 * `fillCell` shrinks to fit a shorter one. */
export function OutfitSlot(props: OutfitSlotProps) {
  if (props.piece === null) {
    const emptyHeight = props.fillCell ? "h-outfit-slot-empty lg:h-0" : "h-outfit-slot-empty";

    return (
      <Box className="flex h-full w-outfit-slot max-w-full flex-col gap-xs border bg-card p-xs text-primary">
        <Box className="shrink-0 truncate text-label-l-strong">{props.title}</Box>
        <BaseButton
          type="button"
          aria-label={`Add ${props.title}`}
          onClick={props.onAdd}
          className={`flex ${emptyHeight} min-h-outfit-slot-photo w-full flex-auto items-center justify-center border border-dashed border-primary bg-surface hover:bg-hover focus-ring motion-safe:transition-colors`}
        >
          <PlusIcon size={28} aria-hidden="true" />
        </BaseButton>
      </Box>
    );
  }

  const { title, piece, onSwap, visibility, selection, fillCell = false } = props;
  const selected = selection?.selected ?? false;
  const onSelectedChange = selection?.onSelectedChange;
  const photoHeight = fillCell ? "h-outfit-slot-photo lg:h-0" : "h-outfit-slot-photo";
  const hidden = visibility?.hidden ?? false;
  // A ring tops the border up when selected, so the slot's content doesn't shift by a pixel.
  const outline = selected ? "border-primary ring-thick ring-inset ring-current" : "";

  return (
    <Box
      className={`flex h-full w-outfit-slot max-w-full flex-col gap-xs border bg-card p-xs text-primary motion-safe:transition-[border-color,box-shadow] ${outline}`}
    >
      <Box
        className={`shrink-0 truncate text-label-l-strong motion-safe:transition-colors ${hidden ? "text-secondary" : "text-primary"}`}
      >
        {title}
      </Box>
      <Box className={`relative ${photoHeight} min-h-outfit-slot-photo w-full flex-auto bg-card`}>
        <CardImage
          src={piece.src}
          fit="contain"
          className={`size-full ${hidden ? "!opacity-hidden-piece" : ""}`}
        />
        {piece.bcStamp && (
          <img
            src={stamp}
            alt=""
            className="absolute right-xs top-xs size-stamp-sm mix-blend-multiply"
          />
        )}
        {onSelectedChange && (
          <CardSelectCover
            label={`Select ${piece.name}`}
            pressed={selected}
            onPressedChange={onSelectedChange}
          />
        )}
      </Box>
      {(onSwap || visibility) && (
        <Box className="flex shrink-0 gap-xs">
          {onSwap && (
            <Button
              label="Swap"
              accessibleLabel={`Swap ${piece.name}`}
              variant="ghost"
              size="sm"
              leadingIcon={ArrowsLeftRightIcon}
              onClick={onSwap}
            />
          )}
          {visibility && (
            <Button
              label={hidden ? "Show" : "Hide"}
              accessibleLabel={`${hidden ? "Show" : "Hide"} ${piece.name}`}
              variant="ghost"
              size="sm"
              leadingIcon={hidden ? EyeIcon : EyeSlashIcon}
              onClick={() => visibility.onHiddenChange(!hidden)}
            />
          )}
        </Box>
      )}
    </Box>
  );
}
