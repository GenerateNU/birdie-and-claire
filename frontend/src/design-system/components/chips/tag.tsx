import { Box } from "@/design-system/primitives/box";

/** A static label shaped like a Chip, for tags that can't be selected on the page they appear on. */
export function Tag({ label }: { label: string }) {
  return (
    <Box className="inline-flex h-xl items-center bg-placeholder px-sm text-body-s text-primary">
      {label}
    </Box>
  );
}
