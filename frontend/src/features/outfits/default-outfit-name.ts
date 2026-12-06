import { zCreateOutfitInputBody } from "@/api/generated/zod.gen";

const OUTFIT_NAME_MAX_LENGTH = zCreateOutfitInputBody.shape.name.maxLength ?? Infinity;

export function defaultOutfitName(occasion: string, position: number) {
  const suffix = ` Outfit ${position}`;

  // Only the occasion is cut, so outfits from one long occasion keep distinct names.
  return capitalizeWords(occasion).slice(0, OUTFIT_NAME_MAX_LENGTH - suffix.length) + suffix;
}

// Leaves the rest of each word alone, so a typed "NYC trip" keeps its capitals.
function capitalizeWords(text: string) {
  return text.replace(
    /(^|\s)(\S)/g,
    (_match, space: string, letter: string) => space + letter.toUpperCase(),
  );
}
