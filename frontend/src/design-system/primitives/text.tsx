import type { HTMLAttributes } from "react";
import { joinClasses } from "@/design-system/utils/join-classes";

const variants = {
  display: { tag: "h1", className: "font-serif text-display" },
  headline: { tag: "h2", className: "font-serif text-heading-l" },
  heading: { tag: "h1", className: "font-serif text-heading-m" },
  subheading: { tag: "h2", className: "text-heading-s" },
  "heading-l": { tag: "h1", className: "font-serif text-heading-l" },
  "heading-m": { tag: "p", className: "font-serif text-heading-m" },
  "heading-m-italic": { tag: "p", className: "font-serif text-heading-m-italic italic" },
  "body-l": { tag: "p", className: "text-body-l" },
  "body-m": { tag: "p", className: "text-body-m" },
  "label-l-strong": { tag: "p", className: "text-label-l-strong uppercase" },
  "label-m": { tag: "p", className: "text-label-m uppercase" },
  "label-s": { tag: "p", className: "text-label-s uppercase" },
  body: { tag: "p", className: "text-body-m" },
  caption: { tag: "span", className: "text-body-s" },
} as const;

type TextVariant = keyof typeof variants;

type TextTag = "h1" | "h2" | "h3" | "p" | "span";

type TextProps = HTMLAttributes<HTMLElement> & {
  variant: TextVariant;
  /** Overrides the variant's tag, for a heading that sits at a different level on its page. */
  as?: TextTag;
};

export function Text({ variant, as, className, ...props }: TextProps) {
  const { tag, className: variantClassName } = variants[variant];
  const Tag = as ?? tag;
  const classes = joinClasses(variantClassName, className);

  return <Tag className={classes} {...props} />;
}
