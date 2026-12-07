import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

import { AvatarSize } from "./src/design-system/tokens/avatar-size";
import { BorderWidth } from "./src/design-system/tokens/border-width";
import {
  BackgroundColor,
  BorderColor,
  StatusColor,
  OutlineColor,
  TextColor,
} from "./src/design-system/tokens/color";
import { CornerRadius } from "./src/design-system/tokens/corner-radius";
import { FocusRing } from "./src/design-system/tokens/focus-ring";
import {
  AddTileSize,
  AspectRatio,
  AuthCardWidth,
  CanvasPanelPadding,
  CardHoverOutlineWidth,
  CardOverlayInset,
  CardSize,
  CheckboxListGap,
  ChooserGap,
  ChoiceRowHeight,
  CollectionCardSize,
  ContentWidth,
  ControlSize,
  EditorPanelWidth,
  EmptyStateIconSize,
  EmptyStateWidth,
  FilterMenuWidth,
  HelpTourSize,
  HomeCollectionCardSize,
  HomeHeroSize,
  HomeProductCardSize,
  ItemCardSize,
  ItemGridHeight,
  ItemPickerReservedHeight,
  LandingFeaturesSize,
  LoadingRackSize,
  LoadingShirtBox,
  LogoSize,
  NavTickInset,
  TouchTargetSize,
  MenuWidth,
  ModalImageWidth,
  ModalWidth,
  OnboardingWidth,
  OutfitCardSize,
  OutfitGridRowGap,
  OutfitSlotSize,
  PageHeaderHeight,
  RadioDotSize,
  RowThumbnailSize,
  ScrollAreaHeight,
  ScrollbarWidth,
  SidebarWidth,
  SidePanelWidth,
  StampSize,
  StepWidth,
  TextAreaHeight,
  ThumbnailSize,
  TileSize,
} from "./src/design-system/tokens/layout";
import { MotionDuration, MotionEasing, PressScale } from "./src/design-system/tokens/motion";
import { Opacity } from "./src/design-system/tokens/opacity";
import { Shadow } from "./src/design-system/tokens/shadow";
import { Spacing } from "./src/design-system/tokens/spacing";
import { FontFamily, TypeScale } from "./src/design-system/tokens/typography";

// The landing header at lg and up, where it's sticky: its logo, padding, and bottom border.
const easeOut = `cubic-bezier(${MotionEasing.join(",")})`;

const landingHeaderHeight = `calc(${LogoSize.header.height} + ${Spacing.xxl} * 2 + ${BorderWidth.DEFAULT})`;

export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    // Replaces Tailwind's default colors, spacing, type, radii, borders, and opacity, so only
    // design tokens produce those classes. Layout scales like w-full and h-screen keep their
    // defaults through extend below.
    colors: { transparent: "transparent", current: "currentColor", ...StatusColor },
    // Status colors work with any utility, like the defaults they replace.
    textColor: { transparent: "transparent", ...StatusColor, ...TextColor },
    backgroundColor: { transparent: "transparent", ...StatusColor, ...BackgroundColor },
    borderColor: { transparent: "transparent", ...StatusColor, ...BorderColor },
    outlineColor: OutlineColor,
    spacing: { 0: "0px", px: "1px", ...Spacing },
    borderRadius: CornerRadius,
    boxShadow: { none: "none", ...Shadow },
    borderWidth: { 0: "0px", ...BorderWidth },
    opacity: { 0: "0", 100: "1", ...Opacity },
    fontFamily: FontFamily,
    fontSize: TypeScale,
    extend: {
      transitionDuration: {
        DEFAULT: `${MotionDuration.fast}ms`,
        instant: `${MotionDuration.instant}ms`,
        fast: `${MotionDuration.fast}ms`,
        base: `${MotionDuration.base}ms`,
        slow: `${MotionDuration.slow}ms`,
      },
      transitionTimingFunction: { DEFAULT: easeOut, out: easeOut },
      scale: { press: String(PressScale) },
      // An inset ring over a 1px border draws a heavier border without changing the box's size, so a
      // checked or selected control doesn't nudge its content. Each tops up the 1px border to the
      // border token of the same name.
      ringWidth: {
        medium: `calc(${BorderWidth.medium} - ${BorderWidth.DEFAULT})`,
        thick: `calc(${BorderWidth.thick} - ${BorderWidth.DEFAULT})`,
      },
      // Enter animations for content that mounts in place of other content: a step, a panel, an
      // error line. They need no exit state, so a keyed remount is enough to play them.
      keyframes: {
        "fade-in": { from: { opacity: "0" } },
        "rise-in": { from: { opacity: "0", transform: "translateY(0.5rem)" } },
        "pop-in": { from: { opacity: "0", transform: "scale(0.8)" } },
        // A progress bar filling over a timed step. The caller sets the duration.
        "grow-x": { from: { transform: "scaleX(0)" }, to: { transform: "scaleX(1)" } },
      },
      animation: {
        "fade-in": `fade-in ${MotionDuration.base}ms ${easeOut} both`,
        "rise-in": `rise-in ${MotionDuration.base}ms ${easeOut} both`,
        "pop-in": `pop-in ${MotionDuration.fast}ms ${easeOut} both`,
      },
      width: {
        "modal-sm": ModalWidth.sm,
        "modal-md": ModalWidth.md,
        "modal-lg": ModalWidth.lg,
        "modal-image": ModalImageWidth,
        menu: MenuWidth,
        "filter-menu": FilterMenuWidth,
        "side-panel": SidePanelWidth,
        "card-xxs": CardSize.xxs.width,
        "card-xs": CardSize.xs.width,
        "card-sm": CardSize.sm.width,
        "card-lg": CardSize.lg.width,
        "item-md": ItemCardSize.md.width,
        "item-sm": ItemCardSize.sm.width,
        "item-xs": ItemCardSize.xs.width,
        "add-tile-lg": AddTileSize.lg.width,
        "add-tile-sm": AddTileSize.sm.width,
        collection: CollectionCardSize.width,
        "collage-main": CollectionCardSize.mainWidth,
        outfit: OutfitCardSize.width,
        "outfit-lg": OutfitCardSize.large.width,
        "hero-photo": HomeHeroSize.photoWidth,
        "home-collection": HomeCollectionCardSize.width,
        "home-collection-photo": HomeCollectionCardSize.photoWidth,
        "home-product": HomeProductCardSize.width,
        "home-product-image": HomeProductCardSize.imageWidth,
        "outfit-slot": OutfitSlotSize.width,
        "row-thumbnail": RowThumbnailSize.width,
        thumbnail: ThumbnailSize.width,
        tile: TileSize.width,
        step: StepWidth,
        control: ControlSize,
        "editor-panel": EditorPanelWidth,
        "help-tour": HelpTourSize.width,
        sidebar: SidebarWidth.expanded,
        "sidebar-collapsed": SidebarWidth.collapsed,
        "logo-sidebar": LogoSize.sidebar.width,
        "logo-header": LogoSize.header.width,
        "logo-onboarding": LogoSize.onboarding.width,
        "loading-rack": LoadingRackSize.width,
        ...Object.fromEntries(
          Object.entries(LoadingShirtBox).map(([key, box]) => [`loading-shirt-${key}`, box.width]),
        ),
        ...Object.fromEntries(
          Object.entries(OnboardingWidth).map(([key, value]) => [`onboarding-${key}`, value]),
        ),
        ...Object.fromEntries(
          Object.entries(ContentWidth).map(([key, value]) => [`content-${key}`, value]),
        ),
      },
      margin: {
        "onboarding-photo": OnboardingWidth.photo,
        "card-hover": CardHoverOutlineWidth,
        "landing-cta": LandingFeaturesSize.ctaGap,
        "loading-rail": LoadingRackSize.railOffset,
        ...Object.fromEntries(
          Object.entries(LoadingShirtBox).flatMap(([key, box]) => [
            [`loading-shirt-${key}-x`, box.x],
            [`loading-shirt-${key}-y`, box.y],
          ]),
        ),
      },
      gap: {
        "outfit-row": OutfitGridRowGap,
        "landing-features": LandingFeaturesSize.sectionGap,
        "loading-lines": LoadingRackSize.linesGap,
        "help-tour": HelpTourSize.gap,
        "help-tour-tight": HelpTourSize.tightGap,
        "chooser-page": ChooserGap.page,
        "chooser-cards": ChooserGap.cards,
        "checkbox-list": CheckboxListGap,
      },
      maxWidth: {
        "landing-features": LandingFeaturesSize.width,
        "auth-card": AuthCardWidth,
        "empty-state": EmptyStateWidth,
        ...Object.fromEntries(
          Object.entries(ContentWidth).map(([key, value]) => [`content-${key}`, value]),
        ),
      },
      height: {
        "card-xxs": CardSize.xxs.photoHeight,
        "card-xs": CardSize.xs.photoHeight,
        "card-sm": CardSize.sm.photoHeight,
        "card-lg": CardSize.lg.photoHeight,
        "item-md": ItemCardSize.md.photoHeight,
        "item-sm": ItemCardSize.sm.photoHeight,
        "item-xs": ItemCardSize.xs.photoHeight,
        "item-grid": ItemGridHeight,
        // The rest of the screen, at least a card photo tall and at most two rows. On a screen too
        // short for the photo, the modal scrolls.
        "item-grid-fit": `clamp(${ItemCardSize.md.photoHeight}, 100dvh - ${ItemPickerReservedHeight.DEFAULT}, ${ItemGridHeight})`,
        "item-grid-fit-phone": `clamp(${ItemCardSize.sm.photoHeight}, 100svh - ${ItemPickerReservedHeight.phone}, ${ItemGridHeight})`,
        "add-tile-lg": AddTileSize.lg.height,
        "add-tile-sm": AddTileSize.sm.height,
        collection: CollectionCardSize.collageHeight,
        outfit: OutfitCardSize.imageHeight,
        "outfit-lg": OutfitCardSize.large.imageHeight,
        hero: HomeHeroSize.height,
        "home-collection": HomeCollectionCardSize.height,
        "home-product": HomeProductCardSize.height,
        "home-product-tile": HomeProductCardSize.tileHeight,
        "home-product-image": HomeProductCardSize.imageHeight,
        "outfit-slot-photo": OutfitSlotSize.photoHeight,
        "outfit-slot-empty": OutfitSlotSize.emptyHeight,
        "row-thumbnail": RowThumbnailSize.height,
        thumbnail: ThumbnailSize.height,
        textarea: TextAreaHeight,
        tile: TileSize.height,
        "page-header": PageHeaderHeight,
        "logo-sidebar": LogoSize.sidebar.height,
        "logo-header": LogoSize.header.height,
        "logo-onboarding": LogoSize.onboarding.height,
        "loading-rack": LoadingRackSize.height,
        ...Object.fromEntries(
          Object.entries(LoadingShirtBox).map(([key, box]) => [`loading-shirt-${key}`, box.height]),
        ),
      },
      maxHeight: { "scroll-area": ScrollAreaHeight },
      minHeight: {
        "choice-row": ChoiceRowHeight,
        outfit: OutfitCardSize.imageHeight,
        "outfit-slot-photo": OutfitSlotSize.minPhotoHeight,
        // The landing hero fills the viewport below the sticky header, like the Figma frame.
        "landing-hero": `calc(100svh - ${landingHeaderHeight})`,
      },
      padding: {
        "canvas-panel-x": CanvasPanelPadding.x,
        "canvas-panel-y": CanvasPanelPadding.y,
        "help-tour-x": HelpTourSize.paddingX,
        "help-tour-top": HelpTourSize.paddingTop,
        "help-tour-bottom": HelpTourSize.paddingBottom,
        "card-hover": CardHoverOutlineWidth,
        "home-collection-text": HomeCollectionCardSize.textPadding,
        "home-product": HomeProductCardSize.padding,
        "landing-cta": LandingFeaturesSize.ctaBottom,
        "landing-features": LandingFeaturesSize.top,
      },
      // An anchor jump stops this far down, so the sticky header doesn't cover the section.
      scrollMargin: { "landing-header": landingHeaderHeight },
      inset: {
        "card-ring": CardOverlayInset.ring,
        "card-hover": CardOverlayInset.hover,
        "nav-tick": NavTickInset,
      },
      aspectRatio: AspectRatio,
      size: {
        control: ControlSize,
        "radio-dot": RadioDotSize,
        "empty-state-icon": EmptyStateIconSize,
        "stamp-md": StampSize.md,
        "stamp-sm": StampSize.sm,
        "avatar-sm": AvatarSize.sm,
        "avatar-md": AvatarSize.md,
        "avatar-lg": AvatarSize.lg,
      },
      outlineWidth: { "focus-ring": FocusRing.width },
      outlineOffset: { "focus-ring": FocusRing.offset },
    },
  },
  plugins: [
    plugin(({ addBase, addComponents, theme }) => {
      // An array, because an object can hold only one "@font-face" key.
      addBase([
        {
          "@font-face": {
            fontFamily: FontFamily.sans[0],
            // Emitted into src/index.css, so the path is relative to that file.
            src: 'url("./design-system/assets/fonts/Montserrat-Variable.ttf") format("truetype")',
            fontWeight: "100 900",
            fontDisplay: "swap",
          },
        },
        {
          "@font-face": {
            fontFamily: FontFamily.serif[0],
            src: 'url("./design-system/assets/fonts/Newsreader-Variable.ttf") format("truetype")',
            fontWeight: "200 800",
            fontDisplay: "swap",
          },
        },
        {
          "@font-face": {
            fontFamily: FontFamily.serif[0],
            src: 'url("./design-system/assets/fonts/Newsreader-Italic-Variable.ttf") format("truetype")',
            fontWeight: "200 800",
            fontStyle: "italic",
            fontDisplay: "swap",
          },
        },
        {
          "@keyframes reveal-on-scroll": {
            from: { opacity: "0", transform: `translateY(${Spacing.xl})` },
            to: { opacity: "1", transform: "none" },
          },
        },
        {
          body: {
            backgroundColor: BackgroundColor.background,
            fontFamily: FontFamily.sans.join(", "),
            color: TextColor.primary,
          },
        },
        // Onboarding's crossfade between steps, timed like the Figma prototype's. It's the app's
        // only view transition.
        {
          "::view-transition-old(root), ::view-transition-new(root)": {
            animationDuration: theme("transitionDuration.300"),
            animationTimingFunction: theme("transitionTimingFunction.out"),
          },
        },
      ]);

      addComponents({
        ".focus-ring:focus-visible": {
          outlineStyle: "solid",
          outlineWidth: FocusRing.width,
          outlineOffset: FocusRing.offset,
          outlineColor: OutlineColor.focus,
        },
        // Chrome ignores the ::-webkit-scrollbar rules once scrollbar-color is set, and the
        // standard properties can't make a track this thin, so only Firefox gets them.
        ".scrollbar-thin::-webkit-scrollbar": { width: ScrollbarWidth },
        ".scrollbar-thin::-webkit-scrollbar-thumb": {
          backgroundColor: BorderColor.DEFAULT,
          borderRadius: CornerRadius.full,
        },
        // Right-to-left puts the ellipsis first; .truncate-start-text keeps the text's own order.
        ".truncate-start": {
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          direction: "rtl",
          textAlign: "left",
        },
        ".truncate-start-text": { direction: "ltr", unicodeBidi: "isolate" },
        // On a touch screen a control's hit area grows to the touch-target size around its center,
        // while it keeps the size Figma draws. The relative here is a component class, so a caller's
        // absolute or fixed utility still wins.
        ".touch-target": { position: "relative" },
        "@media (pointer: coarse)": {
          ".touch-target::after": {
            content: '""',
            position: "absolute",
            left: "50%",
            top: "50%",
            width: `max(100%, ${TouchTargetSize})`,
            height: `max(100%, ${TouchTargetSize})`,
            transform: "translate(-50%, -50%)",
          },
        },
        // Fades and lifts an element in as it scrolls into view, driven by the scroll itself. Where
        // scroll-driven animations aren't supported, or motion is reduced, it simply shows.
        "@supports (animation-timeline: view())": {
          "@media (prefers-reduced-motion: no-preference)": {
            ".reveal-on-scroll": {
              animation: "reveal-on-scroll linear both",
              animationTimeline: "view()",
              animationRange: "entry 10% cover 35%",
            },
          },
        },
        "@supports not selector(::-webkit-scrollbar)": {
          ".scrollbar-thin": {
            scrollbarWidth: "thin",
            scrollbarColor: `${BorderColor.DEFAULT} transparent`,
          },
        },
      });
    }),
  ],
} satisfies Config;
