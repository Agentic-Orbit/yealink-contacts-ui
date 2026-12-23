---
name: Yealink Contacts Sync
description: Admin UI that routes contacts from a source to a Yealink phone, in light or dark.
colors:
  accent: "#244ff0"
  accent-hover: "#163bcb"
  accent-soft: "#eaf0ff"
  route-well: "#e8efff"
  bg: "#f5f7fc"
  surface: "#ffffff"
  text: "#132040"
  muted: "#53627d"
  border: "#dce3ef"
  control: "#bac6da"
  success: "#08755c"
  success-soft: "#e2f7ee"
  danger: "#b52438"
  danger-soft: "#fff0f1"
typography:
  display:
    fontFamily: "Manrope Variable, sans-serif"
    fontSize: "2rem"
    fontWeight: 780
    lineHeight: 1.25
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Manrope Variable, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 780
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Manrope Variable, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1.55
  label:
    fontFamily: "Manrope Variable, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 680
    lineHeight: 1.45
rounded:
  control: "9px"
  card: "16px"
  pill: "100px"
spacing:
  gutter: "24px"
  stack: "16px"
  section: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "9px 15px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
    textColor: "{colors.surface}"
  button-ghost:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "9px 15px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
    height: "43px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "24px"
  nav-active:
    backgroundColor: "{colors.accent-soft}"
    textColor: "#1945df"
    rounded: "10px"
---

# Design System: Yealink Contacts Sync

## Overview

**Creative North Star: "The Blue Route"**

The admin app is an office tool that follows the room: light by default in daylight, dark when the system or the administrator asks for it. An administrator follows contacts from a connected source, through local records and export rules, to a phonebook URL. The first screen names the next unfinished stop; later visits keep sync status and the same path visible.

Work surfaces sit on a cool canvas. Cobalt is reserved for the current action and the active stop. Manrope carries both titles and controls. Line icons come from Lucide, drawn at a consistent stroke. Appearance follows System, Light, or Dark, stored on the device and applied before the first paint.

**Key Characteristics:**
- One connected source-to-phone route, with one primary next step
- Cool canvas, raised surfaces, cobalt actions, teal success, in both themes
- Manrope throughout, with tabular numbers for counts and phone values
- Slim left navigation on desktop; a drawer on narrow screens

## Colors

Cool palette with a light and a dark reading: canvas, raised surfaces, cobalt action, teal completion, crimson failure. Dark mode keeps the same roles and lifts text, links, and semantic colors for contrast. The sign-in route illustration stays a saturated cobalt panel in both themes.

### Primary
- **Cobalt** (`#244ff0`): primary buttons, the current route stop, focus, and active navigation text.
- **Cobalt Hover** (`#163bcb`): hover fill for primary actions and route stops.
- **Route Well** (`#e8efff`): the dashboard path panel and the current-stop halo.

### Neutral
- **Ice Canvas** (`#f5f7fc`): page background.
- **Work Surface** (`#ffffff`): cards, sidebar, dialogs, and inputs.
- **Ink** (`#132040`): titles and body text.
- **Slate** (`#53627d`): supporting copy. Do not replace it with a lighter gray on white.
- **Line** (`#dce3ef`): card and row borders.
- **Control Edge** (`#bac6da`): input and ghost-button borders.

### Semantic
- **Teal** (`#08755c`) on **Mint** (`#e2f7ee`): active and successful states.
- **Crimson** (`#b52438`) on **Rose** (`#fff0f1`): errors and destructive actions.
- **Warning** (`#804700` on `#fff5db`): localhost and other reachability cautions.

### Dark
- **Canvas** (`#0f1626`) and **Surface** (`#182235`): page ground and cards, sidebar, dialogs, and inputs.
- **Ink** (`#eef3ff`) and **Slate** (`#b4c2de`): titles, body, and supporting copy.
- **Cobalt fill** (`#3d66f5`) with white labels for primary actions. Links and active navigation use `#9db4ff`.
- **Teal** (`#6ee0c0`) on `#14352e`, **crimson** (`#ff9aaa`) on `#3c1c26`, **warning** (`#f0c36a`) on `#3a2e14`.
- Toasts invert to a light fill with ink text so they stay readable on the dark canvas.

**The Cobalt Reserve Rule.** Cobalt marks the next action and the current stop. It is not a wash for whole pages.

**The Theme Choice Rule.** System follows the operating system. An explicit Light or Dark choice stays until the administrator changes it.

## Typography

**Display Font:** Manrope Variable
**Body Font:** Manrope Variable

Self-hosted Manrope is the only UI face. Code, XML, and name templates use the platform monospace stack.

### Hierarchy
- **Display** (780, 2rem, -0.035em): page titles. Narrow screens use 1.625rem.
- **Title** (780, 1.125rem, -0.02em): section headings.
- **Body** (500, 0.9375rem, 1.55): page copy, capped near 70ch.
- **Label** (680, 0.875rem): field labels, buttons, and route labels.

**The One Face Rule.** Do not introduce a second UI typeface. Monospace is only for code, URLs, and template expressions.

## Layout

Desktop uses a 244px navigation rail and a content column capped at 1360px. Page padding is 48px 4.4vw 64px. Below 900px the rail becomes a top bar and a left drawer. Below 680px the gutter tightens to 18px, forms stack to one column, and the dashboard route becomes a vertical path with the next step above it.

Dashboard columns split source activity and phonebook URLs, then stack under 1090px. Sign-in is a form column beside the route illustration; under 800px the illustration yields to a compact five-stop route above the form.

## Elevation & Depth

Surfaces are flat at rest. Depth comes from the ice canvas against white, a 1px border, and tonal route wells. Dialogs use one offset shadow: `0 24px 80px #0d235230`. Toasts use `0 6px 20px #12224820`.

**The Flat Work Surface Rule.** Cards do not combine a border with a wide soft shadow.

## Shapes

Controls use 9px corners. Cards and dialogs use 16px. Status pills are fully rounded; ordinary chips use 7px. Route stops are circles. The sign-in illustration panel uses 24px corners.

## Components

### Buttons
- **Shape:** 9px radius, minimum height 40px, 44px on narrow screens.
- **Primary:** cobalt fill, white label, hover `#163bcb`.
- **Ghost:** white fill, `#bac6da` border.
- **Danger:** rose fill and crimson label; the confirm dialog uses a solid crimson fill.
- **Focus:** 3px `#5175f6` outline, 3px offset.

### Chips
- Status pills include a 6px dot and a soft semantic fill.
- Neutral chips use `#eef2f8` and `#475875`.

### Cards / Containers
- White surface, 1px `#dce3ef` border, 16px radius, 24px padding.
- List rows separate with a top border rather than nested cards.

### Inputs / Fields
- White fill, 1px `#bac6da` border, 9px radius, 43px minimum height.
- Focus uses a cobalt border and a 2px `#aabfff` outline.
- Invalid fields use the crimson border. Placeholders use `#64718a`.

### Navigation
- Inactive links are `#475774`. Hover uses the ice canvas.
- The active link uses `#eaf0ff` and `#1945df`.
- Settings and About sit below a gap; Appearance, Language, the account row, and sign-out stay at the bottom of the rail. Sign-in offers the same Appearance control.

### Phonebook Route
- Five stops: Sources, Contacts, Profiles, Exported, Phone setup.
- The current stop is a filled cobalt circle. Completed connectors use cobalt. On narrow screens the connector is a 2px `#3d5fd4` vertical line.
- Sign-in carries the same source-to-phone idea: a full route panel on desktop, a compact five-stop line on mobile.

## Do's and Don'ts

### Do:
- **Do** keep one primary next step on the dashboard, derived from real source, contact, and export counts.
- **Do** keep the source-to-phone route visible on sign-in and on the dashboard, including narrow screens.
- **Do** use Manrope, Lucide line icons, and the light and dark tokens above.
- **Do** keep phonebook URLs copyable and say when localhost will not work for a desk phone.

### Don't:
- **Don't** infer that a phone has fetched the phonebook. The app only knows the export and the URL.
- **Don't** hide setup behind totals alone. The next unfinished stop stays named.
- **Don't** use kickers above headings, gradient text, or decorative glass.
- **Don't** restyle the standalone German CSV converter as part of this admin system.
