import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findBrandIcons, MAX_ICON_KEYS } from "../brand-icons";

describe("findBrandIcons", () => {
  it("returns known icons only", () => {
    const icons = findBrandIcons(["netflix", "no such brand", "nosuchbrand", "", "constructor"])!;
    expect(Object.keys(icons)).toEqual(["netflix"]);
    expect(icons.netflix.svg).toContain("<svg ");
    expect(icons.netflix.hex).toMatch(/^[0-9A-F]{6}$/);
  });

  it("rejects anything but a list of texts", () => {
    expect([null, {}, "netflix", [1], Array(MAX_ICON_KEYS + 1).fill("a")].map(findBrandIcons)).toEqual(Array(5).fill(null));
  });
});

describe("getServiceIcon", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.stubGlobal("window", {});
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (_: string, init: { body: string }) => Response.json(findBrandIcons(JSON.parse(init.body))));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("loads all icons of a render with one request and reports their arrival", async () => {
    const { getServiceIcon, getServiceColor, subscribeToIcons } = await import("../icons");
    const listener = vi.fn();
    subscribeToIcons(listener);
    const seeded = getServiceColor("Netflix");
    expect([getServiceIcon("Netflix Premium"), getServiceIcon("Fitti"), getServiceIcon("!")]).toEqual([null, null, null]);
    await vi.runAllTimersAsync();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getServiceIcon("Netflix Premium")).toEqual(findBrandIcons(["netflix"])!.netflix);
    expect(getServiceColor("Netflix")).not.toBe(seeded);
    expect(getServiceIcon("Fitti")).toBeNull();
    await vi.runAllTimersAsync();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("tries again after a failure, but only on the next render", async () => {
    const { getServiceIcon } = await import("../icons");
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    getServiceIcon("Spotify");
    await vi.runAllTimersAsync();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getServiceIcon("Spotify")).toBeNull();
    await vi.runAllTimersAsync();
    expect(getServiceIcon("Spotify")?.hex).toBeTruthy();
  });
});
