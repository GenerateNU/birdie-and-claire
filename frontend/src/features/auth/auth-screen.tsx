import type { ReactNode } from "react";

import { Box, Logo, Page, Text } from "@/design-system";

type AuthScreenProps = {
  title?: string;
  subtitle?: ReactNode;
  /** `form` is the login and sign-up cards' fixed width. `content` fits the card to what's in it, as
   * Figma's Verified frame does. */
  cardWidth?: "form" | "content";
  children: ReactNode;
};

/** The logo above a card, the frame every login and sign-up screen shares. */
export function AuthScreen({ title, subtitle, cardWidth = "form", children }: AuthScreenProps) {
  return (
    <Page className="flex flex-col items-center justify-center gap-xxl">
      <Logo className="h-logo-auth w-logo-auth object-cover object-bottom" />
      <Box
        className={`flex flex-col gap-lg border bg-card p-xxl ${cardWidth === "form" ? "w-full max-w-auth-card" : "max-w-full"}`}
      >
        {(title || subtitle) && (
          <Box className="flex flex-col gap-xs">
            {title && (
              <Text variant="heading" className="text-center">
                {title}
              </Text>
            )}
            {subtitle && (
              <Text variant="body-m" className="text-center text-secondary">
                {subtitle}
              </Text>
            )}
          </Box>
        )}
        {children}
      </Box>
    </Page>
  );
}
