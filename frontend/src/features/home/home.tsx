import { ArrowRightIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";

import heroPhoto from "@/design-system/assets/home/hero.jpg";
import { Box, CardImage, Link, Text } from "@/design-system";
import { currentUserQuery } from "@/features/account/account";
import { NewFromBirdieAndClaire } from "@/features/home/new-from-birdie-and-claire";
import { RecentOutfits } from "@/features/home/recent-outfits";
import { RETRY_ONCE } from "@/features/home/retry-once";
import { YourCollections } from "@/features/home/your-collections";
import { AppSidebar } from "@/features/navigation/app-sidebar";
import { usePageFade } from "@/features/navigation/use-page-fade";

export function Home() {
  const { data: name } = useQuery({
    ...currentUserQuery(),
    select: (user) => user.first_name,
    ...RETRY_ONCE,
  });

  const contentRef = usePageFade<HTMLElement>();

  return (
    <Box className="flex min-h-dvh">
      <Box className="sticky top-0 h-dvh shrink-0">
        <AppSidebar />
      </Box>
      <main ref={contentRef} className="min-w-0 flex-1 animate-fade-in p-md md:p-xl lg:p-xxxl">
        <Box className="flex flex-col gap-xl md:gap-xxxl">
          <Box className="flex flex-col">
            <Text variant="display" className="max-md:text-heading-l">
              Welcome back
              {name && (
                <span className="animate-fade-in">
                  , <em className="italic">{name}</em>
                </span>
              )}
            </Text>
            <Text variant="body-l">How can we help style your day?</Text>
          </Box>
          {/* Side by side from lg up. Narrower, beside the sidebar, the photo would leave the text no
              room, so it drops out and the text panel takes the width. */}
          <Box className="flex overflow-clip lg:h-hero">
            <CardImage src={heroPhoto} className="h-full w-hero-photo shrink-0 max-lg:hidden" />
            <Box className="flex min-w-0 flex-1 flex-col items-start justify-center gap-md bg-surface px-lg py-xl lg:px-xxxl lg:py-0">
              <Text variant="heading-l" as="h2">
                Create a <em className="italic">new</em> outfit
              </Text>
              <Text variant="body" className="max-w-content-sm text-secondary">
                Tell us where you’re headed, or create an outfit from scratch, or from a base.
              </Text>
              <Link to="/create-outfit" variant="primary" trailingIcon={ArrowRightIcon}>
                Get started
              </Link>
            </Box>
          </Box>
          <RecentOutfits />
          <YourCollections />
          <NewFromBirdieAndClaire />
        </Box>
      </main>
    </Box>
  );
}
