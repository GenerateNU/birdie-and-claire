import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { Box, Logo, Page, Text } from "@/design-system";
import { AuthCardWidth } from "@/design-system/tokens/layout";
import { authCardResize, authRise, authStagger, authStepLeave } from "@/features/auth/auth-motion";

const MotionBox = motion.create(Box);

type AuthScreenProps = {
  /** Names what the card shows. A new step fades the old one out before its own parts rise in. */
  step: string;
  cardWidth: keyof typeof AuthCardWidth;
  children: ReactNode;
};

/** The logo above a card, the frame every login and sign-up screen shares. The card stays on screen
 * between steps and eases to each step's size. */
export function AuthScreen({ step, cardWidth, children }: AuthScreenProps) {
  const reducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [cardHeight, setCardHeight] = useState<number | null>(null);

  // Height can't ease to `auto`, so the card follows its content's measured height plus its borders.
  useLayoutEffect(() => {
    const card = cardRef.current;
    const content = contentRef.current;

    if (!card || !content) {
      return;
    }

    const observer = new ResizeObserver(() =>
      setCardHeight(content.offsetHeight + card.offsetHeight - card.clientHeight),
    );

    observer.observe(content);

    return () => observer.disconnect();
  }, []);

  return (
    <Page className="flex flex-col items-center justify-center gap-xxl">
      <AuthRise index={0}>
        <Logo className="h-logo-auth w-logo-auth object-cover object-bottom" />
      </AuthRise>
      <AuthRise index={1} className="max-w-full">
        <MotionBox
          ref={cardRef}
          className="max-w-full overflow-hidden border bg-card"
          initial={false}
          animate={{ width: AuthCardWidth[cardWidth], height: cardHeight ?? "auto" }}
          transition={reducedMotion ? { duration: 0 } : authCardResize}
        >
          <Box ref={contentRef} className="p-xxl">
            <AnimatePresence mode="wait" initial={false}>
              <MotionBox
                key={step}
                className="flex flex-col gap-lg"
                exit={reducedMotion ? undefined : authStepLeave}
              >
                {children}
              </MotionBox>
            </AnimatePresence>
          </Box>
        </MotionBox>
      </AuthRise>
    </Page>
  );
}

type AuthHeadingProps = {
  title: string;
  subtitle?: ReactNode;
};

/** A step's title, and the line under it, as the first part of the card to rise in. */
export function AuthHeading({ title, subtitle }: AuthHeadingProps) {
  return (
    <AuthRise index={0} className="flex flex-col gap-xs">
      <Text variant="heading" className="text-center">
        {title}
      </Text>
      {subtitle && (
        <Text variant="body-m" className="text-center text-secondary">
          {subtitle}
        </Text>
      )}
    </AuthRise>
  );
}

type AuthRiseProps = {
  /** Its place in the order parts rise in, starting at 0. */
  index: number;
  className?: string;
  children: ReactNode;
};

export function AuthRise({ index, className, children }: AuthRiseProps) {
  const reducedMotion = useReducedMotion();

  return (
    <MotionBox
      className={className}
      variants={authRise}
      custom={index * authStagger}
      initial={reducedMotion ? false : "hidden"}
      animate="shown"
    >
      {children}
    </MotionBox>
  );
}
