/**
 * RSL Cards color palette.
 *
 * Every screen should take its colors from here instead of writing hex values,
 * so the app stays consistent. Contrast ratios are against `surface` (#1E2430)
 * unless noted; body text needs at least 4.5:1.
 *
 * Fills vs. text: the strong brand red and blue are for buttons and fills
 * (white text on them). On dark backgrounds, red or blue text uses the lighter
 * `dangerText` / `primaryText` shades, which stay readable.
 */
export const COLORS = {
  // Surfaces (darkest to lightest)
  background: "#0B0E13", // app background, deep blue-black (not pure black)
  surface: "#1E2430", // cards, inputs, panels
  surfaceRaised: "#29313F", // chips, pressed states, things on top of cards
  border: "#3A4456", // card and input borders, dividers

  // Text
  text: "#F4F6FA", // primary text, 14.4:1
  textSecondary: "#A7B0BE", // supporting text and values, 7.1:1
  textMuted: "#8A94A6", // labels, captions, placeholders, 5.1:1

  // Brand and actions
  brand: "#E8001C", // RSL red: logo, SELL, main call-to-action fills
  primary: "#2563EB", // BUY, selected states, primary fills
  primaryText: "#60A5FA", // blue links, icons and text on dark, 6.1:1
  primaryLight: "#60A5FA",

  // Status
  success: "#22C55E", // money in, profit, gains, 6.8:1
  danger: "#E8001C", // destructive fills
  dangerText: "#F87171", // losses, money out, errors as text, 5.6:1
  destructive: "#E8001C",
  warning: "#FBBF24", // grades, pending, highlights, 9.3:1
  secondary: "#0EA5E9",

  white: "#FFFFFF",
  black: "#000000",

  // Legacy names kept so existing screens keep working; values now follow
  // the palette above (cool slate instead of zinc).
  zinc50: "#F4F6FA",
  zinc100: "#E9EDF2",
  zinc200: "#D5DBE3",
  zinc300: "#C2C9D4",
  zinc400: "#A7B0BE",
  zinc500: "#8A94A6",
  zinc600: "#6B7587",
  zinc700: "#4A5466",
  zinc800: "#3A4456",
  zinc900: "#1E2430",
  zinc950: "#0B0E13",
};

/**
 * Type scale (system font: SF Pro on iOS, Roboto on Android).
 * Smallest text is 12; weights stop at 700. Use `tabular` for numbers that
 * line up in columns or change in place (prices, totals).
 */
export const TYPE = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: "700" as const, letterSpacing: -0.5 },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: "700" as const, letterSpacing: -0.3 },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: "700" as const },
  title3: { fontSize: 18, lineHeight: 24, fontWeight: "600" as const },
  headline: { fontSize: 16, lineHeight: 22, fontWeight: "600" as const },
  body: { fontSize: 16, lineHeight: 22, fontWeight: "400" as const },
  callout: { fontSize: 15, lineHeight: 20, fontWeight: "400" as const },
  subhead: { fontSize: 14, lineHeight: 19, fontWeight: "400" as const },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: "400" as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "500" as const },
  // Small uppercase section label, e.g. "TODAY'S ACTIVITY"
  overline: { fontSize: 12, lineHeight: 16, fontWeight: "600" as const, letterSpacing: 0.6, textTransform: "uppercase" as const },
  tabular: { fontVariant: ["tabular-nums" as const] },
};

export const ICON_SIZE = {
  sm: 16, // inline with caption/footnote text
  md: 20, // list rows, inputs, chips
  lg: 24, // headers, tab bar, primary actions
  xl: 32, // empty states, hero tiles
};

/** Durations in ms. Exits are faster than entrances. */
export const MOTION = {
  fast: 120, // press feedback
  base: 220, // fades, small moves
  slow: 320, // screen-level entrances, success states
  stagger: 40, // delay between list items entering (cap at ~8 items)
  spring: { damping: 18, stiffness: 260, mass: 0.9 },
};

/** Expands small tap targets to ~44pt without changing their look. */
export const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

/** Four corner radii only: chips/badges sm, inputs/buttons md, cards lg, sheets xl. */
export const RADIUS = {
  xs: 6, // small badges (grade, status)
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const SHADOWS = {
  sm: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  md: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  lg: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 15,
  },
  // Kept for older screens; colored glows are no longer used (see DESIGN.md),
  // so both are now the same neutral lift as `md`.
  glowPrimary: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  glowDestructive: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
};
