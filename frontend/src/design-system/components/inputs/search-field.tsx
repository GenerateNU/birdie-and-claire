import { Input as BaseInput } from "@base-ui/react/input";
import { XIcon, type Icon } from "@phosphor-icons/react";
import { useState, type KeyboardEvent } from "react";

import { IconButton } from "@/design-system/components/buttons/icon-button";
import { fieldBoxClasses, fieldTextClasses } from "@/design-system/components/inputs/field-classes";
import { Box } from "@/design-system/primitives/box";
import { joinClasses } from "@/design-system/utils/join-classes";

const iconSizes = { md: 16, sm: 12 } as const;

type SearchFieldProps = {
  label: string;
  placeholder: string;
  value: string;
  onValueChange: (value: string) => void;
  /** Enter's action. A field that searches as the user types needs none. */
  onSubmit?: () => void;
  onClick?: () => void;
  maxLength?: number;
  inactive?: boolean;
  disabled?: boolean;
  leadingIcon?: Icon;
  size?: keyof typeof iconSizes;
  /** Unfocused, a query too long to fit shows its end after an ellipsis instead of its start, as
   * Figma's product search does. */
  clipStart?: boolean;
  /** Bare drops the box, for a search field that sits in a row such as a tab bar. */
  variant?: "boxed" | "bare";
  className?: string;
};

export function SearchField({
  label,
  placeholder,
  value,
  onValueChange,
  onSubmit,
  onClick,
  maxLength,
  inactive = false,
  disabled = false,
  leadingIcon: LeadingIcon,
  size = "md",
  clipStart = false,
  variant = "boxed",
  className,
}: SearchFieldProps) {
  const [focused, setFocused] = useState(false);

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Enter while an IME is composing confirms the character, not the field.
    if (e.key !== "Enter" || e.nativeEvent.isComposing) {
      return;
    }

    onSubmit?.();
  }

  const boxClasses = variant === "bare" ? "" : fieldBoxClasses({ disabled, invalid: false });
  const sizedTextClasses = size === "sm" ? `${fieldTextClasses} text-body-s` : fieldTextClasses;
  const textClasses = inactive ? `${sizedTextClasses} text-secondary` : sizedTextClasses;
  // An input can't put its ellipsis at the start, so its text turns transparent under an overlay
  // that shows the same value clipped from the left.
  const showsClippedOverlay = clipStart && !focused && !disabled && value !== "";

  return (
    <Box className={joinClasses(`flex h-xxl items-center gap-xs px-sm ${boxClasses}`, className)}>
      {LeadingIcon && (
        <LeadingIcon
          size={iconSizes[size]}
          aria-hidden="true"
          className="shrink-0 text-secondary"
        />
      )}
      <Box className="relative flex min-w-0 flex-1">
        <BaseInput
          aria-label={label}
          placeholder={placeholder}
          value={value}
          onValueChange={onValueChange}
          onKeyDown={handleKeyDown}
          onClick={onClick}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          maxLength={maxLength}
          disabled={disabled}
          enterKeyHint="go"
          className={`min-w-0 flex-1 bg-transparent ${textClasses} ${showsClippedOverlay ? "text-transparent" : ""}`}
        />
        {showsClippedOverlay && (
          <Box
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 flex items-center ${textClasses}`}
          >
            <Box className="truncate-start min-w-0">
              <span className="truncate-start-text">{value}</span>
            </Box>
          </Box>
        )}
      </Box>
      {value !== "" && !disabled && !inactive && (
        <IconButton
          icon={XIcon}
          label={`Clear ${label}`}
          variant="ghost"
          size="sm"
          onClick={() => onValueChange("")}
          // Pulls the 32px button into the padding so the x sits where Figma's 16px icon does.
          className="-mr-xs"
        />
      )}
    </Box>
  );
}
