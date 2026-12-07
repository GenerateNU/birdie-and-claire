import { Menu as BaseMenu } from "@base-ui/react/menu";
import { CaretDownIcon } from "@phosphor-icons/react";

import { CheckboxIndicator } from "@/design-system/components/buttons/checkbox";
import { buttonClasses, buttonIconSize } from "@/design-system/components/buttons/variant";
import { textLinkClasses } from "@/design-system/components/links/text-link-classes";
import { menuSurfaceClasses } from "@/design-system/components/menu/menu-panel";
import { popoverMotionClasses } from "@/design-system/components/popup-motion";
import { LoadMoreSentinel } from "@/design-system/components/status/load-more-sentinel";
import { Spinner } from "@/design-system/components/status/spinner";
import { Box } from "@/design-system/primitives/box";

type FilterMenuOption<Value extends string> = {
  value: Value;
  label: string;
};

type FilterMenuProps<Value extends string> = {
  label: string;
  options: FilterMenuOption<Value>[];
  /** The checked options' values. Empty when the filter is off. */
  selected: Value[];
  onSelectedChange: (selected: Value[]) => void;
  /** Checks every option, including any not loaded yet, so a paged list can load the rest first. */
  onSelectAll: () => void;
  /** Set while Select all loads the options it hasn't shown yet. */
  selectingAll?: boolean;
  disabled?: boolean;
  /** Called when the last option scrolls into view. Leave it out once every option is loaded. */
  onLoadMore?: () => void;
  /** Set when loading more options failed. The list then ends with a row that calls it. */
  onRetryLoadMore?: () => void;
  /** Set while the next page of options loads. */
  loadingMore?: boolean;
};

// Figma: the dropdown opens 4px below the button.
const MENU_OFFSET_PX = 4;

const rowClasses =
  "flex w-full cursor-pointer items-center px-sm py-xs focus:outline-none data-[highlighted]:bg-hover";

/**
 * A primary button that opens a list of options with checkboxes below it, right-aligned. Any number
 * can be checked, and the list stays open while checking. The button shows how many are checked.
 */
export function FilterMenu<Value extends string>({
  label,
  options,
  selected,
  onSelectedChange,
  onSelectAll,
  selectingAll = false,
  disabled = false,
  onLoadMore,
  onRetryLoadMore,
  loadingMore = false,
}: FilterMenuProps<Value>) {
  function toggleOption(optionValue: Value, checked: boolean) {
    onSelectedChange(
      checked
        ? [...selected, optionValue]
        : selected.filter((selectedValue) => selectedValue !== optionValue),
    );
  }

  return (
    <BaseMenu.Root modal={false}>
      <BaseMenu.Trigger disabled={disabled} className={buttonClasses("primary", "md")}>
        {/* A hidden two-digit count shares the cell, so checking options doesn't resize the button. */}
        <Box className="grid">
          <Box aria-hidden="true" className="invisible col-start-1 row-start-1">
            {`${label} (00)`}
          </Box>
          <Box className="col-start-1 row-start-1">
            {selected.length > 0 ? `${label} (${selected.length})` : label}
          </Box>
        </Box>
        <CaretDownIcon size={buttonIconSize.md} aria-hidden="true" />
      </BaseMenu.Trigger>
      <BaseMenu.Portal>
        <BaseMenu.Positioner side="bottom" align="end" sideOffset={MENU_OFFSET_PX} className="z-50">
          {/* Base UI sets --available-height to the room below the button, so a long list scrolls. */}
          <BaseMenu.Popup
            className={`scrollbar-thin flex max-h-[var(--available-height)] w-filter-menu flex-col overflow-y-auto ${menuSurfaceClasses} ${popoverMotionClasses}`}
          >
            {/* Base UI focuses the highlighted item, so focus:outline-none drops textLinkClasses'
                focus ring and the underline marks it instead, as the highlight does on other rows. */}
            <BaseMenu.Item
              onClick={() => (selected.length > 0 ? onSelectedChange([]) : onSelectAll())}
              closeOnClick={false}
              disabled={selectingAll}
              className={`${textLinkClasses} flex cursor-pointer items-center gap-xs self-end px-sm py-xs focus:outline-none data-[disabled]:cursor-progress data-[highlighted]:underline`}
            >
              {selectingAll && <Spinner size="sm" label="Selecting all" />}
              {selectingAll ? "Selecting all…" : selected.length > 0 ? "Clear all" : "Select all"}
            </BaseMenu.Item>
            {options.map((option) => {
              const checked = selected.includes(option.value);

              return (
                <BaseMenu.CheckboxItem
                  key={option.value}
                  checked={checked}
                  onCheckedChange={(nextChecked) => toggleOption(option.value, nextChecked)}
                  closeOnClick={false}
                  className={`${rowClasses} group justify-between gap-md text-body-l text-primary`}
                >
                  <Box className="min-w-0 break-words">{option.label}</Box>
                  <CheckboxIndicator checked={checked} />
                </BaseMenu.CheckboxItem>
              );
            })}
            {onLoadMore && (
              <LoadMoreSentinel as="div" onVisible={onLoadMore} loading={loadingMore} />
            )}
            {onRetryLoadMore && (
              <BaseMenu.Item
                onClick={onRetryLoadMore}
                closeOnClick={false}
                className={`${rowClasses} text-body-s text-primary underline`}
              >
                Couldn't load more. Try again.
              </BaseMenu.Item>
            )}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}
