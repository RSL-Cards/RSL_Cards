# RSL Cards mobile app: design rules

These rules keep every screen looking like one product. Follow them when you
add or change a screen. Tokens live in `src/constants/theme.ts`; shared
components live in `src/components/ui/`.

## Look and feel

- Dark, calm, data-first. Card photos and numbers are the hero; the UI around
  them stays neutral.
- Three accent colors, each with one job:
  - **Brand red** (`COLORS.brand`): the main action on a screen (sign in, save,
    record, confirm, Quick Sale) and SELL.
  - **Blue** (`COLORS.primary` for fills, `COLORS.primaryText` for text/icons):
    BUY, selected states, links.
  - **Green** (`COLORS.success`): money in, profit, gains. Losses and money out
    use `COLORS.dangerText` (light red) as text.
  - Amber (`COLORS.warning`) only for grades and "needs attention".
- No glows, neon, gradients behind content, or colored shadows.

## Color tokens (never write hex in a screen)

| Use | Token |
|---|---|
| Screen background | `COLORS.background` |
| Cards, inputs, panels | `COLORS.surface` |
| Chips, pressed states, things on cards | `COLORS.surfaceRaised` |
| Borders and dividers | `COLORS.border` |
| Main / secondary / muted text | `COLORS.text` / `COLORS.textSecondary` / `COLORS.textMuted` |

Third-party brand colors (eBay, PayPal, Venmo, Cash App, Zelle, Whatnot) may
stay as literal hex in their logo badges only.

## Typography

- System font only (SF Pro on iOS, Roboto on Android). Use `TYPE.*` styles.
- Smallest text is **12**. Weights: 400, 500, 600, 700. Never 800/900.
- ALL CAPS only for `TYPE.overline` section labels and small badges
  (grade, status). Buttons, titles and chips are sentence or title case.
- Numbers that line up or update (prices, totals) use `TYPE.tabular`.
- Money always goes through `src/utils/format.ts` (`formatMoney`,
  `formatMoneyShort`, `formatSignedMoney`, `formatPercent`).

## Spacing and shape

- 4/8 grid: 4, 8, 12, 16, 20, 24, 32. Screen side padding is 20.
- Radii: `RADIUS.xs` (6) badges, `RADIUS.sm` (8) chips, `RADIUS.md` (12)
  inputs and buttons, `RADIUS.lg` (16) cards, `RADIUS.xl` (24) sheets.
- Inputs and buttons are 48 tall; tap targets are at least 44×44.

## Icons

- Ionicons only (`@expo/vector-icons`). **No emoji anywhere in the UI**, and no
  text glyphs as icons ("✕", "✓", "+", "→", "⚠").
- Outline icons by default; the filled version only for an active tab.
- Sizes from `ICON_SIZE`: 16 inline, 20 rows and inputs, 24 headers and tabs.
- No letter avatars or initials standing in for card photos: use `CardThumb`.
  People (the dealer's own profile) may use an initial avatar.

## Shared components

| Need | Use |
|---|---|
| Anything tappable | `Tappable` (press scale + haptic). Not TouchableOpacity. |
| Icon-only button | `IconButton` (44×44, needs `label`) |
| Text button | `Button` (`primary` red, `buy` blue, `secondary`, `destructive`, `loading`) |
| Screen title bar | `ScreenHeader` (`size="large"` for tabs, `inline` + back/close elsewhere) |
| Card photo | `CardThumb` (5:7, outline placeholder) |
| Grade | `GradeBadge` ("PSA 10", "Raw") |
| Section heading | `SectionLabel` |
| Nothing to show | `EmptyState` (icon, one line, optional action) |
| Loading | `Skeleton` / `SkeletonRow`, not a bare spinner in the middle of a list |
| Enter animation | `FadeInView` (list rows pass `index` for a short stagger) |

## Motion

- Press feedback on everything tappable (Tappable does it).
- Lists and cards fade up into place once (`FadeInView`), staggered by 40ms,
  capped at 8 items.
- Success moments (sale recorded, card added) get `haptics.success()` and a
  short check-mark animation; errors get `haptics.error()`.
- Durations from `MOTION`; exits faster than entrances. Reduce Motion is
  respected by the shared components.

## Patterns

- Destructive actions (delete card, delete account) live in a detail screen or
  an overflow menu, styled `destructive`, never as a red icon on every row.
- Every list has an empty state and a loading state.
- Plain words in the UI. No internal or technical terms (BullMQ, SSE, OTP code
  is "verification code", "Production Suite"), no marketing filler.
- Errors say what happened and what to do next.

## First-run intro (`app/(auth)/intro.tsx`)

Decision record, December 2026.

- **Why:** a new user used to land on a sign-up wall without seeing what the
  app does. Collector apps (Cardstock) open with swipeable slides that show the
  payoff first. RSL's payoff is different: dealers log deals fast, see profit
  and list to eBay.
- **Layout (approved option A):** three swipeable slides. Each slide is a
  live-looking piece of our own UI on top of a card, one short headline, page
  dots, and one primary button. "Sign in" sits top right for returning users.
  Shown once, only when signed out; afterwards the app opens on the welcome
  screen as before.
- **Slides:** 1 "Log every buy and sell in seconds" (sale receipt with
  profit), 2 "Know your profit at every show" (show summary with a bar chart),
  3 "List to eBay in one tap" (listing ready with sold comps).
- **Card art is original** (`DemoSlab`): drawn in code, no real card photos,
  set names, grader or league logos, and fictional player names. Every number
  is sample data and the visuals are labelled as examples.
- **Rejected:** review stars or counts (we don't have them yet), a fake
  "free trial" button, auto-advancing slides, stock card photos from eBay.
- **Motion:** the visual rises and fades in when its slide is first shown, the
  active dot widens with the swipe. Both are skipped with Reduce Motion.

## Account setup after sign-up (`app/(auth)/onboarding/*`)

Decision record, December 2026.

- **Why:** the four setup steps were plain chip lists with a thin bar, no way
  back, and a three-tap carousel at the end. New dealers judge the product on
  these first screens.
- **Frame:** every step uses `OnboardingShell` (`src/components/onboarding/`):
  back button, four-segment progress (the current segment fills on entry),
  red overline naming the step, a large title, and a sticky footer with a
  one-line status ("3 categories selected") above the main button.
- **Steps:** 1 "What do you sell?" two-column `SelectTile`s with icons (hockey
  is a small SVG, Ionicons has none), Select all. 2 "Where do you sell?"
  `SelectRow`s grouped In person / Online, each with a one-line description.
  3 "How do buyers pay you?" tap a payment app to open its field; Skip sends
  no handles. 4 Finish: a green check that springs in with one ripple, the
  dealer's setup summary, and "How a deal works" in three steps.
- **Rules kept:** blue for selected, red for the main action, green for
  success; no glows or gradients; Reduce Motion skips every animation.
- **Values sent to the server are unchanged** (sport and channel strings).
