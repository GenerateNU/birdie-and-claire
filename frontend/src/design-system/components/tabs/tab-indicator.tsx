import { Tabs as BaseTabs } from "@base-ui/react/tabs";

/** The active tab's underline. Base UI measures the active tab, so the line slides between tabs. */
export function TabIndicator() {
  return (
    <BaseTabs.Indicator className="absolute bottom-0 left-[var(--active-tab-left)] w-[var(--active-tab-width)] border-b-thick border-primary motion-safe:transition-[left,width] motion-safe:duration-base" />
  );
}
