import { Button as BaseButton } from "@base-ui/react/button";
import type { Icon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import type { MouseEventHandler } from "react";
import {
  buttonClasses,
  buttonIconSize,
  type ButtonSize,
  type ButtonVariant,
} from "@/design-system/components/buttons/variant";
import { Spinner } from "@/design-system/components/status/spinner";
import { PressScale } from "@/design-system/tokens/motion";
import { joinClasses } from "@/design-system/utils/join-classes";

type ButtonProps = {
  label: string;
  accessibleLabel?: string;
  leadingIcon?: Icon;
  trailingIcon?: Icon;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** What a screen reader hears while loading, like "Saving…". */
  loadingLabel?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
};

export function Button({
  label,
  accessibleLabel,
  leadingIcon: LeadingIcon,
  trailingIcon: TrailingIcon,
  variant = "primary",
  size = "md",
  loading = false,
  loadingLabel = "Loading…",
  onClick,
  type = "button",
  disabled = false,
  autoFocus = false,
  className,
}: ButtonProps) {
  const classes = joinClasses(`${buttonClasses(variant, size)} relative`, className);

  // A loading button keeps its colors and its width, with a spinner over its hidden label, so it
  // reads as working rather than disabled. It stays focusable and ignores presses instead.
  return (
    <BaseButton
      render={<motion.button whileTap={loading ? undefined : { scale: PressScale }} />}
      type={type}
      onClick={(event) => {
        if (loading) {
          event.preventDefault();

          return;
        }

        onClick?.(event);
      }}
      disabled={disabled}
      autoFocus={autoFocus}
      aria-busy={loading}
      aria-disabled={loading ? true : undefined}
      // While loading, the spinner's label is the name, so accessibleLabel steps aside.
      aria-label={loading ? undefined : accessibleLabel}
      className={classes}
    >
      <span
        className={joinClasses(
          "inline-flex items-center gap-xs motion-safe:transition-opacity",
          loading ? "invisible opacity-0" : undefined,
        )}
      >
        {LeadingIcon && <LeadingIcon size={buttonIconSize[size]} aria-hidden="true" />}
        {label}
        {TrailingIcon && <TrailingIcon size={buttonIconSize[size]} aria-hidden="true" />}
      </span>
      {loading && (
        <span className="absolute inset-0 flex animate-fade-in items-center justify-center">
          <Spinner size="sm" label={loadingLabel} />
        </span>
      )}
    </BaseButton>
  );
}
