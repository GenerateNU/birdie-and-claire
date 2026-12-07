import { Input as BaseInput } from "@base-ui/react/input";
import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import { Button } from "@/design-system/components/buttons/button";
import { Box } from "@/design-system/primitives/box";
import { joinClasses } from "@/design-system/utils/join-classes";

// How long the button shows its check after a copy.
const COPIED_MS = 1500;

type CopyFieldProps = {
  label: string;
  value: string;
  /** Copies the value, resolving true once it is on the clipboard. */
  onCopy: () => Promise<boolean>;
  className?: string;
};

/** Read-only text, like a share link, with a Copy button beside it. */
export function CopyField({ label, value, onCopy, className }: CopyFieldProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timer = setTimeout(() => setCopied(false), COPIED_MS);

    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <Box className={joinClasses("flex gap-sm", className)}>
      {/* Not uppercase like Figma: links are case-sensitive. */}
      <BaseInput
        aria-label={label}
        value={value}
        readOnly
        onFocus={(event) => event.currentTarget.select()}
        className="min-w-0 flex-1 border border-primary bg-card px-sm text-label-m text-primary outline-none focus-ring"
      />
      {/* The icon swaps to a check for a moment, at the same width, once the copy has worked. */}
      <Button
        label={copied ? "Copied" : "Copy"}
        variant="secondary"
        size="sm"
        leadingIcon={copied ? CheckIcon : CopyIcon}
        onClick={() => {
          void onCopy().then(setCopied);
        }}
      />
    </Box>
  );
}
