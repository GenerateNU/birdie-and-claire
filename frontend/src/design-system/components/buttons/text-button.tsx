import { Button as BaseButton } from "@base-ui/react/button";
import type { Icon } from "@phosphor-icons/react";

import { textLinkClasses } from "@/design-system/components/links/text-link-classes";

type TextButtonProps = {
  label: string;
  accessibleLabel?: string;
  leadingIcon?: Icon;
  onClick: () => void;
};

export function TextButton({
  label,
  accessibleLabel,
  leadingIcon: LeadingIcon,
  onClick,
}: TextButtonProps) {
  return (
    <BaseButton
      type="button"
      onClick={onClick}
      aria-label={accessibleLabel}
      className={`inline-flex items-center gap-xs ${textLinkClasses}`}
    >
      {LeadingIcon && <LeadingIcon size="1em" aria-hidden="true" />}
      {label}
    </BaseButton>
  );
}
