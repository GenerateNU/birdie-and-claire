import slideCreate from "@/design-system/assets/landing/slide-create.png";
import slideOccasion from "@/design-system/assets/landing/slide-occasion.png";
import slideOwned from "@/design-system/assets/landing/slide-owned.png";
import slideSaved from "@/design-system/assets/landing/slide-saved.png";
import { Box, Link, Text } from "@/design-system";

const SECTIONS = [
  {
    title: "Get occasion based styling, for any event",
    description:
      "Have an event coming up, but unsure of what to wear? We’ve got you covered. Select or enter what occasion you’re going to and describe additional details to get tailored recommendations.",
    explore: "Explore occasion styling",
    image: slideOccasion,
    imageAlt: "The review step of a style by occasion request",
  },
  {
    title: "Create and edit your own outfit",
    description:
      "Ever thought of an outfit idea, but wasn’t sure how it’d look right in front of you? Use our outfit editor to create, visualize, and edit any ideas you have.",
    explore: "Explore outfit editor",
    image: slideCreate,
    imageAlt: "The outfit editor, with a top being swapped from the catalogue",
  },
  {
    title: "Look back at outfits you’ve saved",
    description:
      "Circle back to pieces for inspiration to always look back on. Create collections of different outfits to categorize your wardrobe pieces.",
    explore: "Explore collections",
    image: slideSaved,
    imageAlt: "Saved outfits grouped into collections",
  },
  {
    title: "Add Birdie & Claire items you own",
    description:
      "Add Birdie & Claire items that you already own to your wardrobe and find new ways to style them.",
    explore: "Explore catalogue",
    image: slideOwned,
    imageAlt: "The page for adding Birdie & Claire clothes you own",
  },
];

type FeatureSectionsProps = {
  signedIn: boolean;
};

export function FeatureSections({ signedIn }: FeatureSectionsProps) {
  return (
    <Box id="features" className="flex flex-col lg:scroll-mt-landing-header">
      {SECTIONS.map((section) => (
        <Box
          key={section.title}
          className="mx-auto flex w-full max-w-content-2xl flex-col gap-xl p-md lg:flex-row lg:items-center lg:gap-xxxl lg:p-xxxl"
        >
          <Box className="flex max-w-content-sm flex-col items-start gap-xxl">
            <Box className="flex flex-col gap-xs">
              <Text variant="display-section">{section.title}</Text>
              <Text variant="body-l">{section.description}</Text>
            </Box>
            {!signedIn && (
              <Link to="/login" search={{ mode: "signup" }} variant="primary">
                {section.explore}
              </Link>
            )}
          </Box>
          <img
            src={section.image}
            alt={section.imageAlt}
            className="w-full min-w-0 shadow-modal lg:flex-1"
          />
        </Box>
      ))}
    </Box>
  );
}
