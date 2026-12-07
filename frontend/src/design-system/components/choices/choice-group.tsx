import { Button as BaseButton } from "@base-ui/react/button";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { useId } from "react";
import {
  dotStateClasses,
  radioStateClasses,
} from "@/design-system/components/buttons/radio-classes";
import { Box } from "@/design-system/primitives/box";

// The row carries `group`, so its radio follows the row's hover and checked state. A disabled row
// leaves hover out: no class resets the border color to its default, and group-hover would win
// over a data-[disabled] class.
const rowClasses =
  "group flex min-h-choice-row w-full items-center gap-sm border px-md py-sm text-left data-[checked]:border-primary data-[checked]:bg-surface data-[checked]:ring-medium data-[checked]:ring-inset data-[checked]:ring-current focus-ring motion-safe:transition-[color,background-color,border-color,box-shadow]";

const rowStateClasses = {
  enabled: "cursor-pointer bg-card text-primary hover:border-primary",
  disabled: "bg-disabled text-disabled",
};

const radioClasses =
  "flex size-control shrink-0 items-center justify-center rounded-full border group-data-[checked]:border-medium";

type ChoiceOption<T extends string> = {
  label: string;
  subtitle?: string;
  value: T;
  disabled?: boolean;
};

type ChoiceGroupProps<T extends string> = {
  label?: string;
  /** Names the group for screen readers when no visible `label` does, such as a question above it. */
  accessibleLabel?: string;
  options: ChoiceOption<T>[];
  value: T | null;
  onValueChange: (value: T) => void;
  hideRadio?: boolean;
};

/** A single choice drawn as stacked full-width rows, for short questions like Yes or No. */
export function ChoiceGroup<T extends string>({
  label,
  accessibleLabel,
  options,
  value,
  onValueChange,
  hideRadio = false,
}: ChoiceGroupProps<T>) {
  const labelId = useId();

  return (
    <BaseRadioGroup<T | null>
      value={value}
      onValueChange={(next) => {
        // Base UI types the value as T | null to match `value`, but choosing an
        // option always yields one of the options.
        if (next !== null) {
          onValueChange(next);
        }
      }}
      aria-labelledby={label ? labelId : undefined}
      aria-label={label ? undefined : accessibleLabel}
      className="flex flex-col gap-sm"
    >
      {label && (
        <Box id={labelId} className="text-label-l text-primary">
          {label}
        </Box>
      )}
      {options.map((option) => {
        const state = option.disabled ? "disabled" : "enabled";

        return (
          <Radio.Root
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            className={`${rowClasses} ${rowStateClasses[state]}`}
          >
            <Box className="flex min-w-0 flex-1 flex-col gap-xxs">
              <Box className="text-label-m uppercase">{option.label}</Box>
              {option.subtitle && (
                <Box className="text-body-s text-secondary group-data-[disabled]:text-disabled">
                  {option.subtitle}
                </Box>
              )}
            </Box>
            {!hideRadio && (
              <Box aria-hidden="true" className={`${radioClasses} ${radioStateClasses[state]}`}>
                <Radio.Indicator
                  className={`size-radio-dot rounded-full ${dotStateClasses[state]}`}
                />
              </Box>
            )}
          </Radio.Root>
        );
      })}
    </BaseRadioGroup>
  );
}

type ChoiceButtonOption<T extends string> = {
  label: string;
  subtitle?: string;
  value: T;
};

type ChoiceButtonsProps<T extends string> = {
  /** Names the group for screen readers, such as the question above it. */
  accessibleLabel: string;
  options: ChoiceButtonOption<T>[];
  /** The option just pressed, drawn checked while the screen moves on. */
  chosen: T | null;
  onChoose: (value: T) => void;
};

/** ChoiceGroup's rows as buttons, for a question where answering moves the flow on. Each row is one
 * press, so arrow keys, screen readers, and pointers all answer the same way. */
export function ChoiceButtons<T extends string>({
  accessibleLabel,
  options,
  chosen,
  onChoose,
}: ChoiceButtonsProps<T>) {
  return (
    <Box role="group" aria-label={accessibleLabel} className="flex flex-col gap-sm">
      {options.map((option) => (
        <BaseButton
          key={option.value}
          type="button"
          onClick={() => onChoose(option.value)}
          data-checked={option.value === chosen ? "" : undefined}
          className={`${rowClasses} ${rowStateClasses.enabled}`}
        >
          <Box className="flex min-w-0 flex-1 flex-col gap-xxs">
            <Box className="text-label-m uppercase">{option.label}</Box>
            {option.subtitle && <Box className="text-body-s text-secondary">{option.subtitle}</Box>}
          </Box>
        </BaseButton>
      ))}
    </Box>
  );
}
