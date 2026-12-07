import { useEffect, useState } from "react";

import { Box, ExternalLink, Link, Logo } from "@/design-system";
import { featuresScroll } from "@/features/landing/features-scroll";
import { shoppingUrl, STORE_URL } from "@/lib/shopping-url";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

const navItemClasses =
  "text-label-m uppercase underline-offset-4 hover:underline focus-ring motion-safe:transition-colors";

type LandingHeaderProps = {
  signedIn: boolean;
};

export function LandingHeader({ signedIn }: LandingHeaderProps) {
  const reduceMotion = usePrefersReducedMotion();
  // The sticky header casts a shadow once the page scrolls under it.
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function update() {
      setScrolled(window.scrollY > 0);
    }

    update();
    window.addEventListener("scroll", update, { passive: true });

    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    // Below lg the nav drops to its own row under the logo and buttons. At lg it sits between them.
    // The DOM follows the narrow order, so tabbing goes top to bottom there.
    <header
      className={`z-10 flex flex-wrap items-center gap-x-xl gap-y-md border-b bg-card p-md motion-safe:transition-shadow lg:sticky lg:top-0 lg:flex-nowrap lg:gap-xxxl lg:px-xxxl lg:py-xxl ${scrolled ? "lg:shadow-menu" : ""}`}
    >
      <Link to="/" className="focus-ring">
        <Logo className="h-logo-header w-logo-header object-cover object-bottom" />
      </Link>
      <Box className="ml-auto flex items-center gap-lg lg:order-last">
        {signedIn ? (
          <Link to="/profile" variant="secondary">
            My profile
          </Link>
        ) : (
          <>
            <Link to="/login" variant="secondary">
              Log in
            </Link>
            <Link to="/login" search={{ mode: "signup" }} variant="primary">
              Sign up
            </Link>
          </>
        )}
      </Box>
      <nav
        aria-label="Main"
        className="flex w-full flex-wrap items-center gap-x-lg gap-y-xs lg:w-auto lg:gap-xxl"
      >
        <Link to="/" aria-current="page" className="text-label-l-strong uppercase focus-ring">
          Home
        </Link>
        <Link
          to="/"
          hash="features"
          hashScrollIntoView={featuresScroll(reduceMotion)}
          className={navItemClasses}
        >
          Features
        </Link>
        <ExternalLink href={shoppingUrl(STORE_URL)} className={navItemClasses}>
          Birdie & Claire website
        </ExternalLink>
      </nav>
    </header>
  );
}
