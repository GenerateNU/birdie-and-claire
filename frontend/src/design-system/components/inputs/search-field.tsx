import { Input as BaseInput } from "@base-ui/react/input";
import { XIcon, type Icon } from "@phosphor-icons/react";
import { useState, type KeyboardEvent } from "react";

import { IconButton } from "@/design-system/components/buttons/icon-button";
import { Spinner } from "@/design-system/components/status/spinner";
import {
  fieldBoxClasses,
  fieldFocusRingClasses,
  fieldTextClasses,
} from "@/design-system/components/inputs/field-classes";
import { Box } from "@/design-system/primitives/box";
import { joinClasses } from "@/design-system/utils/join-classes";

const iconSize = 16;

type SearchFieldProps = {
  label: string;
  placeholder: string;
  value: string;
  onValueChange: (value: string) => void;
  onSubmit?: () => void;
  onClick?: () => void;
  maxLength?: number;
  inactive?: boolean;
  disabled?: boolean;
  leadingIcon?: Icon;
  /** Unfocused, a long query shows its end after a leading ellipsis, as in Figma's product search. */
  clipStart?: boolean;
  /** Bare drops the box, for a search field that sits in a row such as a tab bar. */
  variant?: "boxed" | "bare";
  /** Shows a spinner while the search for the typed text hasn't answered yet. */
  busy?: boolean;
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
  clipStart = false,
  variant = "boxed",
  busy = false,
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

  // A bare field has no border to darken, so it shows the focus ring instead.
  const boxClasses =
    variant === "bare" ? fieldFocusRingClasses : fieldBoxClasses({ disabled, invalid: false });

  const textClasses = inactive ? `${fieldTextClasses} text-secondary` : fieldTextClasses;
  // An input can't put its ellipsis first, so its text hides under an overlay clipped from the left.
  const showsClippedOverlay = clipStart && !focused && !disabled && value !== "";

  return (
    <Box className={joinClasses(`flex h-xxl items-center gap-xs px-sm ${boxClasses}`, className)}>
      {LeadingIcon && (
        <LeadingIcon size={iconSize} aria-hidden="true" className="shrink-0 text-secondary" />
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
      {busy && <Spinner size="sm" label="Searching…" className="animate-fade-in text-secondary" />}
      {!disabled && !inactive && (
        <IconButton
          icon={XIcon}
          label={`Clear ${label}`}
          variant="ghost"
          size="sm"
          onClick={() => onValueChange("")}
          // Stays in the layout while hidden, so the first keystroke doesn't narrow the input. Pulls
          // the 32px button into the padding so the x sits where Figma's 16px icon does.
          className={`-mr-xs motion-safe:transition-[opacity,color,background-color] ${value === "" ? "invisible opacity-0" : "opacity-100"}`}
        />
      )}
    </Box>
  );
}
