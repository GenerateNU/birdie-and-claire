import { Button as BaseButton } from "@base-ui/react/button";
import type { Icon } from "@phosphor-icons/react";

import { textLinkClasses } from "@/design-system/components/links/text-link-classes";

type TextButtonProps = {
  label: string;
  accessibleLabel?: string;
  leadingIcon?: Icon;
  onClick: () => void;
  disabled?: boolean;
};

export function TextButton({
  label,
  accessibleLabel,
  leadingIcon: LeadingIcon,
  onClick,
  disabled,
}: TextButtonProps) {
  return (
    <BaseButton
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={accessibleLabel}
      className={`inline-flex items-center gap-xs disabled:cursor-not-allowed disabled:opacity-disabled disabled:hover:no-underline motion-safe:transition-opacity ${textLinkClasses}`}
    >
      {LeadingIcon && <LeadingIcon size="1em" aria-hidden="true" />}
      {label}
    </BaseButton>
  );
}
