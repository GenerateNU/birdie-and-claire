import slideCreate from "@/design-system/assets/landing/slide-create.png";
import slideOccasion from "@/design-system/assets/landing/slide-occasion.png";
import slideOwned from "@/design-system/assets/landing/slide-owned.png";
import slideSaved from "@/design-system/assets/landing/slide-saved.png";
import { Box, Link, Text } from "@/design-system";
import { joinClasses } from "@/design-system/utils/join-classes";
import { useParallax } from "@/features/landing/use-parallax";

const SECTIONS = [
  {
    title: "Get occasion based styling, for any event",
    description:
      "Have an event coming up, but unsure of what to wear? We’ve got you covered. Select or enter what occasion you’re going to and describe additional details to get tailored recommendations.",
    explore: "Explore occasion styling",
    image: slideOccasion,
    imageAlt: "The vibe step of a style by occasion request",
    imageSize: { width: 705, height: 460 },
  },
  {
    title: "Create and edit your own outfit",
    description:
      "Ever thought of an outfit idea, but wasn’t sure how it’d look right in front of you? Use our outfit editor to create, visualize, and edit any ideas you have.",
    explore: "Explore outfit editor",
    image: slideCreate,
    imageAlt: "The outfit editor, with a top being swapped from the catalogue",
    imageSize: { width: 674, height: 458 },
  },
  {
    title: "Look back at outfits you’ve saved",
    description:
      "Circle back to pieces for inspiration to always look back on. Create collections of different outfits to categorize your wardrobe pieces.",
    explore: "Explore collections",
    image: slideSaved,
    imageAlt: "Saved outfits grouped into collections",
    imageSize: { width: 705, height: 460 },
  },
  {
    title: "Add Birdie & Claire items you own",
    description:
      "Add Birdie & Claire items that you already own to your wardrobe and find new ways to style them.",
    explore: "Explore catalogue",
    image: slideOwned,
    imageAlt: "Picking Birdie & Claire clothes you own",
    imageSize: { width: 703, height: 460 },
  },
];

type FeatureSectionsProps = {
  signedIn: boolean;
};

export function FeatureSections({ signedIn }: FeatureSectionsProps) {
  return (
    <Box
      id="features"
      className="relative flex flex-col gap-xxxl lg:scroll-mt-landing-header xl:gap-landing-features"
    >
      {SECTIONS.map((section, index) => (
        <Box
          key={section.title}
          data-thread="section"
          className={joinClasses(
            "flex flex-col gap-xl xl:h-landing-feature xl:flex-row xl:items-center xl:gap-xxxl",
            index % 2 === 1 ? "xl:flex-row-reverse" : undefined,
          )}
        >
          <Box
            data-thread="copy"
            className="flex flex-col items-start gap-xxl xl:min-w-0 xl:flex-1"
          >
            <Box className="flex flex-col gap-xs">
              <Text variant="headline">{section.title}</Text>
              <Text variant="body-m">{section.description}</Text>
            </Box>
            {!signedIn && (
              <Link to="/login" search={{ mode: "signup" }} variant="primary">
                {section.explore}
              </Link>
            )}
          </Box>
          <FeatureImage {...section} />
        </Box>
      ))}
    </Box>
  );
}

type FeatureImageProps = {
  image: string;
  imageAlt: string;
  imageSize: { width: number; height: number };
};

function FeatureImage({ image, imageAlt, imageSize }: FeatureImageProps) {
  const ref = useParallax<HTMLImageElement>({ strength: 0.04, maxShift: 16 });

  // A 2x export with its drop shadow baked in. No width class at xl: one would override the width
  // attribute and render it at its 2x pixel size.
  return (
    <img
      ref={ref}
      data-thread="image"
      src={image}
      alt={imageAlt}
      width={imageSize.width}
      height={imageSize.height}
      className="min-w-0 max-xl:w-full xl:self-start"
    />
  );
}
