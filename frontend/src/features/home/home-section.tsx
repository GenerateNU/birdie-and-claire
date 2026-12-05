import type { ReactNode } from "react";

import { Box } from "@/design-system";

type HomeSectionProps = {
  title: ReactNode;
  /** The "See all" link at the end of the rule, a `TextLink` or an `ExternalLink`. */
  link: ReactNode;
  children: ReactNode;
};

/** A Home row: a serif title over a rule with a "See all" link, then the row's content. */
export function HomeSection({ title, link, children }: HomeSectionProps) {
  return (
    <Box className="flex flex-col gap-xxxl">
      <Box className="flex items-end justify-between border-b border-primary pb-sm">
        <h2 className="font-serif text-heading-m">{title}</h2>
        {link}
      </Box>
      {children}
    </Box>
  );
}
