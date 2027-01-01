// The height of the drawing on «🗺 План»: what the window shows of its scrolling part, minus the rows that stay on the screen with the drawing.
// The panel of the choice is not one of them: it pushes the drawing down and the screen scrolls to the drawing (idea 036).
// Pure, no DOM: src/app/views/planmodal.js measures the window and the rows and hands the result to the viewer's setHeight() (spec 11 § 2.6);
// visibleMiddle() — where a found point is put, so it is seen while the rows above push the drawing down.

export const PLAN_HEIGHT = { min: 260, gap: 24 };   // px: the smallest drawing; what is left free for the margins between the rows

/** `visible` — the height of the scrolling part of the window; `row` — row 3; `strip` — the line of a switched-on tool */
export function drawingHeight({ visible, row, strip = 0 }) {
  return Math.max(PLAN_HEIGHT.min, Math.floor(visible - row - strip - PLAN_HEIGHT.gap));
}

/** The middle of the part of the drawing that is on the screen, from the drawing's top; `drawing` and `screen` — { top, bottom } in px. At least 60 px down when almost nothing of it is seen */
export const visibleMiddle = (drawing, screen) => Math.max(60, (Math.max(drawing.top, screen.top) + Math.min(drawing.bottom, screen.bottom)) / 2 - drawing.top);
