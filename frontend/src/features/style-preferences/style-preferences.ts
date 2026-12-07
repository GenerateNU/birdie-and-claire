import type { StylePreferences } from "@/api/generated/types.gen";
import bootsImage from "@/design-system/assets/style-preferences/boots.png";
import casualImage from "@/design-system/assets/style-preferences/casual.png";
import chicAvantGardeImage from "@/design-system/assets/style-preferences/chic-avant-garde.png";
import colorfulElectricImage from "@/design-system/assets/style-preferences/colorful-electric.png";
import dressImage from "@/design-system/assets/style-preferences/dress.png";
import flatsImage from "@/design-system/assets/style-preferences/flats.png";
import heelsImage from "@/design-system/assets/style-preferences/heels.png";
import highImage from "@/design-system/assets/style-preferences/high.png";
import jumpsuitImage from "@/design-system/assets/style-preferences/jumpsuit.png";
import lowImage from "@/design-system/assets/style-preferences/low.png";
import modestImage from "@/design-system/assets/style-preferences/modest.png";
import pantsImage from "@/design-system/assets/style-preferences/pants.png";
import professionalImage from "@/design-system/assets/style-preferences/professional.png";
import sandalsImage from "@/design-system/assets/style-preferences/sandals.png";
import shortsImage from "@/design-system/assets/style-preferences/shorts.png";
import skirtImage from "@/design-system/assets/style-preferences/skirt.png";
import sneakersImage from "@/design-system/assets/style-preferences/sneakers.png";

/** A field the shopper answers by picking options. include_one_pieces comes from the bottoms picks. */
export type PreferenceField = Exclude<keyof StylePreferences, "include_one_pieces">;

const onePieceValues = ["dress", "jumpsuit"] as const;

type OnePieceValue = (typeof onePieceValues)[number];

type BottomsValue = StylePreferences["bottoms"][number];

/** The picks while the shopper edits them. Dress and Jumpsuit are bottoms cards, but the API keeps
 * them as include_one_pieces. */
export type PreferenceDraft = Omit<StylePreferences, "include_one_pieces" | "bottoms"> & {
  bottoms: (BottomsValue | OnePieceValue)[];
};

/** Any option of any field. A field only offers its own, through `questions`. */
export type PreferenceValue = PreferenceDraft[PreferenceField][number];

type FitField = Exclude<PreferenceField, "style">;

export const noPreferences: PreferenceDraft = {
  style: [],
  neckline: [],
  bottoms: [],
  shoes: [],
};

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
    prompt: "What resonates with your style best?",
    subtitle: "You may select multiple",
    options: [
      { value: "colorful_electric", image: colorfulElectricImage, label: "Colorful & Electric" },
      { value: "professional", image: professionalImage, label: "Professional" },
      { value: "chic_avant_garde", image: chicAvantGardeImage, label: "Chic & Avant-Garde" },
      { value: "casual", image: casualImage, label: "Casual" },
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
      { value: "dress", image: dressImage, label: "Dress" },
      { value: "skirt", image: skirtImage, label: "Skirt" },
      { value: "shorts", image: shortsImage, label: "Shorts" },
      { value: "jumpsuit", image: jumpsuitImage, label: "Jumpsuit" },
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
  preferences: PreferenceDraft,
  field: PreferenceField,
  value: PreferenceValue,
  pressed: boolean,
): PreferenceDraft {
  return {
    ...preferences,
    [field]: pressed
      ? [...preferences[field], value]
      : preferences[field].filter((picked) => picked !== value),
  };
}

function isOnePiece(value: PreferenceValue): value is OnePieceValue {
  return onePieceValues.some((onePiece) => onePiece === value);
}

/** Saved preferences as picks to edit. include_one_pieces picks both Dress and Jumpsuit. */
export function draftFromPreferences({
  include_one_pieces,
  ...picks
}: StylePreferences): PreferenceDraft {
  return {
    ...picks,
    bottoms: include_one_pieces ? [...picks.bottoms, ...onePieceValues] : picks.bottoms,
  };
}

/** The picks as the API stores them. Dress or Jumpsuit turns include_one_pieces on. */
export function preferencesFromDraft(draft: PreferenceDraft): StylePreferences {
  const bottoms = draft.bottoms.filter((value): value is BottomsValue => !isOnePiece(value));

  return {
    ...draft,
    bottoms,
    // No bottoms picked means no preference, which keeps one-pieces in like a missing profile does.
    include_one_pieces: draft.bottoms.length === 0 || draft.bottoms.some(isOnePiece),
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
