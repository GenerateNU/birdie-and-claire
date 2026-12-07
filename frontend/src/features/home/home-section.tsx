import type { ReactNode } from "react";

import { Box, Text } from "@/design-system";

type HomeSectionProps = {
  title: ReactNode;
  /** The "See all" link at the end of the rule, a `TextLink` or an `ExternalLink`. */
  link: ReactNode;
  children: ReactNode;
};

/** A Home row: a serif title over a rule with a "See all" link, then the row's content. */
export function HomeSection({ title, link, children }: HomeSectionProps) {
  return (
    <Box className="flex flex-col gap-xl md:gap-xxxl">
      <Box className="flex items-end justify-between border-b border-primary pb-sm">
        <Text variant="heading-m" as="h2">
          {title}
        </Text>
        {link}
      </Box>
      {children}
    </Box>
  );
}
