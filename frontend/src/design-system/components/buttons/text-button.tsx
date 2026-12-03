import { Button as BaseButton } from "@base-ui/react/button";

import { textLinkClasses } from "@/design-system/components/links/text-link-classes";

type TextButtonProps = {
  label: string;
  accessibleLabel?: string;
  onClick: () => void;
  disabled?: boolean;
};

export function TextButton({ label, accessibleLabel, onClick, disabled }: TextButtonProps) {
  return (
    <BaseButton
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={accessibleLabel}
      className={textLinkClasses}
    >
      {label}
    </BaseButton>
  );
}
