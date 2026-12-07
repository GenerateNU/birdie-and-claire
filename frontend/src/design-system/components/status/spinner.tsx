import { joinClasses } from "@/design-system/utils/join-classes";

type SpinnerProps = {
  label?: string;
  /** sm sits inside a button and takes the button's text color. */
  size?: "sm" | "md";
  className?: string;
};

const sizeClasses = { sm: "size-sm border-medium", md: "size-md border-thick" } as const;

export function Spinner({ label = "Loading…", size = "md", className }: SpinnerProps) {
  return (
    <span
      role="status"
      className={joinClasses(
        `inline-block shrink-0 rounded-full border-current border-t-transparent motion-safe:animate-spin ${sizeClasses[size]}`,
        className,
      )}
    >
      <span className="sr-only">{label}</span>
    </span>
  );
}
