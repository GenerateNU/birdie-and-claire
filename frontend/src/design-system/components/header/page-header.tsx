import type { LinkProps } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Link } from "@/design-system/components/links/link";
import { Logo } from "@/design-system/components/logo/logo";
import { Box } from "@/design-system/primitives/box";

type PageHeaderProps = {
  title: string;
  logoTo: LinkProps["to"];
  /** Buttons for the right edge, such as Save. */
  actions: ReactNode;
};

/** The top bar of a full-screen flow, which has no sidebar: title, logo, then actions. */
export function PageHeader({ title, logoTo, actions }: PageHeaderProps) {
  return (
    <header className="grid h-page-header shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-sm border-b bg-card px-md md:px-xl lg:px-xxxl">
      <h1 className="truncate font-serif text-heading-s text-primary md:text-heading-m">{title}</h1>
      <Link to={logoTo} className="focus-ring">
        {/* Narrower on phones, so the title and actions keep room on either side. */}
        <Logo className="h-logo-header w-logo-header object-cover object-bottom max-md:h-xxl max-md:w-auto" />
      </Link>
      <Box className="flex items-center justify-end gap-sm">{actions}</Box>
    </header>
  );
}
