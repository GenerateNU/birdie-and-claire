import { Button as BaseButton } from "@base-ui/react/button";
import type { Icon } from "@phosphor-icons/react";

import { textLinkClasses } from "@/design-system/components/links/text-link-classes";

type TextButtonProps = {
  label: string;
  accessibleLabel?: string;
  leadingIcon?: Icon;
  onClick: () => void;
  disabled?: boolean;
  /** For a button that shows or hides more content: whether that content is showing. */
  expanded?: boolean;
};

export function TextButton({
  label,
  accessibleLabel,
  leadingIcon: LeadingIcon,
  onClick,
  disabled,
  expanded,
}: TextButtonProps) {
  return (
    <BaseButton
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={accessibleLabel}
      aria-expanded={expanded}
      className={`relative inline-flex touch-target items-center gap-xs disabled:cursor-not-allowed disabled:opacity-disabled disabled:hover:no-underline motion-safe:transition-opacity ${textLinkClasses}`}
    >
      {LeadingIcon && <LeadingIcon size="1em" aria-hidden="true" />}
      {label}
    </BaseButton>
  );
}
