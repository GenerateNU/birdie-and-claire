import type { LinkProps } from "@tanstack/react-router";

import fromABase from "@/design-system/assets/create-outfit/from-a-base.png";
import fromAnOccasion from "@/design-system/assets/create-outfit/from-an-occasion.png";
import fromScratch from "@/design-system/assets/create-outfit/from-scratch.png";
import { Box, ImageOptionCard, PageHeader, Text } from "@/design-system";

type StartOption = {
  label: string;
  subtitle: string;
  src: string;
  fit: "cover" | "contain";
  to: LinkProps["to"];
};

// Figma always shows all three. With no saved outfits yet, the base picker says so and offers a
// blank start.
const startOptions: StartOption[] = [
  {
    label: "From scratch",
    subtitle: "Pick every piece yourself",
    src: fromScratch,
    fit: "contain",
    to: "/create-outfit/build",
  },
  {
    label: "From a saved outfit",
    subtitle: "Start from one of your saved outfits",
    src: fromABase,
    fit: "contain",
    to: "/create-outfit/base",
  },
  {
    label: "From an occasion",
    subtitle: "Let us know where you’re headed, and we’ll put together a look for you",
    src: fromAnOccasion,
    fit: "cover",
    to: "/create-outfit/occasion",
  },
];

/** Where a new outfit starts: an empty canvas, a saved outfit, or the occasion questions. */
export function CreateOutfitChooser() {
  return (
    <Box className="flex min-h-dvh flex-col">
      <PageHeader title="Create new outfit" logoTo="/profile/outfits" actions={null} />
      {/* Centered in the space under the header, so the cards fit a laptop screen. */}
      <main className="flex flex-1 animate-fade-in flex-col items-center justify-center gap-xl px-md py-xl md:gap-chooser-page md:px-lg md:py-xxxl">
        <Box className="flex flex-col items-center gap-xs text-center">
          <Text variant="heading-l" as="h2" className="max-md:text-heading-m">
            How do you want to style it?
          </Text>
          <Text variant="body-l" className="text-secondary">
            Build from scratch, start from a saved outfit, or describe an occasion
          </Text>
        </Box>
        <ul className="flex flex-wrap justify-center gap-lg md:gap-chooser-cards">
          {startOptions.map((option) => (
            <li key={option.label}>
              <ImageOptionCard
                label={option.label}
                subtitle={option.subtitle}
                src={option.src}
                fit={option.fit}
                size="lg"
                to={option.to}
              />
            </li>
          ))}
        </ul>
      </main>
    </Box>
  );
}
