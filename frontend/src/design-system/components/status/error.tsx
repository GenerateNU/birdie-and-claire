import { Text } from "@/design-system/primitives/text";
import { Button } from "@/design-system/components/buttons/button";
import { Box } from "@/design-system/primitives/box";
import { joinClasses } from "@/design-system/utils/join-classes";

type ErrorStateProps = {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** Set while the retry runs, so the button shows it is working and can't be pressed again. */
  retrying?: boolean;
  className?: string;
};

export function ErrorState({
  message,
  onRetry,
  retryLabel = "Try again",
  retrying = false,
  className,
}: ErrorStateProps) {
  return (
    <Box
      role="alert"
      className={joinClasses("flex animate-fade-in flex-col items-start gap-sm", className)}
    >
      <Text variant="body">{message}</Text>
      {onRetry && (
        <Button label={retryLabel} onClick={onRetry} loading={retrying} loadingLabel="Retrying…" />
      )}
    </Box>
  );
}
