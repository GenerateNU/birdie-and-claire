import { ArrowRightIcon } from "@phosphor-icons/react";
import { useState } from "react";

import heroPhoto from "@/design-system/assets/landing/hero.jpg";
import { Box, Button, Link, Text } from "@/design-system";
import { FeatureCarousel } from "@/features/landing/feature-carousel";
import { LandingHeader } from "@/features/landing/landing-header";

type View = "hero" | "features";

type LandingProps = {
  signedIn: boolean;
};

export function Landing({ signedIn }: LandingProps) {
  const [view, setView] = useState<View>("hero");
  const showFeatures = () => setView("features");

  return (
    <Box className="flex min-h-screen flex-col">
      <LandingHeader signedIn={signedIn} />
      <main className="flex flex-1 flex-col">
        {view === "hero" ? (
          <Hero signedIn={signedIn} onExploreFeatures={showFeatures} />
        ) : (
          <FeatureCarousel />
        )}
      </main>
    </Box>
  );
}

type HeroProps = {
  signedIn: boolean;
  onExploreFeatures: () => void;
};

function Hero({ signedIn, onExploreFeatures }: HeroProps) {
  return (
    <Box className="relative flex flex-1 flex-col items-center justify-center gap-lg px-md py-xxxl text-inverse lg:px-xxxl">
      <img src={heroPhoto} alt="" className="absolute inset-0 size-full object-cover" />
      <Box className="absolute inset-0 bg-photo-overlay" />
      <Box className="relative flex w-full flex-col items-center gap-xxl">
        <Box className="flex max-w-content-xl flex-col items-center gap-xs text-center">
          <Text variant="display">Meet Birdie & Claire’s closet curator</Text>
          <Text variant="body-l">
            A personalized digital look-book that helps you visualize outfit ideas: create your own
            outfits from scratch, get occasion-based styling, and save outfits you love to look back
            on at any time. Ready to get started?
          </Text>
        </Box>
        <Box className="flex flex-col gap-xs">
          <Button
            label="Explore features"
            variant="secondary"
            trailingIcon={ArrowRightIcon}
            onClick={onExploreFeatures}
            className="focus-visible:outline-focus-inverse"
          />
          {!signedIn && (
            <Link
              to="/login"
              search={{ mode: "signup" }}
              variant="primary"
              className="focus-visible:outline-focus-inverse"
            >
              Create an account
            </Link>
          )}
        </Box>
      </Box>
    </Box>
  );
}
