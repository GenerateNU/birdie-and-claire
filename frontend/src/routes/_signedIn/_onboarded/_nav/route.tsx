import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { motion } from "motion/react";

import { Box } from "@/design-system";
import { AppSidebar } from "@/features/navigation/app-sidebar";

export const Route = createFileRoute("/_signedIn/_onboarded/_nav")({
  component: SidebarLayout,
});

const MotionBox = motion.create(Box);

// The Playground prototype's page change: the new page fades in rising 10px.
const pageEnter = { duration: 0.36, ease: [0.2, 0.7, 0.2, 1] } as const;

function SidebarLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  return (
    <Box className="flex min-h-screen">
      <Box className="sticky top-0 h-screen shrink-0">
        <AppSidebar />
      </Box>
      <MotionBox
        key={pathname}
        className="min-w-0 flex-1"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={pageEnter}
      >
        <Outlet />
      </MotionBox>
    </Box>
  );
}
