import { Box, ExternalLink, Link, Logo } from "@/design-system";
import { featuresScroll } from "@/features/landing/features-scroll";
import { shoppingUrl, STORE_URL } from "@/lib/shopping-url";

const navItemClasses = "text-label-m uppercase focus-ring";

type LandingHeaderProps = {
  signedIn: boolean;
};

export function LandingHeader({ signedIn }: LandingHeaderProps) {
  return (
    // Below lg the nav drops to its own row under the logo and buttons. At lg it sits between them.
    <header className="z-10 flex flex-wrap items-center gap-x-xl gap-y-md border-b bg-card p-md lg:sticky lg:top-0 lg:flex-nowrap lg:gap-xxxl lg:px-xxxl lg:py-xxl">
      <Link to="/" className="focus-ring">
        <Logo className="h-logo-header w-logo-header object-cover object-bottom" />
      </Link>
      <nav
        aria-label="Main"
        className="order-last flex w-full flex-wrap items-center gap-x-lg gap-y-xs lg:order-none lg:w-auto lg:gap-xxl"
      >
        <Link to="/" aria-current="page" className="text-label-l-strong uppercase focus-ring">
          Home
        </Link>
        <Link
          to="/"
          hash="features"
          hashScrollIntoView={featuresScroll()}
          className={navItemClasses}
        >
          Features
        </Link>
        <ExternalLink href={shoppingUrl(STORE_URL)} className={navItemClasses}>
          Birdie & Claire website
        </ExternalLink>
      </nav>
      <Box className="ml-auto flex items-center gap-lg">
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
    </header>
  );
}
