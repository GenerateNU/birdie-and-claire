import type { ReactElement } from "react";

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

// Large is the results screen's grid.
const sizes = {
  md: { card: "w-outfit", image: "h-outfit" },
  lg: { card: "w-outfit-lg", image: "h-outfit-lg" },
} as const;

type OutfitCardProps = {
  title: string;
  size?: keyof typeof sizes;
  /** Off draws the image alone. The title still names the card for screen readers. */
  showFooter?: boolean;
  /** The pieces in the outfit, cut off after two lines. */
  pieces?: string;
  /** The outfit as one image, or null for none. Not drawn when `image` is set. */
  src: string | null;
  /**
   * An element to draw instead of `src`, such as the outfit canvas, or null for none. Write a
   * conditional as `cond ? <X /> : null`, since `cond && <X />` is a type error. Screen readers skip
   * it, because the title names the card.
   */
  image: ReactElement | null;
} & (
  | ({ mode: "browse"; onOpen: () => void } & (
      | { showFooter?: true; menu?: MenuProps }
      // The menu sits in the footer, so a card without one can't take it.
      | { showFooter: false; menu?: never }
    ))
  /** `single` picks one outfit and shows only the selected outline; `multi` also shows a checkbox. */
  | {
      mode: "single" | "multi";
      selected: boolean;
      onSelectedChange: (selected: boolean) => void;
    }
);

/** One saved or suggested outfit. */
export function OutfitCard(props: OutfitCardProps) {
  const { title, pieces, src, image, size = "md", showFooter = true } = props;
  const selected = props.mode !== "browse" && props.selected;

  return (
    <Box
      className={`group relative flex ${sizes[size].card} max-w-full flex-col gap-sm text-primary`}
    >
      <Box className={`relative ${sizes[size].image} w-full shrink-0 bg-surface`}>
        {image !== null ? (
          <Box aria-hidden="true" className="size-full">
            {image}
          </Box>
        ) : (
          <CardImage src={src} fit="contain" className="size-full" />
        )}
        <CardWash />
        {props.mode === "multi" && (
          <CardCheckBox
            checked={props.selected}
            iconSize={14}
            className="left-sm top-sm size-control border"
          />
        )}
      </Box>
      {props.mode === "browse" ? (
        <CardOpenCover label={title} onClick={props.onOpen} />
      ) : (
        <CardSelectCover
          label={title}
          pressed={props.selected}
          onPressedChange={props.onSelectedChange}
        />
      )}
      {showFooter && (
        <CardFooter menu={props.mode === "browse" ? props.menu : undefined} className="gap-xxs">
          <Box className="truncate text-label-l-strong">{title}</Box>
          {pieces && <Box className="line-clamp-2 text-body-s text-secondary">{pieces}</Box>}
        </CardFooter>
      )}
      <CardHoverOutline />
      {selected && <CardSelectedOutline />}
    </Box>
  );
}
