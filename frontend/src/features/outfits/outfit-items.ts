import type { ListBirdieAndClaireProductsData, ProductResponse } from "@/api/generated/types.gen";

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
  /** garmentWidth is the width of the garment's top edge, not of its widest point. */
  widthAtTopEdge?: boolean;
  /** A garment taller than this at garmentWidth is drawn narrower, so it stops at this height. */
  maxGarmentHeight?: number;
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

/** A secondary type the API can filter a top slot list on. */
type TopSecondaryType = NonNullable<
  ListBirdieAndClaireProductsData["query"]["secondary_type"]
>[number];

/** Tops worn as outerwear. The Jacket card holds them and the Top card holds every other top. The
 * backend's JacketSecondaryTypes lists the same types. */
export const JACKET_TYPES = [
  "blazer",
  "jacket",
  "coat",
  "poncho",
] as const satisfies readonly TopSecondaryType[];

/** One-pieces worn over a top, so adding one keeps every top. The backend's
 * OverlayOnePieceSecondaryTypes lists the same types. */
export const OVERLAY_DRESS_TYPES: ReadonlySet<Product["secondary_type"]> = new Set([
  "pinafore",
  "slip_dress",
  "overalls",
]);

/** Whether two products can't share an outfit, so adding either one clears the other. The recommend
 * endpoint rejects the same clashes in its included products. */
export function clashes(added: Product, existing: Product) {
  if (added.slot === "one_piece") {
    return clashesWithOnePiece(added, existing);
  }

  return existing.slot === "one_piece" && clashesWithOnePiece(existing, added);
}

// A one-piece clears bottoms and one-pieces, and a regular dress (null) also clears plain tops.
function clashesWithOnePiece(onePiece: Product, other: Product) {
  if (other.slot === "bottom" || other.slot === "one_piece") {
    return true;
  }

  return isPlainTop(other) && !OVERLAY_DRESS_TYPES.has(onePiece.secondary_type);
}

/** A tank is a plain top, typed only so the canvas draws it narrower. The backend's isPlainTop
 * in included_products.go matches. */
function isPlainTop(product: Product) {
  return (
    product.slot === "top" && (product.secondary_type === null || product.secondary_type === "tank")
  );
}

/** Which of a slot's products a card holds: all of them, only these types, or every type but these. */
type CardSecondaryTypes =
  | { include: readonly TopSecondaryType[] }
  | { exclude: readonly TopSecondaryType[] }
  | null;

type OutfitCardDefinition = {
  id: string;
  slot: ProductSlot;
  title: string;
  plural: string;
  secondaryTypes: CardSecondaryTypes;
};

/**
 * The editor's cards, in the Figma's two-column order. The database has no jacket slot: the Jacket
 * card holds tops with a jacket type.
 */
export const OUTFIT_CARDS = [
  {
    id: "jacket",
    slot: "top",
    title: "Jacket",
    plural: "jackets",
    secondaryTypes: { include: JACKET_TYPES },
  },
  // A null secondary type lands on Top: a plain top, or one not labeled yet.
  {
    id: "top",
    slot: "top",
    title: "Top",
    plural: "tops",
    secondaryTypes: { exclude: JACKET_TYPES },
  },
  { id: "bottom", slot: "bottom", title: "Bottoms", plural: "bottoms", secondaryTypes: null },
  { id: "shoe", slot: "shoe", title: "Shoes", plural: "shoes", secondaryTypes: null },
  {
    id: "accessory",
    slot: "accessory",
    title: "Accessory",
    plural: "accessories",
    secondaryTypes: null,
  },
  { id: "one_piece", slot: "one_piece", title: "Dress", plural: "dresses", secondaryTypes: null },
] as const satisfies readonly OutfitCardDefinition[];

export type OutfitCard = (typeof OUTFIT_CARDS)[number]["id"];

export const CARDS_TAKING_SEVERAL: readonly OutfitCard[] = ["accessory"];

/** The most pieces a card in CARDS_TAKING_SEVERAL holds. Three accessories with no spot of their own
 * fill the canvas's side column, so at three every accessory still gets drawn. */
export const MAX_PIECES_ON_CARD = 3;

export function outfitCard(card: OutfitCard) {
  const definition = OUTFIT_CARDS.find((candidate) => candidate.id === card);

  if (definition === undefined) {
    throw new Error(`outfit card ${card} is not in OUTFIT_CARDS`);
  }

  return definition;
}

function cardHolds(card: OutfitCardDefinition, product: Product): boolean {
  if (card.slot !== product.slot) {
    return false;
  }

  const { secondaryTypes } = card;

  if (secondaryTypes === null) {
    return true;
  }

  if ("include" in secondaryTypes) {
    return secondaryTypes.include.some((type) => type === product.secondary_type);
  }

  return !secondaryTypes.exclude.some((type) => type === product.secondary_type);
}

export function cardFor(product: Product): OutfitCard {
  const card = OUTFIT_CARDS.find((candidate) => cardHolds(candidate, product));

  // Unreachable while every slot has a card that holds all its types, which a test pins.
  if (card === undefined) {
    throw new Error(`no outfit card holds product ${product.id}`);
  }

  return card.id;
}

/** The slot and secondary type filter a card's picker asks the API for. */
type CardFilter = {
  slot: ProductSlot;
  secondary_type?: TopSecondaryType[];
  exclude_secondary_type?: TopSecondaryType[];
};

export function cardFilter(card: OutfitCard): CardFilter {
  const { slot, secondaryTypes } = outfitCard(card);

  if (secondaryTypes === null) {
    return { slot };
  }

  if ("include" in secondaryTypes) {
    return { slot, secondary_type: [...secondaryTypes.include] };
  }

  return { slot, exclude_secondary_type: [...secondaryTypes.exclude] };
}

// Measured from the body silhouette the canvas used to draw behind the garments: centered on x 466,
// head y 46-150 and about 95px wide, shoulders at y 171, hips at y 408-436, feet at y 743. Robiya
// may tune these.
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

// The waistband starts above the top's hem, so the top covers it. A bottom is sized by its waistband,
// since flared legs make shorts wider without making them bigger. The height cap was set by eye on
// the basics, not measured.
const BOTTOM: CanvasSpot = {
  centerX: 466,
  anchor: { edge: "top", y: 345 },
  garmentWidth: 118,
  widthAtTopEdge: true,
  // Ends a full-length bottom at y 645, above the top of most shoes.
  maxGarmentHeight: 300,
  layer: 2,
};

// Not in the Figma yet, so it takes the top's neckline and width. Below the top, so a jacket worn
// over a dress covers it.
const ONE_PIECE: CanvasSpot = {
  centerX: 466,
  anchor: { edge: "top", y: 146 },
  garmentWidth: 196,
  // From the neckline to y 692, so a long, narrow one-piece like a jumpsuit stops above the shoes'
  // soles at y 720.
  maxGarmentHeight: 546,
  layer: 3,
};

// Where ONE_PIECE is, above a plain top and below a top with a type.
const OVERLAY_ONE_PIECE: CanvasSpot = { ...ONE_PIECE, layer: 5 };

// Above the canvas's bottom edge, so the gap under a full-length bottom stays small.
const SHOE: CanvasSpot = {
  centerX: 464,
  anchor: { edge: "bottom", y: 720 },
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

// A tank has no sleeves, so its whole width is the torso, and at a sleeved top's width its torso
// comes out about 1.5 times a tee's. On the store's four tanks, this scale makes it a tee's again.
const TANK_WIDTH_SCALE = 0.71;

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

    // The narrower copy is drawn, but the shared spot is the one taken, so a tee can't land on it too.
    const drawnSpot =
      product.secondary_type === "tank"
        ? { ...spot, garmentWidth: spot.garmentWidth * TANK_WIDTH_SCALE }
        : spot;

    placements.push({ product, photoUrl: product.image_url, spot: drawnSpot });
  }

  return placements;
}
