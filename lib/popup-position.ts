const MARGIN = 8;
const GAP = 24;

/**
 * Top left corner of a popup that belongs to a point on the screen: centered above it, below it if there
 * is more room, and always inside the window.
 */
export function getPopupPosition(
  anchor: { x: number; y: number },
  popup: { width: number; height: number },
  viewport: { width: number; height: number }
): { left: number; top: number } {
  const clamp = (value: number, max: number) => Math.max(MARGIN, Math.min(value, max - MARGIN));
  const above = anchor.y - GAP - popup.height;
  const fitsAbove = above >= MARGIN;
  const roomierBelow = viewport.height - anchor.y > anchor.y;
  return {
    left: clamp(anchor.x - popup.width / 2, viewport.width - popup.width),
    top: clamp(fitsAbove || !roomierBelow ? above : anchor.y + GAP, viewport.height - popup.height),
  };
}
