import { Button as BaseButton } from "@base-ui/react/button";
import { ArrowRightIcon, type Icon } from "@phosphor-icons/react";

type RowButtonProps = {
  icon: Icon;
  label: string;
  onClick: () => void;
};

/** A full-width bordered row that opens something, with its icon and a trailing arrow. */
export function RowButton({ icon: RowIcon, label, onClick }: RowButtonProps) {
  return (
    <BaseButton
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between border border-primary bg-card px-lg py-md text-primary hover:bg-hover active:bg-pressed focus-ring motion-safe:transition-colors"
    >
      <span className="flex items-center gap-sm text-heading-s">
        <RowIcon className="size-lg" aria-hidden="true" />
        {label}
      </span>
      <ArrowRightIcon className="size-md" aria-hidden="true" />
    </BaseButton>
  );
}
