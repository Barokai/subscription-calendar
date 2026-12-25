import { describe, expect, it } from "vitest";
import { getPopupPosition } from "../popup-position";

const popup = { width: 320, height: 240 };
const viewport = { width: 1280, height: 800 };

describe("getPopupPosition", () => {
  it.each([
    ["above the point", { x: 600, y: 500 }, { left: 440, top: 236 }],
    ["below it near the top", { x: 600, y: 100 }, { left: 440, top: 124 }],
    ["inside at the left edge", { x: 10, y: 500 }, { left: 8, top: 236 }],
    ["inside at the right edge", { x: 1270, y: 500 }, { left: 952, top: 236 }],
  ])("places the popup %s", (_, anchor, expected) => {
    expect(getPopupPosition(anchor, popup, viewport)).toEqual(expected);
  });

  it("keeps the top visible in a window that is too small", () => {
    expect(getPopupPosition({ x: 100, y: 150 }, popup, { width: 300, height: 200 })).toEqual({ left: 8, top: 8 });
  });
});
