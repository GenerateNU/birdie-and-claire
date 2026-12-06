import { zCreateOutfitInputBody } from "@/api/generated/zod.gen";

const OUTFIT_NAME_MAX_LENGTH = zCreateOutfitInputBody.shape.name.maxLength ?? undefined;

/**
 * The name a recommended outfit is saved under, such as "Baby Shower Outfit 1". Each word's first
 * letter is capitalized and the rest is left alone, so a typed "NYC trip" keeps its capitals. Cut to
 * the API's outfit name limit, so a long occasion is cut off.
 */
export function defaultOutfitName(occasion: string, position: number) {
  return `${occasion} outfit ${position}`
    .replace(/(^|\s)(\S)/g, (_match, space: string, letter: string) => space + letter.toUpperCase())
    .slice(0, OUTFIT_NAME_MAX_LENGTH);
}
