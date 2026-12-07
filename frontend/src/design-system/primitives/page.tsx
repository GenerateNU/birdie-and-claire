import type { HTMLAttributes } from "react";

import { joinClasses } from "@/design-system/utils/join-classes";

// dvh, not vh: on phone and iPad browsers 100vh is the height with the toolbar hidden, so a page
// that fits by vh still scrolls.
export function Page({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <main className={joinClasses("min-h-dvh animate-fade-in p-md sm:p-xl", className)} {...props} />
  );
}
