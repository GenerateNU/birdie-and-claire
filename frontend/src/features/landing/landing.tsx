import { useRef } from "react";
import heroPhoto from "@/design-system/assets/landing/hero.jpg";
import { Box, Link, Text } from "@/design-system";
import { FeatureSections } from "@/features/landing/feature-sections";
import { FeatureThread } from "@/features/landing/feature-thread";
import { LandingHeader } from "@/features/landing/landing-header";
import { useParallax } from "@/features/landing/use-parallax";

type LandingProps = {
  signedIn: boolean;
};

export function Landing({ signedIn }: LandingProps) {
  const threadRef = useRef<HTMLDivElement>(null);

  return (
    <Box className="flex min-h-screen flex-col">
      <LandingHeader signedIn={signedIn} />
      <main className="flex flex-1 flex-col">
        <Hero signedIn={signedIn} />
        <Box
          id="features"
          ref={threadRef}
          className="relative overflow-x-clip lg:scroll-mt-[calc(theme(spacing.xxxl)*2)]"
        >
          <FeatureThread containerRef={threadRef} />
          <Box className="px-md pb-landing-features-end pt-landing-features lg:px-xxxl">
            <Box data-thread="column" className="mx-auto w-full max-w-landing-features">
              <FeatureSections signedIn={signedIn} />
            </Box>
          </Box>
          <ClosingBand signedIn={signedIn} />
        </Box>
      </main>
    </Box>
  );
}

type HeroProps = {
  signedIn: boolean;
};

function Hero({ signedIn }: HeroProps) {
  const photoRef = useParallax<HTMLImageElement>({ strength: 0.08, maxShift: 48, mode: "crop" });

  return (
    <Box className="relative flex flex-1 flex-col items-center justify-center gap-lg px-md py-xxxl overflow-hidden text-inverse lg:min-h-landing-hero lg:px-xxxl">
      {/* Figma crops 72px from the top at 1512px wide. Keep the model at 70% across on narrow
          screens and clamp the drift to the part of the photo outside the frame. */}
      <img
        ref={photoRef}
        src={heroPhoto}
        alt=""
        className="absolute inset-0 size-full object-cover object-[70%_clamp(100%,calc(-4.76vw_+_var(--parallax-y,0px)),0%)]"
      />
      <Box className="absolute inset-0 bg-photo-overlay" />
      {/* Figma's hero text is 1054px wide, about the feature column, so the title fits on one line. */}
      <Box className="relative flex w-full max-w-landing-features flex-col items-center gap-xxl">
        <Box className="flex flex-col items-center gap-xs text-center">
          <Text variant="display" className="max-lg:text-heading-l">
            Meet Birdie & Claire’s closet curator
          </Text>
          <Text variant="body-l">
            A personalized digital look-book that helps you visualize outfit ideas: create your own
            outfits from scratch, get occasion-based styling, and save outfits you love to look back
            on at any time. Ready to get started?
          </Text>
        </Box>
        {!signedIn && (
          <Link
            to="/login"
            search={{ mode: "signup" }}
            variant="secondary"
            className="focus-visible:outline-focus-inverse"
          >
            Create account
          </Link>
        )}
      </Box>
    </Box>
  );
}

type ClosingBandProps = {
  signedIn: boolean;
};

// Not positioned, so the thread is painted over its dark ground and the hangers show. A `relative`,
// a transform, or a scroll reveal here would cover them.
function ClosingBand({ signedIn }: ClosingBandProps) {
  return (
    <Box
      data-thread="band"
      className="flex flex-col items-center bg-primary px-md pb-landing-band-bottom pt-landing-band-top text-inverse"
    >
      <Box data-thread="band-copy" className="flex flex-col items-center gap-xl text-center">
        <Box className="flex flex-col gap-xs">
          <Text variant="headline" className="max-lg:text-heading-m">
            Ready to get started?
          </Text>
          <Text variant="body-l">Visualize your next outfit.</Text>
        </Box>
        {!signedIn && (
          <Link
            to="/login"
            search={{ mode: "signup" }}
            variant="secondary"
            className="focus-visible:outline-focus-inverse"
          >
            Create account
          </Link>
        )}
      </Box>
    </Box>
  );
}
