import { useQuery } from "@tanstack/react-query";
import { useNavigate, type LinkProps } from "@tanstack/react-router";

import { listOutfitsOptions } from "@/api/generated/@tanstack/react-query.gen";
import fromABase from "@/design-system/assets/create-outfit/from-a-base.png";
import fromAnOccasion from "@/design-system/assets/create-outfit/from-an-occasion.png";
import fromScratch from "@/design-system/assets/create-outfit/from-scratch.png";
import { Box, CloseView, ImageOptionCard, PageHeader, Text } from "@/design-system";

type StartOption = {
  label: string;
  subtitle: string;
  src: string;
  fit: "cover" | "contain";
  to: LinkProps["to"];
};

const startOptions: StartOption[] = [
  {
    label: "From scratch",
    subtitle: "Pick every piece yourself",
    src: fromScratch,
    fit: "contain",
    to: "/create-outfit/build",
  },
  {
    label: "Create from saved outfit",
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
  const navigate = useNavigate();

  const { data: hasSavedOutfits = false } = useQuery({
    ...listOutfitsOptions({ query: { limit: 1 } }),
    select: (page) => page.items.length > 0,
  });

  // A base needs a saved outfit, so the card stays hidden until one is known to exist.
  const options = hasSavedOutfits
    ? startOptions
    : startOptions.filter((option) => option.to !== "/create-outfit/base");

  return (
    <Box className="flex min-h-screen flex-col">
      <PageHeader
        title="Create new outfit"
        logoTo="/"
        actions={null}
        leadingAction={<CloseView label="Close outfit chooser" home />}
      />
      {/* Centered in the space under the header, so the cards fit a laptop screen. 64px between the
          title and the cards is from Figma, past the end of the 48px space scale. */}
      <main className="flex flex-1 flex-col items-center justify-center gap-[64px] px-lg py-xxxl">
        <Box className="flex flex-col items-center gap-xs text-center">
          <Text variant="heading-l">How do you want to style it?</Text>
          <Text variant="body-l" className="text-secondary">
            Build from scratch, describe an occasion, or start from a saved outfit
          </Text>
        </Box>
        {/* 54px between cards, from Figma. */}
        <ul className="flex flex-wrap justify-center gap-[54px]">
          {options.map((option) => (
            <li key={option.label}>
              <ImageOptionCard
                label={option.label}
                subtitle={option.subtitle}
                src={option.src}
                fit={option.fit}
                size="lg"
                // Picking a card moves on, so none stays pressed.
                pressed={false}
                onPressedChange={() => void navigate({ to: option.to })}
              />
            </li>
          ))}
        </ul>
      </main>
    </Box>
  );
}
