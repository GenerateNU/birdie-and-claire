import { Box, ExternalLink, Link, Logo } from "@/design-system";
import { shoppingUrl, STORE_URL } from "@/lib/shopping-url";

const navItemClasses = "text-label-m uppercase focus-ring";

type LandingHeaderProps = {
  signedIn: boolean;
};

export function LandingHeader({ signedIn }: LandingHeaderProps) {
  return (
    <header className="z-10 flex flex-col gap-md border-b bg-card p-md lg:sticky lg:top-0 lg:flex-row lg:items-center lg:justify-between lg:px-xxxl lg:py-xxl">
      <Box className="flex flex-col items-start gap-md lg:flex-row lg:items-center lg:gap-xxxl">
        <Link to="/" className="focus-ring">
          <Logo className="h-logo-header w-logo-header object-cover object-bottom" />
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-lg gap-y-xs lg:gap-xxl">
          <Link to="/" aria-current="page" className="text-label-l-strong uppercase focus-ring">
            Home
          </Link>
          <Link to="/" hash="features" className={navItemClasses}>
            Features
          </Link>
          <ExternalLink href={shoppingUrl(STORE_URL)} className={navItemClasses}>
            Birdie & Claire website
          </ExternalLink>
        </nav>
      </Box>
      <Box className="flex items-center gap-lg">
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
