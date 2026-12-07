import { createFileRoute, Outlet } from "@tanstack/react-router";

import { Box } from "@/design-system";
import { AppSidebar } from "@/features/navigation/app-sidebar";
import { usePageFade } from "@/features/navigation/use-page-fade";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav")({
  component: SidebarLayout,
});

function SidebarLayout() {
  const contentRef = usePageFade<HTMLDivElement>();

  return (
    <Box className="flex min-h-dvh">
      <Box className="sticky top-0 h-dvh shrink-0">
        <AppSidebar />
      </Box>
      <Box ref={contentRef} className="min-w-0 flex-1">
        <Outlet />
      </Box>
    </Box>
  );
}
