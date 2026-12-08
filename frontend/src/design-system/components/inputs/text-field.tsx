import { Field } from "@base-ui/react/field";
import { Input as BaseInput } from "@base-ui/react/input";
import type { Icon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useId, type ComponentProps } from "react";
import {
  fieldBoxClasses,
  fieldHelperClasses,
  fieldLabelClasses,
  fieldTextClasses,
} from "@/design-system/components/inputs/field-classes";
import { Box } from "@/design-system/primitives/box";
import { joinClasses } from "@/design-system/utils/join-classes";

const iconSize = 16;

const MotionBox = motion.create(Box);

type SharedProps = {
  label: string;
  // Keeps the label for screen readers only, for fields whose placeholder already says what they hold.
  hideLabel?: boolean;
  value: string;
  onValueChange?: (value: string) => void;
  /** Shown under the field in place of `helper`, which is then marked invalid. */
  error?: string;
  helper?: string;
  leadingIcon?: Icon;
  trailingIcon?: Icon;
  className?: string;
};

type TextFieldProps = SharedProps & Omit<ComponentProps<"input">, keyof SharedProps | "onChange">;

export function TextField({
  label,
  hideLabel,
  error,
  helper,
  leadingIcon: LeadingIcon,
  trailingIcon: TrailingIcon,
  className,
  disabled = false,
  ...inputProps
}: TextFieldProps) {
  const messageId = useId();
  const message = error ?? helper;
  const state = { disabled, invalid: Boolean(error) };
  const iconClasses = disabled ? "shrink-0 text-disabled" : "shrink-0 text-primary";

  const required =
    inputProps.required ||
    inputProps["aria-required"] === true ||
    inputProps["aria-required"] === "true";

  // Added to the caller's aria-describedby, not in place of it.
  let describedBy = inputProps["aria-describedby"];

  if (message) {
    describedBy = describedBy ? `${describedBy} ${messageId}` : messageId;
  }

  return (
    <Field.Root disabled={disabled} className={joinClasses("flex flex-col", className)}>
      <Box className="flex flex-col gap-xs">
        <Field.Label className={hideLabel ? "sr-only" : fieldLabelClasses}>
          {label}
          {required && (
            <span aria-hidden="true" className="text-error">
              {" "}
              *
            </span>
          )}
        </Field.Label>
        <Box className={`flex h-xxl items-center gap-xs px-sm ${fieldBoxClasses(state)}`}>
          {LeadingIcon && (
            <LeadingIcon size={iconSize} aria-hidden="true" className={iconClasses} />
          )}
          <BaseInput
            {...inputProps}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={`min-w-0 flex-1 bg-transparent ${fieldTextClasses}`}
          />
          {TrailingIcon && (
            <TrailingIcon size={iconSize} aria-hidden="true" className={iconClasses} />
          )}
        </Box>
      </Box>
      {/* Eases open and shut, as the Playground prototype's errors do. The gap above it is inside, so
          it collapses too. */}
      <AnimatePresence initial={false}>
        {message && (
          <MotionBox
            key="message"
            className="overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            <Box
              id={messageId}
              role={error ? "alert" : undefined}
              className={joinClasses("pt-xs", fieldHelperClasses(state))}
            >
              {message}
            </Box>
          </MotionBox>
        )}
      </AnimatePresence>
    </Field.Root>
  );
}
