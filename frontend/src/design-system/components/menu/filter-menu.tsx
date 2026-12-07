import { Menu as BaseMenu } from "@base-ui/react/menu";
import { CaretDownIcon } from "@phosphor-icons/react";

import { CheckboxIndicator } from "@/design-system/components/buttons/checkbox";
import { buttonClasses, buttonIconSize } from "@/design-system/components/buttons/variant";
import { LoadMoreSentinel } from "@/design-system/components/status/load-more-sentinel";
import { Box } from "@/design-system/primitives/box";
import { Divider } from "@/design-system/primitives/divider";

type FilterMenuOption = {
  value: string;
  label: string;
};

type FilterMenuProps = {
  label: string;
  options: FilterMenuOption[];
  /** The ticked options' values. Empty when the filter is off. */
  value: string[];
  onValueChange: (values: string[]) => void;
  disabled?: boolean;
  /** Called when the last option scrolls into view. Leave it out once every option is loaded. */
  onLoadMore?: () => void;
  /** Set when loading more options failed. The list then ends with a row that calls it. */
  onRetryLoadMore?: () => void;
};

// Figma: the dropdown opens 4px below the button.
const MENU_OFFSET_PX = 4;

const rowClasses =
  "flex w-full cursor-pointer items-center px-sm py-xs focus:outline-none data-[highlighted]:bg-hover";

/**
 * A primary button that opens a list of options with checkboxes below it, right-aligned. Any number
 * can be ticked, and the list stays open while ticking. The button shows how many are ticked.
 */
export function FilterMenu({
  label,
  options,
  value,
  onValueChange,
  disabled = false,
  onLoadMore,
  onRetryLoadMore,
}: FilterMenuProps) {
  const ticked = new Set(value);

  function toggleOption(optionValue: string, checked: boolean) {
    onValueChange(
      checked
        ? [...value, optionValue]
        : value.filter((tickedValue) => tickedValue !== optionValue),
    );
  }

  return (
    <BaseMenu.Root modal={false}>
      <BaseMenu.Trigger disabled={disabled} className={buttonClasses("primary", "md")}>
        {value.length > 0 ? `${label} (${value.length})` : label}
        <CaretDownIcon size={buttonIconSize.md} aria-hidden="true" />
      </BaseMenu.Trigger>
      <BaseMenu.Portal>
        <BaseMenu.Positioner side="bottom" align="end" sideOffset={MENU_OFFSET_PX} className="z-50">
          {/* Figma's Filter Dropdown is 238px wide; no token matches. Base UI sets --available-height
              to the room below the button, so a long list scrolls. */}
          <BaseMenu.Popup className="scrollbar-thin flex max-h-[var(--available-height)] w-[238px] flex-col overflow-y-auto border bg-card py-xxs shadow-menu focus:outline-none">
            {/* Disabled rather than hidden while nothing is ticked, so ticking the first option
                doesn't push the list down under the pointer. */}
            <BaseMenu.Item
              onClick={() => onValueChange([])}
              disabled={value.length === 0}
              closeOnClick={false}
              className={`${rowClasses} justify-end text-label-l text-primary data-[disabled]:cursor-default data-[disabled]:text-disabled`}
            >
              Clear all
            </BaseMenu.Item>
            <Box className="py-xxs">
              <Divider />
            </Box>
            {options.map((option) => (
              <BaseMenu.CheckboxItem
                key={option.value}
                checked={ticked.has(option.value)}
                onCheckedChange={(checked) => toggleOption(option.value, checked)}
                closeOnClick={false}
                className={`${rowClasses} group justify-between gap-md text-body-l text-primary`}
              >
                <Box className="min-w-0 break-words">{option.label}</Box>
                <CheckboxIndicator checked={ticked.has(option.value)} />
              </BaseMenu.CheckboxItem>
            ))}
            {onLoadMore && <LoadMoreSentinel as="div" onVisible={onLoadMore} />}
            {onRetryLoadMore && (
              <BaseMenu.Item
                onClick={onRetryLoadMore}
                closeOnClick={false}
                className={`${rowClasses} text-body-s text-primary underline`}
              >
                Couldn't load more. Try again
              </BaseMenu.Item>
            )}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}
