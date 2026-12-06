import type { StylePreferences } from "@/api/generated/types.gen";
import bootsImage from "@/design-system/assets/style-preferences/boots.png";
import chicAvantGardeImage from "@/design-system/assets/style-preferences/chic-avant-garde.jpg";
import colorfulEclecticImage from "@/design-system/assets/style-preferences/colorful-eclectic.jpg";
import comfortableRelaxedImage from "@/design-system/assets/style-preferences/comfortable-relaxed.jpg";
import flatsImage from "@/design-system/assets/style-preferences/flats.png";
import heelsImage from "@/design-system/assets/style-preferences/heels.png";
import highImage from "@/design-system/assets/style-preferences/high.png";
import lowImage from "@/design-system/assets/style-preferences/low.png";
import modestImage from "@/design-system/assets/style-preferences/modest.png";
import pantsImage from "@/design-system/assets/style-preferences/pants.png";
import sandalsImage from "@/design-system/assets/style-preferences/sandals.png";
import shortsImage from "@/design-system/assets/style-preferences/shorts.png";
import skirtImage from "@/design-system/assets/style-preferences/skirt.png";
import sneakersImage from "@/design-system/assets/style-preferences/sneakers.png";
import timelessSophisticatedImage from "@/design-system/assets/style-preferences/timeless-sophisticated.jpg";

/** A field the shopper answers by picking options. include_one_pieces is a yes or no instead. */
export type PreferenceField = Exclude<keyof StylePreferences, "include_one_pieces">;

/** Any option of any field. A field only offers its own, through `questions`. */
export type PreferenceValue = StylePreferences[PreferenceField][number];

type FitField = Exclude<PreferenceField, "style">;

export const noPreferences: StylePreferences = {
  style: [],
  neckline: [],
  bottoms: [],
  shoes: [],
  include_one_pieces: true,
};

export const includeOnePiecesLabel = "Include dresses and jumpsuits";

type Question = {
  readonly name: string;
  readonly prompt: string;
  readonly subtitle?: string;
  readonly options: readonly {
    readonly value: PreferenceValue;
    readonly label: string;
    readonly image: string;
    readonly description?: string;
  }[];
};

export const questions: Readonly<Record<PreferenceField, Question>> = {
  style: {
    name: "Style",
    prompt: "What describes your style best?",
    subtitle: "You may select multiple",
    options: [
      { value: "chic_avant_garde", image: chicAvantGardeImage, label: "Chic & avant-garde" },
      {
        value: "timeless_sophisticated",
        image: timelessSophisticatedImage,
        label: "Timeless & sophisticated",
      },
      { value: "colorful_eclectic", image: colorfulEclecticImage, label: "Colorful & eclectic" },
      {
        value: "comfortable_relaxed",
        image: comfortableRelaxedImage,
        label: "Comfortable & relaxed",
      },
    ],
  },
  neckline: {
    name: "Neckline",
    prompt: "Pick the necklines you love",
    subtitle: "Which necklines make you feel most like yourself?",
    options: [
      {
        value: "high",
        image: highImage,
        label: "High",
        description: "Close to the neck, like a turtleneck or mock neck",
      },
      {
        value: "modest",
        image: modestImage,
        label: "Modest",
        description: "A shallow V with a collar, like a polo",
      },
      {
        value: "low",
        image: lowImage,
        label: "Low",
        description: "Dips lower, like a deep V or scoop",
      },
    ],
  },
  bottoms: {
    name: "Bottoms",
    prompt: "Now for the bottom half",
    subtitle: "Which bottoms live in your closet rotation?",
    options: [
      { value: "pants", image: pantsImage, label: "Pants" },
      { value: "skirt", image: skirtImage, label: "Skirt" },
      { value: "shorts", image: shortsImage, label: "Shorts" },
    ],
  },
  shoes: {
    name: "Shoes",
    prompt: "Last stop, your feet!",
    subtitle: "What are you happiest walking in?",
    options: [
      { value: "sneakers", image: sneakersImage, label: "Sneakers" },
      { value: "boots", image: bootsImage, label: "Boots" },
      { value: "sandals", image: sandalsImage, label: "Sandals" },
      { value: "heels", image: heelsImage, label: "Heels" },
      { value: "flats", image: flatsImage, label: "Flats" },
    ],
  },
};

export const fitFields: readonly FitField[] = ["neckline", "bottoms", "shoes"];

export const preferenceFields: readonly PreferenceField[] = ["style", ...fitFields];

export function togglePreference(
  preferences: StylePreferences,
  field: PreferenceField,
  value: PreferenceValue,
  pressed: boolean,
): StylePreferences {
  return {
    ...preferences,
    [field]: pressed
      ? [...preferences[field], value]
      : preferences[field].filter((picked) => picked !== value),
  };
}

/** Whether two answers pick the same options, in any order. */
export function samePreferences(a: StylePreferences, b: StylePreferences): boolean {
  if (a.include_one_pieces !== b.include_one_pieces) {
    return false;
  }

  return preferenceFields.every((field) => {
    const picked: readonly PreferenceValue[] = a[field];

    return picked.length === b[field].length && b[field].every((value) => picked.includes(value));
  });
}
