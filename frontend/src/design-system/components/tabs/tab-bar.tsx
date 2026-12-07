import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import type { ReactNode } from "react";

import { TabIndicator } from "@/design-system/components/tabs/tab-indicator";
import { TabLabel } from "@/design-system/components/tabs/tab-label";
import { Box } from "@/design-system/primitives/box";

const tabClasses =
  "flex items-center justify-center border-b-thick border-transparent px-xxs py-sm text-label-l text-secondary hover:text-primary data-[active]:text-label-l-strong data-[active]:text-primary data-[disabled]:text-disabled focus-ring motion-safe:transition-colors";

const layoutClasses = {
  // The tabs scroll sideways when the row is too narrow for them and the trailing control, so the
  // focus ring sits inside each tab, where the scroll box can't clip it.
  singleRow: {
    bar: "flex items-center gap-lg border-b",
    list: "relative flex min-w-0 gap-lg overflow-x-auto",
    tab: `${tabClasses} shrink-0 focus-visible:-outline-offset-focus-ring`,
  },
  stacked: {
    bar: "flex flex-col gap-sm sm:flex-row sm:items-center sm:gap-lg sm:border-b",
    list: "relative flex gap-lg overflow-x-auto border-b sm:overflow-visible sm:border-b-0",
    // The scrolling list clips whatever reaches outside it, so on phones the focus ring sits inside
    // the tab.
    tab: `${tabClasses} shrink-0 max-sm:focus-visible:-outline-offset-focus-ring`,
  },
};

type TabBarOption<T extends string> = {
  label: string;
  value: T;
};

type TabBarProps<T extends string> = {
  tabs: TabBarOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  disabled: boolean;
  /** Fills the rest of the tab row and shares its underline, such as a search field. */
  trailing: ReactNode;
  /** On phones, puts the tabs on their own underlined line that scrolls sideways, with the
   * trailing control below. */
  stackOnPhones?: boolean;
  children: ReactNode;
};

/** Figma's Tab Bar: tabs and a trailing control in one underlined row, above the active tab's
 * content. Unlike Tabs, the panel doesn't scroll, so the caller decides how its content does. */
export function TabBar<T extends string>({
  tabs,
  value,
  onValueChange,
  disabled,
  trailing,
  stackOnPhones = false,
  children,
}: TabBarProps<T>) {
  const layout = layoutClasses[stackOnPhones ? "stacked" : "singleRow"];

  return (
    <BaseTabs.Root
      value={value}
      // SAFETY: every Tab below is given a value from `tabs`, so a change is always a T.
      onValueChange={(next) => onValueChange(next as T)}
      className="flex flex-col gap-lg"
    >
      <Box className={layout.bar}>
        <BaseTabs.List className={layout.list}>
          {tabs.map(({ label, value: tabValue }) => (
            <BaseTabs.Tab
              key={tabValue}
              value={tabValue}
              disabled={disabled}
              className={layout.tab}
            >
              <TabLabel label={label} />
            </BaseTabs.Tab>
          ))}
          <TabIndicator />
        </BaseTabs.List>
        <Box className="flex min-w-0 flex-1 items-center">{trailing}</Box>
      </Box>
      <BaseTabs.Panel key={value} value={value} className="animate-fade-in">
        {children}
      </BaseTabs.Panel>
    </BaseTabs.Root>
  );
}
