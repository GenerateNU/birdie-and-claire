import { ArrowLeftIcon } from "@phosphor-icons/react";
import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, HeadContent, Outlet } from "@tanstack/react-router";

import { Link, Page, SkipLink, Text } from "@/design-system";

type RouterContext = { queryClient: QueryClient };

export const Route = createRootRouteWithContext<RouterContext>()({
  component: Root,
  notFoundComponent: NotFound,
});

// Pages fade themselves in: the sidebar layout fades its content, and full-screen pages fade on
// mount, so the sidebar never fades with them.
function Root() {
  return (
    <>
      <HeadContent />
      <SkipLink />
      <Outlet />
    </>
  );
}

function NotFound() {
  return (
    <Page>
      <Text variant="heading" className="mb-xs">
        Page not found
      </Text>
      <Link to="/" variant="ghost" size="sm" leadingIcon={ArrowLeftIcon}>
        Home
      </Link>
    </Page>
  );
}
