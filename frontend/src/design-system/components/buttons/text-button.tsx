import { Button as BaseButton } from "@base-ui/react/button";
import type { Icon } from "@phosphor-icons/react";

import { textLinkBaseClasses } from "@/design-system/components/links/text-link-classes";
import { joinClasses } from "@/design-system/utils/join-classes";

const typographyClasses = {
  "label-l": "text-label-l",
  "label-m": "text-label-m",
  "body-s": "text-body-s",
  overline: "text-overline",
} as const;

type TextButtonProps = {
  label: string;
  accessibleLabel?: string;
  leadingIcon?: Icon;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  typography?: keyof typeof typographyClasses;
};

export function TextButton({
  label,
  accessibleLabel,
  leadingIcon: LeadingIcon,
  onClick,
  disabled,
  className,
  typography = "label-l",
}: TextButtonProps) {
  return (
    <BaseButton
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={accessibleLabel}
      className={joinClasses(
        `inline-flex items-center gap-xs disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:no-underline ${textLinkBaseClasses} ${typographyClasses[typography]}`,
        className,
      )}
    >
      {LeadingIcon && <LeadingIcon size="1em" aria-hidden="true" />}
      {label}
    </BaseButton>
  );
}
