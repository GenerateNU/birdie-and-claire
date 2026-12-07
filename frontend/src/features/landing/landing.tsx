import { useRef, useState } from "react";
import { ArrowRightIcon } from "@phosphor-icons/react";
import heroPhoto from "@/design-system/assets/landing/hero.jpg";
import { Box, Link, Text } from "@/design-system";
import { FeatureSections } from "@/features/landing/feature-sections";
import { FeatureThread } from "@/features/landing/feature-thread";
import { featuresScroll } from "@/features/landing/features-scroll";
import { LandingHeader } from "@/features/landing/landing-header";
import { useParallax } from "@/features/landing/use-parallax";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

type LandingProps = {
  signedIn: boolean;
};

export function Landing({ signedIn }: LandingProps) {
  const threadRef = useRef<HTMLDivElement>(null);

  return (
    <Box className="flex min-h-dvh flex-col">
      <LandingHeader signedIn={signedIn} />
      <main className="flex flex-1 flex-col">
        <Hero signedIn={signedIn} />
        <Box
          id="features"
          className="overflow-x-clip px-md pb-landing-cta pt-landing-features lg:scroll-mt-landing-header lg:px-xxxl"
        >
          <Box ref={threadRef} className="relative mx-auto w-full max-w-landing-features">
            <FeatureThread containerRef={threadRef} />
            <FeatureSections signedIn={signedIn} />
            <Box
              data-thread="cta-row"
              className="reveal-on-scroll relative mt-landing-cta flex flex-col items-start gap-xxl lg:flex-row lg:items-center lg:justify-between lg:px-lg"
            >
              <Box data-thread="cta-copy" className="flex flex-col gap-xs">
                <Text variant="heading-l" as="h2" className="max-lg:text-heading-m">
                  Ready to get started?
                </Text>
                <Text variant="body-l">Visualize your next outfit.</Text>
              </Box>
              {!signedIn && (
                <Link to="/login" search={{ mode: "signup" }} variant="primary" data-thread="cta">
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
  const photoRef = useParallax<HTMLImageElement>({ strength: 0.08, maxShift: 48, scale: 1.12 });
  const [photoLoaded, setPhotoLoaded] = useState(false);
  const reduceMotion = usePrefersReducedMotion();

  return (
    <Box className="relative flex flex-1 flex-col items-center justify-center gap-lg px-md py-xxxl overflow-hidden text-inverse lg:min-h-landing-hero lg:px-xxxl">
      <img
        ref={photoRef}
        src={heroPhoto}
        alt=""
        fetchPriority="high"
        onLoad={() => setPhotoLoaded(true)}
        className={`absolute inset-0 size-full object-cover transition-opacity duration-slow ${photoLoaded ? "opacity-100" : "opacity-0"}`}
      />
      <Box className="absolute inset-0 bg-photo-overlay" />
      <Box className="relative flex w-full flex-col items-center gap-xxl">
        <Box className="flex max-w-content-xl flex-col items-center gap-xs text-center">
          <Text variant="display" className="max-lg:text-heading-l">
            Meet Birdie & Claire’s closet curator
          </Text>
          <Text variant="body-l">
            A personalized digital lookbook that helps you visualize outfit ideas: create your own
            outfits from scratch, get occasion-based styling, and save outfits you love to look back
            on at any time. Ready to get started?
          </Text>
        </Box>
        <Box className="flex flex-col gap-xs">
          <Link
            to="/"
            hash="features"
            hashScrollIntoView={featuresScroll(reduceMotion)}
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
