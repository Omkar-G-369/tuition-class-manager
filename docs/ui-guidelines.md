# ClassPro UI foundations

## Colour

Use `bg-bg` for the page, `bg-surface` for cards, and `bg-field` for inputs.
Use `text-ink` for primary text and `text-ink-soft` for supporting text.
The brand uses teal with `bg-brand-tint` for quiet emphasis. Use
`text-brand-ink` on `bg-brand`. The brand scale runs from 50 to 900.

Use success for present, danger for absent, warning for late, and info for leave.
Each has a matching tint. Pair status colours with labels or icons.
Theme values live in `src/app/globals.css` and support light, dark and system settings.

## Type and spacing

The app loads the locally bundled Geist Latin font through `next/font/local`.
Devanagari falls back to Noto Sans Devanagari or the device's available system font.
Use `type-page` for page titles, `type-section` for section headings and
`text-caption` for short supporting labels. Keep body text at 16px.
Use spacing steps of 4, 8, 12, 16 and 24px. Use tabular numbers for aligned counts.

## Components

Use `surface-card` for grouped content and `interactive-card` for linked cards.
Use `hero-panel` for a page summary. Keep one clear primary action per form.
Use `field-control` and `focus-ring` for inputs. Primary actions need at least
48px touch targets. Keep labels visible and allow translated text to wrap.

## Motion

`page-enter` and `banner-enter` use short animations only when the user permits
motion. Apply motion to a small number of elements and avoid delaying interaction.
The existing reduced motion rules also cover transitions.

## Responsive review

Review English, Hindi and Marathi at 360px, 390px and 768px in both themes.
Check that tab labels stay on one line, form labels remain visible, and
keyboard focus stays clear of sticky navigation and attendance controls.
Attendance totals reflect the students shown on the current page and filter.
The save bar becomes sticky after the attendance summary reaches the top.

The light and dark text/surface and semantic text/tint token pairs measured
at least 5.5:1 contrast in the final palette. Check new colour pairs when
changing tokens.
