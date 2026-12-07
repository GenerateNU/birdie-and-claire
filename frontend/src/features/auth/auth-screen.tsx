import type { ReactNode } from "react";

import { Box, Logo, Page, Text } from "@/design-system";

type AuthScreenProps = {
  title?: string;
  subtitle?: ReactNode;
  children: ReactNode;
};

/** The logo above a card, the frame every login and sign-up screen shares. */
export function AuthScreen({ title, subtitle, children }: AuthScreenProps) {
  return (
    <Page className="flex flex-col items-center justify-center gap-xl sm:gap-xxl">
      <Logo className="w-logo-header object-cover object-bottom" />
      <Box className="flex w-full max-w-auth-card flex-col gap-lg border bg-card p-lg sm:p-xxl">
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
