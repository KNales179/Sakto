// Keeping what matters in the part of the map the sheet doesn't cover.

/** The easeTo offset that puts a followed point in the middle of the map left above the sheet. */
export const followOffset = (coveredBelowPx: number): [number, number] => [0, -Math.round(coveredBelowPx / 2) || 0]
