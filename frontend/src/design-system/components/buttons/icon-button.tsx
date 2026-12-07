import { Button as BaseButton } from "@base-ui/react/button";
import type { Icon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import type { ComponentProps } from "react";
import { buttonVariantClasses, type ButtonSize } from "@/design-system/components/buttons/variant";
import { PressScale } from "@/design-system/tokens/motion";
import { joinClasses } from "@/design-system/utils/join-classes";

const iconButtonBaseClasses =
  "relative inline-flex items-center justify-center rounded-none touch-target focus-ring motion-safe:transition-colors";

// Square like Figma's Icon Button, the same heights as Button.
const iconButtonSizeClasses = {
  md: "size-xxl",
  sm: "size-xl",
} as const;

const iconButtonIconSize = { md: 20, sm: 16 } as const;

// Figma draws a removable item card's trash as a bare red icon, not Button's filled red block.
const iconButtonVariantClasses = {
  primary: buttonVariantClasses.primary,
  secondary: buttonVariantClasses.secondary,
  ghost: buttonVariantClasses.ghost,
  "ghost-destructive":
    "text-error hover:bg-error-subtle active:bg-error-subtle data-[disabled]:bg-transparent data-[disabled]:text-disabled",
} as const;

// The rest of the props reach the button, so a Base UI part can render this as its trigger.
type IconButtonProps = Omit<
  ComponentProps<typeof BaseButton>,
  "children" | "className" | "type" | "aria-label"
> & {
  icon: Icon;
  /** The button's accessible name, since it shows no text. */
  label: string;
  variant?: keyof typeof iconButtonVariantClasses;
  size?: ButtonSize;
  className?: string;
};

export function IconButton({
  icon: ButtonIcon,
  label,
  variant = "primary",
  size = "md",
  className,
  ...buttonProps
}: IconButtonProps) {
  const buttonClasses = `${iconButtonBaseClasses} ${iconButtonVariantClasses[variant]} ${iconButtonSizeClasses[size]}`;

  return (
    <BaseButton
      render={<motion.button whileTap={{ scale: PressScale }} />}
      type="button"
      aria-label={label}
      className={joinClasses(buttonClasses, className)}
      {...buttonProps}
    >
      <ButtonIcon size={iconButtonIconSize[size]} aria-hidden="true" />
    </BaseButton>
  );
}
