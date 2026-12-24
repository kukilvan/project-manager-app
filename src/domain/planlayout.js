// The height of the drawing on «🗺 План»: what the window shows of its scrolling part, minus the rows that stay on the screen with the drawing.
// Pure, no DOM: src/app/views/planmodal.js measures the window and the rows and hands the result to the viewer's setHeight() (spec 11 § 2.6).

export const PLAN_HEIGHT = { min: 260, gap: 24 };   // px: the smallest drawing; what is left free for the margins between the rows

/** `visible` — the height of the scrolling part of the window; `row` — row 3; `strip` — the line of a switched-on tool; `panel` — the panel of the choice (0 when not shown) */
export function drawingHeight({ visible, row, strip = 0, panel = 0 }) {
  return Math.max(PLAN_HEIGHT.min, Math.floor(visible - row - strip - panel - PLAN_HEIGHT.gap));
}
