// A modal's width (`w-modal-<key>`), from Figma. The split modal is the large width.
export const ModalWidth = { sm: "30rem", md: "40rem", lg: "55rem" } as const;

// The photo beside a split modal's content (`w-modal-image`), from Figma.
export const ModalImageWidth = "22.5rem";

// The onboarding screens' widths (`w-onboarding-<key>`), from Figma's Get To Know You frames: the
// photo down the left, the welcome card, the answer rows, the stepper, and the Next button.
export const OnboardingWidth = {
  photo: "25rem",
  card: "36.9375rem",
  choices: "35.3125rem",
  stepper: "29.25rem",
  next: "12.5rem",
} as const;

// A side panel's fixed width (`w-side-panel`), from Figma: two small item cards, the gap between
// them, and the padding.
export const SidePanelWidth = "18.5rem";

// A menu's fixed width (`w-menu`), from Figma.
export const MenuWidth = "12.5rem";

// The Filter dropdown's fixed width (`w-filter-menu`), from Figma: 238px, which is 14.875rem at the
// default font size.
export const FilterMenuWidth = "14.875rem";

// The widest an empty state grows (`max-w-empty-state`), from Figma.
export const EmptyStateWidth = "25rem";

// The square behind an empty state's icon (`size-empty-state-icon`), from Figma.
export const EmptyStateIconSize = "3.5rem";

// The login and sign-up card's width (`max-w-auth-card`), from Figma's Login and Sign up frames.
export const AuthCardWidth = "27.5rem";

// Widths for page content, narrowest first. Each becomes `max-w-content-<key>` and
// `w-content-<key>`.
export const ContentWidth = {
  sm: "28rem",
  md: "36rem",
  lg: "42rem",
  xl: "56rem",
  "2xl": "83.6875rem",
} as const;

export const ScrollAreaHeight = "24rem";

// The thin scroll track (`.scrollbar-thin`), from Figma.
export const ScrollbarWidth = "4px";

// Fixed width and photo height of an image option card (`w-card-*`, `h-card-*`), from Figma: sm is
// for neckline, bottoms and shoes, lg for occasion and style vibe, xxs and xs for the Style
// Preferences modal's view and edit states. A fixed width makes long labels wrap instead of
// widening one card.
export const CardSize = {
  xxs: { width: "6.25rem", photoHeight: "6.25rem" },
  xs: { width: "7.5rem", photoHeight: "7.5rem" },
  sm: { width: "8.75rem", photoHeight: "8.75rem" },
  lg: { width: "14.75rem", photoHeight: "18.125rem" },
} as const;

// Fixed width and photo height of an item card (`w-item-*`, `h-item-*`), from Figma.
export const ItemCardSize = {
  md: { width: "11.25rem", photoHeight: "14.0625rem" },
  sm: { width: "7.5rem", photoHeight: "9.375rem" },
  xs: { width: "5rem", photoHeight: "5rem" },
} as const;

// Two rows of medium item cards and the gap between them (`h-item-grid`), from Figma: each row is
// the photo, the 8px gap, and a one-line name.
export const ItemGridHeight = "32.375rem";

// About how much of the screen's height a picker modal's header, tabs, buttons, and margin take,
// so its item grid (`h-item-grid-fit`) gets the rest of a short screen. On a phone, onboarding's Add
// Items modal also stacks its search and buttons and wraps its subtitle, which comes to about 430px,
// measured at 375px wide (`h-item-grid-fit-phone`).
export const ItemPickerReservedHeight = { DEFAULT: "18.75rem", phone: "26.875rem" } as const;

// The B&C stamp on an item card's photo (`size-stamp-*`), from Figma.
export const StampSize = { md: "3rem", sm: "2.25rem" } as const;

// An add tile's fixed size (`w-add-tile-*`, `h-add-tile-*`), from Figma. Lg matches the photo height
// of an image option card.
export const AddTileSize = {
  lg: { width: "12.25rem", height: "18.125rem" },
  sm: { width: "8.75rem", height: "8.75rem" },
} as const;

// A collection card's width and collage height (`w-collection`, `h-collection`), and the width of
// the collage's large image (`w-collage-main`), from Figma. The two stacked images take the rest.
export const CollectionCardSize = {
  width: "21.25rem",
  collageHeight: "15.9375rem",
  mainWidth: "13rem",
} as const;

// An outfit card's width and image height (`w-outfit`, `h-outfit`), and the large size of the
// single outfit view on the results screen (`w-outfit-lg`, `h-outfit-lg`), from Figma.
export const OutfitCardSize = {
  width: "15rem",
  imageHeight: "18.75rem",
  large: { width: "25rem", imageHeight: "31.25rem" },
} as const;

// The home hero's height and the photo's width (`h-hero`, `w-hero-photo`), from Figma.
export const HomeHeroSize = { height: "19.375rem", photoWidth: "27.0625rem" } as const;

// The landing page's feature sections, from Figma's long Features tab frame: the widest the column
// gets (`max-w-landing-features`), the room above the first section for the thread's heart
// (`pt-landing-features`), the space between sections (`gap-landing-features`), the space above
// the closing call to action (`mt-landing-cta`), and the space below its text at the end of the
// page (`pb-landing-cta`). The gaps are Figma's at its 1512px frame and shrink with the viewport so
// the thread still has room to curl.
export const LandingFeaturesSize = {
  width: "65rem",
  top: "clamp(4rem, 8vw, 7rem)",
  sectionGap: "clamp(3rem, 15vw, 14rem)",
  ctaGap: "clamp(3rem, 22vw, 20.875rem)",
  ctaBottom: "clamp(3rem, 18vw, 16.5625rem)",
} as const;

// A collection card on Home (`w-home-collection`, `h-home-collection`), its photo's width
// (`w-home-collection-photo`), and the padding around its text (`p-home-collection-text`), from
// Figma's Home frame. The Home frame draws its own card, not the collage in CollectionCardSize.
export const HomeCollectionCardSize = {
  width: "21.125rem",
  height: "10.625rem",
  photoWidth: "9.375rem",
  textPadding: "1.125rem",
} as const;

// A new store piece on Home (`w-home-product`, `h-home-product`), its padding (`p-home-product`),
// its tile's height (`h-home-product-tile`), and the product inside the tile
// (`w-home-product-image`, `h-home-product-image`), from Figma's Home frame. The height is Figma's
// 367px less its "4 colors" line, which the API has no data for.
export const HomeProductCardSize = {
  width: "16.375rem",
  height: "21.375rem",
  padding: "0.625rem",
  tileHeight: "17.5rem",
  imageWidth: "9.375rem",
  imageHeight: "14.125rem",
} as const;

// An outfit slot's width and photo heights (`w-outfit-slot`, `h-outfit-slot-*`), from Figma. The
// smallest photo height (`min-h-outfit-slot-photo`) isn't in Figma: it's a guess at the least a photo
// can shrink to and still show the piece, matching an extra-small item card's photo.
export const OutfitSlotSize = {
  width: "16.125rem",
  photoHeight: "10.5rem",
  emptyHeight: "13rem",
  minPhotoHeight: "5rem",
} as const;

// The thumbnail in a piece row (`w-row-thumbnail`, `h-row-thumbnail`), from Figma.
export const RowThumbnailSize = { width: "4rem", height: "5rem" } as const;

// How far a card's hover outline reaches past the card (`p-card-hover`, `-m-card-hover`), from
// Figma: 10px outside the whole card, which is 0.625rem at the default font size. A list pads itself
// by this much, so the outline stays inside it.
export const CardHoverOutlineWidth = "0.625rem";

// How far a card's overlays reach past its box (`inset-card-ring`, `inset-card-hover`), from Figma:
// a selected or picked photo's ring sits 6px outside the photo (4px gap plus 2px border), and the
// hover and selected outlines sit CardHoverOutlineWidth outside the whole card. The hover reach is
// derived, not set by hand, so it always equals the list's padding and margin.
export const CardOverlayInset = { ring: "-0.375rem", hover: `-${CardHoverOutlineWidth}` } as const;

// The space between rows of outfit cards (`gap-y-outfit-row`), from Figma: 20px, which is 1.25rem
// at the default font size. No spacing token has this value.
export const OutfitGridRowGap = "1.25rem";

export const ThumbnailSize = { width: "5.75rem", height: "7rem" } as const;

// The checkbox and radio box (`size-control`), from Figma.
export const ControlSize = "1.25rem";

// A progress stepper step's width (`w-step`), from Figma. The last step hugs its label.
export const StepWidth = "11.25rem";

// The selected radio's dot (`size-radio-dot`), from Figma.
export const RadioDotSize = "0.625rem";

// The text area's fixed box (`h-textarea`), from Figma.
export const TextAreaHeight = "7rem";

// A choice row's smallest height (`min-h-choice-row`), from Figma.
export const ChoiceRowHeight = "3.75rem";

// An option tile's fixed size (`w-tile`, `h-tile`), from Figma.
export const TileSize = { width: "10rem", height: "11rem" } as const;

// The icon on an option tile, for Phosphor's `size` prop.
export const TileIconSize = "2.75rem";

// The outfit editor's side panel (`w-editor-panel`), from Figma's editor frames: the Add Items
// panel right of the canvas, which fits two outfit slots side by side.
export const EditorPanelWidth = "37.5rem";

// The editor's help tour (`w-help-tour`, `px-help-tour-x`, `pt-help-tour-top`, `pb-help-tour-bottom`,
// `gap-help-tour`, `gap-help-tour-tight`), from Figma's Help tour frames: the frame's width, its
// padding, the gap between its rows, and the gap inside the title and the control row. No spacing
// token has these values. The demo takes its height from its width.
export const HelpTourSize = {
  width: "63.5625rem",
  paddingX: "3.25rem",
  paddingTop: "2.375rem",
  paddingBottom: "1.75rem",
  gap: "1.25rem",
  tightGap: "0.625rem",
} as const;

// A sidebar's width (`w-sidebar`, `w-sidebar-collapsed`), from Figma.
export const SidebarWidth = { expanded: "15rem", collapsed: "4.5rem" } as const;

// The page header's height (`h-page-header`), from Figma.
export const PageHeaderHeight = "5rem";

// The logo's box in the sidebar and the page header (`w-logo-*`, `h-logo-*`), from Figma. The image
// has an empty top edge that the box crops with `object-cover object-bottom`.
export const LogoSize = {
  sidebar: { width: "9.375rem", height: "2.9375rem" },
  header: { width: "11.25rem", height: "3.5625rem" },
  onboarding: { width: "20.75rem", height: "6.5625rem" },
} as const;

// The padding around the canvas inside its gray panel (`px-canvas-panel-x`,
// `py-canvas-panel-y`), from Figma's Builder Space: 56px at the sides, 20px above and below.
// No spacing token has these values.
export const CanvasPanelPadding = { x: "3.5rem", y: "1.25rem" } as const;

// The loading screen's rack (`w-loading-rack`, `h-loading-rack`, `ml-loading-rail`) and the gap the
// shirts hang over (`gap-loading-lines`), from Figma.
export const LoadingRackSize = {
  width: "21.125rem",
  height: "4.28125rem",
  railOffset: "1.1875rem",
  linesGap: "14.09375rem",
} as const;

// Each loading-screen shirt at rest (`w-/h-loading-shirt-<n>`, `ml-/mt-loading-shirt-<n>-x/y`), from
// Figma, numbered left to right as Figma names them.
export const LoadingShirtBox = {
  1: { x: "0rem", y: "-0.09375rem", width: "11.4375rem", height: "14.5625rem" },
  2: { x: "2.875rem", y: "0.15625rem", width: "11.125rem", height: "14.875rem" },
  3: { x: "5.375rem", y: "0.15625rem", width: "13.125rem", height: "16.125rem" },
  4: { x: "9.8125rem", y: "0.34375rem", width: "10.5625rem", height: "13.0625rem" },
  5: { x: "11.9375rem", y: "0.34375rem", width: "12.9375rem", height: "15.625rem" },
  6: { x: "15.5rem", y: "0.53125rem", width: "11.75rem", height: "14.3125rem" },
  7: { x: "18.625rem", y: "0rem", width: "11.4375rem", height: "14.5625rem" },
} as const;

// How far the loading screen's pieces move, from Figma. Motion variants read these, so no utilities.
export const LoadingMotionDistance = {
  railSettle: "0.34375rem",
  railSlides: ["3.09375rem", "6.25rem", "10rem"],
  shirtLift: "1.25rem",
  lastShirtDrop: "2.03125rem",
} as const;

export const AspectRatio = {
  portrait: "3 / 4",
  landscape: "3 / 2",
} as const;

// The create-outfit chooser's gaps, from Figma: 64px between the heading and the cards, 54px between
// the cards.
export const ChooserGap = { page: "4rem", cards: "3.375rem" } as const;

// The space between a checkbox list's rows, from Figma: 20px.
export const CheckboxListGap = "1.25rem";

// Where Figma puts a sidebar sub item's active tick: 21px from the row's left edge.
export const NavTickInset = "1.3125rem";

// The smallest a control's hit area gets on a touch screen, from the 44px touch-target guideline.
export const TouchTargetSize = "2.75rem";
