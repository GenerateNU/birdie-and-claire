type TypeStyle = [
  fontSize: string,
  config: { lineHeight: string; fontWeight: string; letterSpacing?: string },
];

export const FontFamily = {
  sans: ["Montserrat", "system-ui", "sans-serif"],
  serif: ["Newsreader", "Georgia", "serif"],
};

// Each key becomes a `text-<key>` class that sets size, line height, and weight. A class can't set
// the font family, so display, heading-l, and heading-m also need `font-serif`, and
// heading-m-italic needs `font-serif italic`; label-m, label-s, and overline are uppercase in Figma
// and need `uppercase`.
// Named after the Figma "B&C Type" styles.
export const TypeScale = {
  display: ["4.0625rem", { lineHeight: "1", fontWeight: "400" }],
  "heading-l": ["3.125rem", { lineHeight: "1.05", fontWeight: "400" }],
  "heading-m": ["2.25rem", { lineHeight: "1.1", fontWeight: "400" }],
  "heading-s": ["1.25rem", { lineHeight: "1.3", fontWeight: "600" }],
  "heading-m-italic": ["1.5rem", { lineHeight: "1.1", fontWeight: "400" }],
  "body-l": ["1rem", { lineHeight: "1.5", fontWeight: "400" }],
  "body-m": ["0.875rem", { lineHeight: "1.5", fontWeight: "400" }],
  "body-s": ["0.8125rem", { lineHeight: "1.45", fontWeight: "400" }],
  "label-l-strong": ["0.875rem", { lineHeight: "1", fontWeight: "600" }],
  "label-l": ["0.875rem", { lineHeight: "1", fontWeight: "500" }],
  "label-m": ["0.875rem", { lineHeight: "1.2", fontWeight: "400", letterSpacing: "0.05em" }],
  "label-s": ["0.8125rem", { lineHeight: "1", fontWeight: "500", letterSpacing: "0.05em" }],
  overline: ["0.75rem", { lineHeight: "1.3", fontWeight: "400", letterSpacing: "0.14em" }],
  // Figma has no named style for the loading screen's lines. Pair with `font-serif`.
  "loading-message": ["2.8125rem", { lineHeight: "1", fontWeight: "300" }],
} satisfies Record<string, TypeStyle>;
