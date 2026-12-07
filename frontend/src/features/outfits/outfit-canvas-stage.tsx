import { useQueries } from "@tanstack/react-query";
import { useRef, type CSSProperties, type MouseEventHandler, type ReactNode } from "react";

import silhouette from "@/design-system/assets/silhouette.png";
import { Box } from "@/design-system";
import { joinClasses } from "@/design-system/utils/join-classes";
import { cutOutGarment, type GarmentBox } from "@/features/outfits/garment-cutout";
import {
  CANVAS_SIZE,
  placeOnCanvas,
  type CanvasSpot,
  type Product,
} from "@/features/outfits/outfit-items";

/** A garment whose cut-out has settled, with where it goes on the canvas. */
export type DrawnGarment = {
  product: Product;
  spot: CanvasSpot;
  garment: GarmentBox;
  /** The photo's height over its width. Null for an uncut photo, whose size isn't read, so its height isn't capped. */
  photoAspect: number | null;
  src: string;
  uncut: boolean;
};

type GarmentImageProps = {
  drawn: DrawnGarment;
};

/** `panel` is the padded gray panel the canvas sits in on a page. `card` fills an outfit card, with no padding. */
export type CanvasVariant = "panel" | "card";

/**
 * On a card the canvas is this fraction of the card's height, centered by the stage, and the stage
 * crops its sides. The `card` entry's `canvasSize` is the only CSS that reads it. cardCropRange
 * assumes it is at most 1: above that the top and bottom are cut too, and it measures only the sides.
 */
const CARD_CANVAS_HEIGHT = 1;

/** The x range of the canvas, in canvas pixels, that shows inside a card. `card` is in any one unit. */
export function cardCropRange(card: { width: number; height: number }) {
  const canvasPixelsPerCardPixel = CANVAS_SIZE.height / (card.height * CARD_CANVAS_HEIGHT);
  const shownWidth = card.width * canvasPixelsPerCardPixel;

  return {
    left: Math.max(0, (CANVAS_SIZE.width - shownWidth) / 2),
    right: Math.min(CANVAS_SIZE.width, (CANVAS_SIZE.width + shownWidth) / 2),
  };
}

type CanvasVariantStyle = {
  /** The panel or the card's image area. */
  stage: string;
  canvas: string;
  canvasSize: CSSProperties;
};

const canvasVariants = {
  panel: {
    stage: "px-canvas-panel-x py-canvas-panel-y",
    canvas: "",
    // Never larger than the Figma, and shrinks to fit whichever of the panel's width or
    // height runs out first.
    canvasSize: {
      width: `min(${CANVAS_SIZE.width / 16}rem, 100cqw, 100cqh * ${CANVAS_SIZE.width} / ${CANVAS_SIZE.height})`,
    },
  },
  card: {
    stage: "rounded-md",
    // shrink-0 keeps the canvas wider than the card, so the stage's overflow-hidden crops its sides.
    canvas: "shrink-0",
    canvasSize: { height: `${CARD_CANVAS_HEIGHT * 100}cqh` },
  },
} satisfies Record<CanvasVariant, CanvasVariantStyle>;

type CanvasStageProps = {
  /** Controls drawn over the panel, placed by the caller with absolute positioning. */
  controls: ReactNode;
  onClick?: MouseEventHandler<HTMLDivElement>;
  variant: CanvasVariant;
  children: ReactNode;
};

// Where the Figma draws silhouette.png, in canvas pixels.
const SILHOUETTE_BOX = { left: 241, top: -6, width: 446, height: 792 };

// For a photo that couldn't be cut out, the garment's box is unknown.
const WHOLE_PHOTO: GarmentBox = { left: 0, top: 0, right: 1, bottom: 1 };

// Percentages of the canvas, so everything on it scales together and keeps the Figma's proportions.
function percentOfWidth(pixels: number): string {
  return `${(pixels / CANVAS_SIZE.width) * 100}%`;
}

function percentOfHeight(pixels: number): string {
  return `${(pixels / CANVAS_SIZE.height) * 100}%`;
}

export function percent(fraction: number): string {
  return `${fraction * 100}%`;
}

/**
 * Puts the garment, not the whole photo, on the spot. translate percentages are of the image's own
 * size, so this works without knowing the photo's height.
 */
export function garmentPlacement({ spot, garment, photoAspect }: DrawnGarment): CSSProperties {
  const garmentWidth = cappedGarmentWidth(spot, garment, photoAspect);
  const photoWidth = garmentWidth / (garment.right - garment.left);
  const anchoredEdge = spot.anchor.edge === "top" ? garment.top : garment.bottom;

  return {
    left: percentOfWidth(spot.centerX - garmentWidth / 2),
    top: percentOfHeight(spot.anchor.y),
    width: percentOfWidth(photoWidth),
    transform: `translate(${-garment.left * 100}%, ${-anchoredEdge * 100}%)`,
    zIndex: spot.layer,
  };
}

/** The spot's garment width, narrowed when the garment would be taller than the spot allows. */
function cappedGarmentWidth(spot: CanvasSpot, garment: GarmentBox, photoAspect: number | null) {
  if (spot.maxGarmentHeight === undefined || photoAspect === null) {
    return spot.garmentWidth;
  }

  const heightPerWidth =
    ((garment.bottom - garment.top) * photoAspect) / (garment.right - garment.left);

  return Math.min(spot.garmentWidth, spot.maxGarmentHeight / heightPerWidth);
}

/**
 * Places the products in the order given and cuts each photo out, leaving out unsettled ones.
 * `hiddenProducts` aren't placed, but their photos are still cut out.
 */
export function useDrawnGarments(
  products: Product[],
  hiddenProducts: Product[] = [],
): DrawnGarment[] {
  const placedItems = placeOnCanvas(products);

  const hiddenPhotoUrls = hiddenProducts.flatMap(({ image_url }) =>
    image_url === null ? [] : [image_url],
  );

  // A failed cut-out that leaves the list refetches when it comes back, blanking its spot until
  // the retry fails. The placed photos come first, so a cut-out's index matches its placed item.
  const photoUrls = [...placedItems.map(({ photoUrl }) => photoUrl), ...hiddenPhotoUrls];

  const cutouts = useQueries({
    queries: photoUrls.map((photoUrl) => ({
      queryKey: ["garment-cutout", photoUrl],
      queryFn: () => cutOutGarment(photoUrl),
      // A cut-out depends only on its photo.
      staleTime: Infinity,
      // One retry covers a network blip. A host that blocks cross-origin reads fails every time.
      retry: 1,
      // A failed cut-out has no data, so a refetch would put it back to pending and blank its spot
      // until the retry fails again. Remounting the page still retries it.
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    })),
  });

  // The last garment drawn in each spot. Spots are constants, so they key the map.
  const lastDrawnBySpot = useRef(new Map<CanvasSpot, DrawnGarment>());
  const drawnGarments: DrawnGarment[] = [];

  for (const [index, { spot, product, photoUrl }] of placedItems.entries()) {
    const cutout = cutouts[index];

    // Drawn once the cut-out settles, so the uncut photo never flashes on the canvas. Until then a
    // swap keeps the spot's last garment, so the spot doesn't go empty while the new one is cut
    // out, and the two crossfade when it's ready.
    if (cutout.isPending) {
      const previous = lastDrawnBySpot.current.get(spot);

      if (previous !== undefined) {
        drawnGarments.push(previous);
      }

      continue;
    }

    drawnGarments.push({
      product,
      spot,
      // Usually the image host blocks cross-origin reads, so the whole photo is the box.
      garment: cutout.isError ? WHOLE_PHOTO : cutout.data.garment,
      photoAspect: cutout.isError ? null : cutout.data.photoAspect,
      src: cutout.isError ? photoUrl : cutout.data.url,
      uncut: cutout.isError,
    });
  }

  lastDrawnBySpot.current = new Map(drawnGarments.map((drawn) => [drawn.spot, drawn]));

  return drawnGarments;
}

export function GarmentImage({ drawn }: GarmentImageProps) {
  return (
    <img
      src={drawn.src}
      alt={drawn.product.title}
      // multiply hides an uncut photo's white background, though the silhouette shows through.
      className={`absolute max-w-none animate-fade-in ${drawn.uncut ? "mix-blend-multiply" : ""}`}
      style={garmentPlacement(drawn)}
    />
  );
}

/** The panel or card, with the silhouette and the garments in a canvas that keeps the Figma's proportions. */
export function CanvasStage({ controls, onClick, variant, children }: CanvasStageProps) {
  const { stage, canvas, canvasSize } = canvasVariants[variant];

  return (
    <Box
      onClick={onClick}
      // The editing canvas takes focus after a garment is removed, so it can be focused but isn't a stop.
      data-editing-canvas={variant === "panel" && onClick !== undefined ? true : undefined}
      tabIndex={variant === "panel" && onClick !== undefined ? -1 : undefined}
      className={joinClasses(
        "relative isolate flex h-full items-center justify-center overflow-hidden bg-surface outline-none [container-type:size]",
        stage,
      )}
    >
      {/* The canvas, centered. isolate keeps the garments' z-indexes inside it, so
          controls drawn after it always land on top. */}
      <Box
        className={joinClasses("relative isolate", canvas)}
        style={{ aspectRatio: `${CANVAS_SIZE.width} / ${CANVAS_SIZE.height}`, ...canvasSize }}
      >
        <img
          src={silhouette}
          alt=""
          className="absolute object-cover opacity-silhouette"
          style={{
            left: percentOfWidth(SILHOUETTE_BOX.left),
            top: percentOfHeight(SILHOUETTE_BOX.top),
            width: percentOfWidth(SILHOUETTE_BOX.width),
            height: percentOfHeight(SILHOUETTE_BOX.height),
          }}
        />
        {children}
      </Box>
      {controls}
    </Box>
  );
}
