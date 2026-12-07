import { Button as BaseButton } from "@base-ui/react/button";
import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import type { Icon } from "@phosphor-icons/react";
import { joinClasses } from "@/design-system/utils/join-classes";

// A disabled chip sets data-disabled, which comes after hover in Tailwind's variant order. The
// disabled and pressed pair is spelled out so it beats data-[pressed] and its hover.
const chipClasses =
  "relative inline-flex touch-target items-center gap-xxs bg-placeholder text-body-s text-primary hover:bg-pressed data-[pressed]:bg-primary data-[pressed]:text-inverse data-[pressed]:hover:bg-primary data-[disabled]:bg-disabled data-[disabled]:text-disabled data-[disabled]:data-[pressed]:bg-placeholder data-[disabled]:data-[pressed]:text-disabled focus-ring motion-safe:transition-colors";

const sizes = {
  md: { classes: "h-xl px-sm", iconSize: 14 },
  sm: { classes: "h-lg px-xs", iconSize: 12 },
} as const;

type ChipProps = {
  label: string;
  selected: boolean;
  onSelectedChange: (selected: boolean) => void;
  size?: keyof typeof sizes;
  leadingIcon?: Icon;
  /** Decorative, such as the × on a removable chip. The chip itself is the one button. */
  trailingIcon?: Icon;
  disabled?: boolean;
  className?: string;
};

/** A square toggle for filters, tags, and quick choices. */
export function Chip({
  label,
  selected,
  onSelectedChange,
  size = "md",
  leadingIcon: LeadingIcon,
  trailingIcon: TrailingIcon,
  disabled = false,
  className,
}: ChipProps) {
  const { classes, iconSize } = sizes[size];

  return (
    <BaseToggle
      pressed={selected}
      onPressedChange={onSelectedChange}
      disabled={disabled}
      className={joinClasses(`${chipClasses} ${classes}`, className)}
    >
      {LeadingIcon && <LeadingIcon size={iconSize} aria-hidden="true" />}
      {label}
      {TrailingIcon && <TrailingIcon size={iconSize} aria-hidden="true" />}
    </BaseToggle>
  );
}

type ChipButtonProps = {
  label: string;
  /** Says what pressing it does, like "Remove Work", when the label alone doesn't. */
  accessibleLabel?: string;
  onClick: () => void;
  /** Draws it in the chosen chip colors, like a tag already added. */
  selected?: boolean;
  size?: keyof typeof sizes;
  leadingIcon?: Icon;
  /** Decorative, such as the × on a removable tag. */
  trailingIcon?: Icon;
  disabled?: boolean;
};

/** A chip that does something once, like removing a tag or opening a field, rather than staying
 * on or off. Screen readers hear a button, not a toggle. */
export function ChipButton({
  label,
  accessibleLabel,
  onClick,
  selected = false,
  size = "md",
  leadingIcon: LeadingIcon,
  trailingIcon: TrailingIcon,
  disabled = false,
}: ChipButtonProps) {
  const { classes, iconSize } = sizes[size];

  return (
    <BaseButton
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={accessibleLabel}
      // The chip classes style data-pressed, which a toggle sets, so a chosen-looking button sets it
      // itself.
      data-pressed={selected ? "" : undefined}
      className={`${chipClasses} ${classes}`}
    >
      {LeadingIcon && <LeadingIcon size={iconSize} aria-hidden="true" />}
      {label}
      {TrailingIcon && <TrailingIcon size={iconSize} aria-hidden="true" />}
    </BaseButton>
  );
}
