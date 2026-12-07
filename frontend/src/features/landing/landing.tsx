import { ArrowRightIcon } from "@phosphor-icons/react";
import heroPhoto from "@/design-system/assets/landing/hero.jpg";
import { Box, Link, Text } from "@/design-system";
import { FeatureSections } from "@/features/landing/feature-sections";
import { LandingHeader } from "@/features/landing/landing-header";

type LandingProps = {
  signedIn: boolean;
};

export function Landing({ signedIn }: LandingProps) {
  return (
    <Box className="flex min-h-screen flex-col">
      <LandingHeader signedIn={signedIn} />
      <main className="flex flex-1 flex-col">
        <Hero signedIn={signedIn} />
        <FeatureSections signedIn={signedIn} />
        <Box className="flex flex-col items-center gap-xxl border-t bg-surface p-md py-xxxl text-center lg:px-xxxl">
          <Box className="flex flex-col gap-xs">
            <Text variant="headline">Ready to get started?</Text>
            <Text variant="body-l">Visualize your next outfit.</Text>
          </Box>
          {!signedIn && (
            <Link to="/login" search={{ mode: "signup" }} variant="primary">
              Create account
            </Link>
          )}
        </Box>
      </main>
    </Box>
  );
}

type HeroProps = {
  signedIn: boolean;
};

function Hero({ signedIn }: HeroProps) {
  return (
    <Box className="relative flex flex-1 flex-col items-center justify-center gap-lg px-md py-xxxl text-inverse lg:min-h-landing-hero lg:px-xxxl">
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
          <Link
            to="/"
            hash="features"
            variant="secondary"
            trailingIcon={ArrowRightIcon}
            className="focus-visible:outline-focus-inverse"
          >
            Explore features
          </Link>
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
