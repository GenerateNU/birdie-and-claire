import { ArrowRightIcon } from "@phosphor-icons/react";
import heroPhoto from "@/design-system/assets/landing/hero.jpg";
import threadCreate from "@/design-system/assets/landing/thread-create.svg";
import threadIntro from "@/design-system/assets/landing/thread-intro.svg";
import threadMain from "@/design-system/assets/landing/thread-main.svg";
import threadOccasion from "@/design-system/assets/landing/thread-occasion.svg";
import threadOutro from "@/design-system/assets/landing/thread-outro.svg";
import threadSaved from "@/design-system/assets/landing/thread-saved.svg";
import { Box, Link, Text } from "@/design-system";
import { FeatureSections } from "@/features/landing/feature-sections";
import { LandingHeader } from "@/features/landing/landing-header";

// The thread behind the feature sections, from Figma's long Features tab frame. Each piece is placed
// in px from the top left of the xl column, at the SVG's own size, so the column must keep Figma's
// geometry (LandingFeaturesSize) for the ends to meet the screenshots.
const THREAD = [
  { src: threadIntro, left: 100.5, top: 104.4, width: 1114.5, height: 350.1 },
  { src: threadOccasion, left: 134.3, top: 215.7, width: 183, height: 125 },
  { src: threadMain, left: -79.1, top: 451.5, width: 1125, height: 1578 },
  { src: threadCreate, left: 710.1, top: 795.9, width: 307.3, height: 149.5 },
  { src: threadSaved, left: -23.8, top: 1506, width: 324.2, height: 90.4 },
  { src: threadOutro, left: 350.4, top: 2485.6, width: 695.5, height: 373.7 },
];

type LandingProps = {
  signedIn: boolean;
};

export function Landing({ signedIn }: LandingProps) {
  return (
    <Box className="flex min-h-screen flex-col">
      <LandingHeader signedIn={signedIn} />
      <main className="flex flex-1 flex-col">
        <Hero signedIn={signedIn} />
        <Box className="overflow-x-clip px-md py-xxxl lg:px-xxxl xl:pb-landing-cta">
          <Box className="relative mx-auto w-full max-w-content-2xl xl:w-landing-features">
            {THREAD.map((piece) => (
              // Painted before the relative sections below, so the white gaps Figma cut into the
              // thread sit under the copy, as they do in Figma.
              <img
                key={piece.src}
                src={piece.src}
                alt=""
                width={piece.width}
                height={piece.height}
                className="pointer-events-none absolute hidden max-w-none xl:block"
                style={{ left: piece.left, top: piece.top }}
              />
            ))}
            <FeatureSections signedIn={signedIn} />
            <Box className="relative mt-xxxl flex flex-col items-start gap-xxl lg:flex-row lg:items-center lg:justify-between xl:mt-landing-cta xl:px-lg">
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
          </Box>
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
