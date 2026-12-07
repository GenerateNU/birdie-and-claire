import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { CheckIcon, MinusIcon } from "@phosphor-icons/react";
import { Box } from "@/design-system/primitives/box";
import { joinClasses } from "@/design-system/utils/join-classes";

const iconSize = 14;

// The label carries `group`, so hovering the text lights up the box too. A disabled box leaves
// group-hover out, because group-hover would win over a data-[disabled] class.
const boxClasses = {
  empty: {
    enabled: "border-primary bg-card group-hover:bg-hover",
    disabled: "border-disabled bg-disabled",
  },
  filled: {
    enabled: "border-transparent bg-primary text-inverse group-hover:bg-primary-hover",
    disabled: "border-transparent bg-placeholder text-disabled",
  },
};

const boxBaseClasses = "flex size-control shrink-0 items-center justify-center border";

function boxStateClasses(filled: boolean, disabled: boolean) {
  return boxClasses[filled ? "filled" : "empty"][disabled ? "disabled" : "enabled"];
}

type CheckboxBoxProps = {
  checked: boolean;
  /** Shows a dash instead of a check, for a parent whose children are only partly checked. */
  indeterminate?: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
};

export function CheckboxBox({
  checked,
  indeterminate = false,
  onCheckedChange,
  disabled = false,
}: CheckboxBoxProps) {
  const StateIcon = indeterminate ? MinusIcon : CheckIcon;

  return (
    <BaseCheckbox.Root
      checked={checked}
      indeterminate={indeterminate}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      className={`${boxBaseClasses} focus-ring motion-safe:transition-colors ${boxStateClasses(checked || indeterminate, disabled)}`}
    >
      <BaseCheckbox.Indicator aria-hidden="true" className="flex">
        <StateIcon size={iconSize} />
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
}

/** CheckboxBox's look without its control, for a row that is itself the checkbox, like a menu's
 * checkbox item. Nesting a real checkbox there would put one control inside another. */
export function CheckboxIndicator({ checked }: { checked: boolean }) {
  return (
    <Box
      aria-hidden="true"
      className={`${boxBaseClasses} motion-safe:transition-colors ${boxStateClasses(checked, false)}`}
    >
      {checked && <CheckIcon size={iconSize} />}
    </Box>
  );
}

type CheckboxProps = CheckboxBoxProps & {
  label: string;
  className?: string;
};

export function Checkbox({ label, className, ...boxProps }: CheckboxProps) {
  const labelClasses = boxProps.disabled
    ? "group inline-flex items-center gap-xs text-body-m text-disabled"
    : "group inline-flex items-center gap-xs text-body-m text-primary";

  return (
    <label className={joinClasses(labelClasses, className)}>
      <CheckboxBox {...boxProps} />
      {label}
    </label>
  );
}
