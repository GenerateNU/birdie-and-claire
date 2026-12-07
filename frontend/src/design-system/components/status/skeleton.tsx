import { Box } from "@/design-system/primitives/box";
import { joinClasses } from "@/design-system/utils/join-classes";

type SkeletonProps = {
  className?: string;
};

// Square, like the cards and photos it stands in for, so nothing changes shape when they arrive.
export function Skeleton({ className }: SkeletonProps) {
  return (
    <Box
      aria-hidden="true"
      className={joinClasses("bg-placeholder motion-safe:animate-pulse", className)}
    />
  );
}
