import type { ProductResponse } from "@/api/generated/types.gen";

export type Product = Pick<
  ProductResponse,
  "id" | "title" | "handle" | "slot" | "source" | "image_url" | "secondary_type"
>;

/**
 * The outfit canvas's size in pixels, from the Figma's Builder Space frame:
 * https://www.figma.com/design/oPKUetZyR06nTL9jjhj2Yy/%F0%9F%8E%A8-Birdie-and-Claire-Design?node-id=5229-1720
 * Spot positions are relative to it. On the page the canvas sits centered in a gray panel that can
 * be larger.
 */
export const CANVAS_SIZE = { width: 912, height: 808 };

/**
 * Where a garment goes on the canvas, in canvas pixels. The garment is scaled to garmentWidth,
 * centered on centerX, and its top or bottom edge lands on anchor.y. Its height follows the photo.
 */
export type CanvasSpot = {
  centerX: number;
  anchor: { edge: "top" | "bottom"; y: number };
  garmentWidth: number;
  /** Stacking order, following the Figma's. Higher draws on top. */
  layer: number;
};

export type ProductSlot = ProductResponse["slot"];

type SecondaryType = NonNullable<ProductResponse["secondary_type"]>;

/** A top draws over a top at a lower depth, and a null type is depth 0. */
export const TOP_DEPTHS: Partial<Record<SecondaryType, 1 | 2 | 3>> = {
  cardigan: 1,
  sweater: 1,
  vest: 1,
  blazer: 2,
  jacket: 2,
  // Provisional: whether a poncho layers like a jacket is Robiya's call.
  poncho: 2,
  coat: 3,
};

type JacketType = Extract<SecondaryType, "blazer" | "jacket" | "coat" | "poncho">;

/** Tops worn as outerwear, which go on the Jacket card. Every other top goes on the Top card. */
export const JACKET_TYPES: ReadonlySet<JacketType> = new Set<JacketType>([
  "blazer",
  "jacket",
  "coat",
  "poncho",
]);

/** One-pieces worn over a top, so adding one keeps every top. */
export const OVERLAY_DRESS_TYPES: ReadonlySet<Product["secondary_type"]> = new Set([
  "pinafore",
  "slip_dress",
  "overalls",
]);

/** A card in the editor's slot panel. The database has no jacket slot: a jacket is a top with a jacket type. */
export type OutfitCard = ProductSlot | "jacket";

export function cardFor(product: Product): OutfitCard {
  // Widened so a type outside the set, or null, can be looked up.
  const jacketTypes: ReadonlySet<Product["secondary_type"]> = JACKET_TYPES;

  return product.slot === "top" && jacketTypes.has(product.secondary_type)
    ? "jacket"
    : product.slot;
}

/** The slot and secondary type filter a card's picker asks the API for. */
type CardFilter = {
  slot: ProductSlot;
  secondary_type?: JacketType[];
  exclude_secondary_type?: JacketType[];
};

export function cardFilter(card: OutfitCard): CardFilter {
  switch (card) {
    case "jacket":
      return { slot: "top", secondary_type: [...JACKET_TYPES] };

    // Excludes jackets rather than asking for untyped tops, so sweaters and unlabeled tops stay in.
    case "top":
      return { slot: "top", exclude_secondary_type: [...JACKET_TYPES] };

    default:
      return { slot: card };
  }
}

/** The editor's slot cards, in the Figma's two-column order. */
export const SLOT_ORDER: OutfitCard[] = [
  "jacket",
  "top",
  "bottom",
  "shoe",
  "accessory",
  "one_piece",
];

export const SLOT_NAMES: Record<OutfitCard, { title: string; plural: string }> = {
  jacket: { title: "Jacket", plural: "jackets" },
  top: { title: "Top", plural: "tops" },
  bottom: { title: "Bottoms", plural: "bottoms" },
  shoe: { title: "Shoes", plural: "shoes" },
  accessory: { title: "Accessory", plural: "accessories" },
  one_piece: { title: "Dress", plural: "dresses" },
};

// Measured from silhouette.png as drawn on the canvas: centered on x 466, head y 46-150 and about
// 95px wide, shoulders at y 171, hips at y 408-436, feet at y 743. Robiya may tune these.
const TOP: CanvasSpot = {
  centerX: 466,
  anchor: { edge: "top", y: 146 },
  garmentWidth: 196,
  layer: 4,
};

// Not in the Figma yet. Between a plain top and a jacket.
const TOP_DEPTH_1: CanvasSpot = {
  centerX: 466,
  anchor: { edge: "top", y: 146 },
  garmentWidth: 214,
  layer: 6,
};

// The houndstooth jacket over the button-up in the Figma's Builder Space frame.
const TOP_DEPTH_2: CanvasSpot = {
  centerX: 464,
  anchor: { edge: "top", y: 146 },
  garmentWidth: 232,
  layer: 7,
};

// Not in the Figma yet. Wider than a jacket, with the collar a little higher.
const TOP_DEPTH_3: CanvasSpot = {
  centerX: 466,
  anchor: { edge: "top", y: 140 },
  garmentWidth: 250,
  layer: 8,
};

// Indexed by depth.
const TOP_ON_BODY: CanvasSpot[] = [TOP, TOP_DEPTH_1, TOP_DEPTH_2, TOP_DEPTH_3];

// Left of the body, for a second top at the same depth.
const TOP_BESIDE: CanvasSpot = {
  centerX: 236,
  anchor: { edge: "top", y: 47 },
  garmentWidth: 190,
  layer: 9,
};

// The waistband starts above the top's hem, so the top covers it.
const BOTTOM: CanvasSpot = {
  centerX: 466,
  anchor: { edge: "top", y: 345 },
  garmentWidth: 118,
  layer: 2,
};

// Not in the Figma yet, so it takes the top's neckline and width. Below the top, so a jacket worn
// over a dress covers it.
const ONE_PIECE: CanvasSpot = {
  centerX: 466,
  anchor: { edge: "top", y: 146 },
  garmentWidth: 196,
  layer: 3,
};

// Where ONE_PIECE is, above a plain top and below a top with a type.
const OVERLAY_ONE_PIECE: CanvasSpot = { ...ONE_PIECE, layer: 5 };

const SHOE: CanvasSpot = {
  centerX: 464,
  anchor: { edge: "bottom", y: 748 },
  garmentWidth: 80,
  layer: 3,
};

// For accessories with no spot of their own, a column right of the body.
const ACCESSORIES: CanvasSpot[] = [60, 300, 540].map((y) => ({
  centerX: 696,
  anchor: { edge: "top", y },
  garmentWidth: 110,
  layer: 1,
}));

// Accessories worn on the body draw over every garment, like the Figma's belt over the jacket.
const WORN_ACCESSORY_LAYER = 10;

// The beret, belt, and purse are from the Figma's Builder Space frame. The scarf and necklace are
// not in the Figma yet: the scarf wraps the neck and the necklace hangs below the collar.
const ACCESSORY_SPOTS: Partial<Record<SecondaryType, CanvasSpot>> = {
  hat: {
    centerX: 461,
    anchor: { edge: "top", y: 19 },
    garmentWidth: 74,
    layer: WORN_ACCESSORY_LAYER,
  },
  belt: {
    centerX: 544,
    anchor: { edge: "top", y: 397 },
    garmentWidth: 117,
    layer: WORN_ACCESSORY_LAYER,
  },
  bag: {
    centerX: 330,
    anchor: { edge: "top", y: 381 },
    garmentWidth: 94,
    layer: WORN_ACCESSORY_LAYER,
  },
  scarf: {
    centerX: 466,
    anchor: { edge: "top", y: 140 },
    garmentWidth: 120,
    layer: WORN_ACCESSORY_LAYER,
  },
  necklace: {
    centerX: 466,
    anchor: { edge: "top", y: 158 },
    garmentWidth: 64,
    layer: WORN_ACCESSORY_LAYER,
  },
};

/** The spots a product can take, in the order it tries them. */
function spotsFor(product: Product): CanvasSpot[] {
  switch (product.slot) {
    case "top": {
      const depth = product.secondary_type === null ? 0 : (TOP_DEPTHS[product.secondary_type] ?? 0);

      return [TOP_ON_BODY[depth], TOP_BESIDE];
    }

    case "accessory": {
      const ownSpot =
        product.secondary_type === null ? undefined : ACCESSORY_SPOTS[product.secondary_type];

      return ownSpot === undefined ? ACCESSORIES : [ownSpot, ...ACCESSORIES];
    }

    case "one_piece":
      return OVERLAY_DRESS_TYPES.has(product.secondary_type) ? [OVERLAY_ONE_PIECE] : [ONE_PIECE];

    case "bottom":
      return [BOTTOM];

    case "shoe":
      return [SHOE];
  }
}

/** Gives each product with a photo the first free spot its slot and type allow, in list order. */
export function placeOnCanvas(
  products: Product[],
): { product: Product; photoUrl: string; spot: CanvasSpot }[] {
  const takenSpots = new Set<CanvasSpot>();
  const placements = [];

  for (const product of products) {
    if (product.image_url === null) {
      continue;
    }

    // Of two products that want one spot, the earlier wins and the later takes its next spot.
    const spot = spotsFor(product).find((candidate) => !takenSpots.has(candidate));

    if (spot === undefined) {
      continue;
    }

    takenSpots.add(spot);
    placements.push({ product, photoUrl: product.image_url, spot });
  }

  return placements;
}
