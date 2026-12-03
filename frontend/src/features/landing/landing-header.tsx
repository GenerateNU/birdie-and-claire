import { Box, ExternalLink, Link, Logo } from "@/design-system";
import { STORE_URL } from "@/features/navigation/app-sidebar";
import { shoppingUrl } from "@/lib/shopping-url";

const navItemClasses = "text-label-m uppercase focus-ring";

type LandingHeaderProps = {
  signedIn: boolean;
};

export function LandingHeader({ signedIn }: LandingHeaderProps) {
  return (
    <header className="flex items-center justify-between border-b bg-card px-xxxl py-xxl">
      <Box className="flex items-center gap-xxxl">
        <Link to="/" className="focus-ring">
          <Logo className="h-logo-header w-logo-header object-cover object-bottom" />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-xxl">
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
