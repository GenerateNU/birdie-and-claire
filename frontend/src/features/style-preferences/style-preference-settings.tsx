import { ArrowRightIcon } from "@phosphor-icons/react";
import { Fragment } from "react";

import { Box, Button, Divider, ImageOptionCard } from "@/design-system";
import {
  preferenceFields,
  questions,
  type PreferenceDraft,
  type PreferenceField,
  type PreferenceValue,
} from "@/features/style-preferences/style-preferences";

type CategoryWording = {
  readonly title: string;
  /** Names the field in the unsaved changes dialog, as in "your Neckline selections". */
  readonly noun: string;
  readonly instruction: string;
};

/** How Settings names each preference field. */
export const categoryWording: Readonly<Record<PreferenceField, CategoryWording>> = {
  style: { title: "Style", noun: "Style", instruction: "Select all the styles that describe you." },
  neckline: {
    title: "Necklines",
    noun: "Neckline",
    instruction: "Select all the necklines you like to wear.",
  },
  bottoms: {
    title: "Bottoms",
    noun: "Bottom",
    instruction: "Select all the bottoms you like to wear.",
  },
  shoes: { title: "Shoes", noun: "Shoe", instruction: "Select all the shoes you like to wear." },
};

type PreferenceCategoriesProps = {
  picks: PreferenceDraft;
  onEdit: (field: PreferenceField) => void;
};

/** Each preference field with what's picked for it, and a button that opens its options. */
export function PreferenceCategories({ picks, onEdit }: PreferenceCategoriesProps) {
  return (
    <>
      <Box className="text-body-l text-secondary">
        Tell us what you like to wear. We use this to suggest outfits and pieces for you. You can
        change it any time.
      </Box>
      {/* One grid for every row, so each row's button is as wide as the widest. */}
      <Box className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-md gap-y-lg">
        {preferenceFields.map((field, index) => (
          <Fragment key={field}>
            {index > 0 && <Divider className="col-span-full" />}
            <CategoryRow field={field} picks={picks[field]} onEdit={() => onEdit(field)} />
          </Fragment>
        ))}
      </Box>
    </>
  );
}

type CategoryRowProps = {
  field: PreferenceField;
  picks: readonly PreferenceValue[];
  onEdit: () => void;
};

function CategoryRow({ field, picks, onEdit }: CategoryRowProps) {
  const { title } = categoryWording[field];
  const picked = questions[field].options.filter((option) => picks.includes(option.value));

  return (
    <Box className="col-span-full grid grid-cols-subgrid items-center gap-y-md">
      <Box className="flex flex-col gap-xxs">
        <Box className="text-heading-s">{title}</Box>
        <Box className="text-body-s text-secondary">
          {picked.length === 0 ? "Nothing selected yet" : `${picked.length} selected`}
        </Box>
      </Box>
      <Button
        label={`${picked.length === 0 ? "Add" : "Edit"} ${title.toLowerCase()}`}
        variant="secondary"
        size="sm"
        trailingIcon={ArrowRightIcon}
        onClick={onEdit}
      />
      {picked.length > 0 && (
        <ul className="col-span-full flex flex-wrap gap-xs">
          {picked.map((option) => (
            <li
              key={option.value}
              className="flex h-lg items-center bg-placeholder px-xs text-body-s"
            >
              {option.label}
            </li>
          ))}
        </ul>
      )}
    </Box>
  );
}

type PreferenceOptionsProps = {
  field: PreferenceField;
  picks: readonly PreferenceValue[];
  onPickedChange: (value: PreferenceValue, picked: boolean) => void;
  disabled: boolean;
};

/** Every option of one preference field, to pick as many as the shopper likes. */
export function PreferenceOptions({
  field,
  picks,
  onPickedChange,
  disabled,
}: PreferenceOptionsProps) {
  return (
    <>
      <Box className="text-body-l text-secondary">{categoryWording[field].instruction}</Box>
      <Box className="flex flex-wrap gap-md">
        {questions[field].options.map((option) => (
          <ImageOptionCard
            key={option.value}
            label={option.label}
            src={option.image}
            pressed={picks.includes(option.value)}
            onPressedChange={(picked) => onPickedChange(option.value, picked)}
            size="xs"
            selection="multi"
            fit={field === "style" ? "cover" : "contain"}
            framed
            disabled={disabled}
          />
        ))}
      </Box>
    </>
  );
}
