import * as simpleIcons from "simple-icons";

export interface BrandIcon {
  svg: string;
  hex: string; // brand color without #
}

/** More than any calendar or import file needs at once */
export const MAX_ICON_KEYS = 1000;

const icons = simpleIcons as unknown as Record<string, { svg: string; hex: string }>;

/**
 * Icons for the given keys (e.g. "netflix"); keys without an icon are left out.
 * Server only: the library with all icons is several megabytes.
 */
export function findBrandIcons(keys: unknown): Record<string, BrandIcon> | null {
  if (!Array.isArray(keys) || keys.length > MAX_ICON_KEYS || !keys.every((key) => typeof key === "string")) {
    return null;
  }
  const found: Record<string, BrandIcon> = {};
  for (const key of keys.filter((k) => /^[a-z0-9]+$/.test(k))) {
    const exportName = `si${key[0].toUpperCase()}${key.slice(1)}`;
    if (Object.hasOwn(icons, exportName)) {
      const { svg, hex } = icons[exportName];
      found[key] = { svg, hex };
    }
  }
  return found;
}
