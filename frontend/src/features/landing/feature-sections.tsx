import slideCreate from "@/design-system/assets/landing/slide-create.png";
import slideOccasion from "@/design-system/assets/landing/slide-occasion.png";
import slideOwned from "@/design-system/assets/landing/slide-owned.png";
import slideSaved from "@/design-system/assets/landing/slide-saved.png";
import { Box, Link, Text } from "@/design-system";
import { joinClasses } from "@/design-system/utils/join-classes";
import { useParallax } from "@/features/landing/use-parallax";
import { useSectionSnap } from "@/features/landing/use-section-snap";

const SECTIONS = [
  {
    title: "Get occasion based styling, for any event",
    description:
      "Have an event coming up, but unsure of what to wear? We’ve got you covered. Select or enter what occasion you’re going to and describe additional details to get tailored recommendations.",
    explore: "Explore occasion styling",
    image: slideOccasion,
    imageAlt: "The vibe step of a style by occasion request",
    imageSize: { width: 697, height: 453 },
  },
  {
    title: "Create and edit your own outfit",
    description:
      "Ever thought of an outfit idea, but wasn’t sure how it’d look right in front of you? Use our outfit editor to create, visualize, and edit any ideas you have.",
    explore: "Explore outfit editor",
    image: slideCreate,
    imageAlt: "The outfit editor, with a top being swapped from the catalogue",
    imageSize: { width: 668, height: 450 },
  },
  {
    title: "Look back at outfits you’ve saved",
    description:
      "Circle back to pieces for inspiration to always look back on. Create collections of different outfits to categorize your wardrobe pieces.",
    explore: "Explore collections",
    image: slideSaved,
    imageAlt: "Saved outfits grouped into collections",
    imageSize: { width: 697, height: 452 },
  },
  {
    title: "Add Birdie & Claire items you own",
    description:
      "Add Birdie & Claire items that you already own to your wardrobe and find new ways to style them.",
    explore: "Explore catalogue",
    image: slideOwned,
    imageAlt: "Picking Birdie & Claire clothes you own",
    imageSize: { width: 693, height: 450 },
  },
];

type FeatureSectionsProps = {
  signedIn: boolean;
};

export function FeatureSections({ signedIn }: FeatureSectionsProps) {
  const sectionsRef = useSectionSnap<HTMLDivElement>();

  return (
    <Box ref={sectionsRef} className="relative flex flex-col gap-landing-features">
      {SECTIONS.map((section, index) => (
        <Box
          key={section.title}
          data-thread="section"
          className={joinClasses(
            "reveal-on-scroll flex flex-col gap-xl lg:flex-row lg:items-center lg:gap-xxxl",
            index % 2 === 1 ? "lg:flex-row-reverse" : undefined,
          )}
        >
          <Box
            data-thread="copy"
            className="flex max-w-content-md flex-col items-start gap-xxl lg:min-w-0 lg:max-w-none lg:flex-1"
          >
            <Box className="flex flex-col gap-xs">
              <Text variant="headline" className="max-lg:text-heading-m">
                {section.title}
              </Text>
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

  // 2x exports cropped to the screen alone, so every one gets the same border and shadow here.
  // Two thirds of the row is Figma's 697px in its 1040px column. The width and height attributes
  // only reserve its shape while it loads.
  return (
    <img
      ref={ref}
      data-thread="image"
      src={image}
      alt={imageAlt}
      width={imageSize.width}
      height={imageSize.height}
      className="w-full min-w-0 border shadow-screenshot lg:w-2/3"
    />
  );
}
