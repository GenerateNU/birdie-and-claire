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
    // The spacer sizes the header and hero together, independent of the features below.
    <Box className="grid grid-rows-[auto_1fr_auto] before:pointer-events-none before:col-start-1 before:row-span-2 before:row-start-1 before:h-[100dvh] [html:has(&)]:overscroll-y-none">
      <LandingHeader signedIn={signedIn} />
      <main className="col-start-1 row-span-2 row-start-2 grid min-w-0 grid-rows-subgrid">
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
    // Even on ultrawide screens, the crop needs enough height to fit the model's head.
    <Box className="relative flex min-h-[22vw] flex-col items-center justify-center gap-lg overflow-hidden px-md py-xxxl text-inverse lg:px-xxxl">
      {/* Clamp the drift to the photo edges and keep the model's head inside the crop. */}
      <img
        ref={photoRef}
        src={heroPhoto}
        alt=""
        className="absolute inset-0 size-full object-cover object-[70%_clamp(100%,clamp(-7.8vw,calc(18%_+_var(--parallax-y,0px)),calc(100%_+_51vw)),0px)]"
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
