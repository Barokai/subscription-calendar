import type { BrandIcon } from "@/lib/brand-icons";

/** Icons by key; null if there is none. Keys that are missing here have not been loaded yet. */
const loaded = new Map<string, BrandIcon | null>();
const requested = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;
let timer: ReturnType<typeof setTimeout> | null = null;

/** Brands looked for inside longer names ("BMW iX1 Leasing"). Only unmistakable ones: no everyday words like "Box" or "Sky". */
export const BRANDS_IN_NAMES = new Set([
  "airbnb", "audi", "audible", "backblaze", "binance", "bitwarden", "bmw", "claude", "cloudflare", "coinbase", "crunchyroll",
  "dazn", "deezer", "digitalocean", "dropbox", "duolingo", "github", "gitlab", "google", "hbo", "hellofresh", "hetzner",
  "homeassistant", "hyundai", "icloud", "ikea", "jetbrains", "klarna", "komoot", "mastercard", "namecheap", "netflix",
  "netlify", "nordvpn", "patreon", "paypal", "peloton", "playstation", "porsche", "protonvpn", "renault", "revolut", "skoda",
  "spotify", "strava", "supabase", "surfshark", "tailscale", "teamviewer", "tesla", "toyota", "twitch", "uber", "vodafone",
  "volkswagen", "volvo", "youtube", "zalando",
]);

/** First names that are also brands; in this app they are people ("Tina" is a content management system). */
const FIRST_NAMES = new Set(["bruno", "charles", "fritz", "hugo", "iris", "jasmine", "julia", "ludwig", "max", "ray", "ruby", "tina"]);

/** Matches the names in simple-icons, e.g. "Amazon Prime" → "amazonprime". */
function toIconKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** All icons used in one render are loaded together. */
function requestIcon(key: string): void {
  if (typeof window === "undefined" || requested.has(key)) { return; }
  requested.add(key);
  timer ??= setTimeout(() => {
    timer = null;
    void loadIcons([...requested].filter((k) => !loaded.has(k)));
  }, 50);
}

async function loadIcons(keys: string[]): Promise<void> {
  try {
    const response = await fetch("/icons/brands", { method: "POST", body: JSON.stringify(keys) });
    if (!response.ok) { throw new Error(String(response.status)); }
    const icons: Record<string, BrandIcon> = await response.json();
    keys.forEach((key) => loaded.set(key, icons[key] ?? null));
    version++;
    listeners.forEach((listener) => listener());
  } catch {
    // Initials are shown instead; the next render tries again
    keys.forEach((key) => requested.delete(key));
  }
}

/** For useSyncExternalStore: render again when icons have arrived. */
export function subscribeToIcons(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getIconsVersion = (): number => version;

/**
 * Generate a deterministic hex color from a string (for fallback avatars).
 */
function seededColor(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
    hash |= 0;
  }
  const h = Math.abs(hash) % 360;
  // Use HSL with fixed saturation/lightness for a pleasing palette
  return hslToHex(h, 65, 50);
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, "0");
  };
  return `${f(0)}${f(8)}${f(4)}`;
}

/**
 * Get initials (up to 2 chars) from a service name.
 */
export function getInitials(name: string): string {
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [name.trim()];
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return words[0].slice(0, 2).toUpperCase();
}

/**
 * Look up a brand icon by service name.
 * Returns null if there is none or it is still loading; components use useBrandIcons() to render again.
 */
export function getServiceIcon(name: string): BrandIcon | null {
  if (!name) { return null; }

  // Try exact key first, then try stripping common suffixes, then known brands within the name
  const attempts = [
    name,
    name.replace(/\s+(premium|plus|pro|family|student|basic|standard|one|music|video|tv)\s*$/i, ""),
    ...name.split(/[^\p{L}\p{N}]+/u).filter((word) => BRANDS_IN_NAMES.has(word.toLowerCase())),
  ];

  for (const attempt of attempts) {
    const key = toIconKey(attempt);
    if (!key || FIRST_NAMES.has(key)) { continue; }
    const icon = loaded.get(key);
    if (icon) { return icon; }
    if (icon === undefined) { requestIcon(key); }
  }

  return null;
}

/**
 * Get brand color for a service name.
 * Returns the simple-icons hex if found, otherwise a seeded color.
 * Always returns a 6-char hex string WITHOUT the # prefix.
 */
export function getServiceColor(name: string, overrideColor?: string | null): string {
  if (overrideColor) {
    return overrideColor.replace("#", "");
  }
  const icon = getServiceIcon(name);
  return icon ? icon.hex : seededColor(name);
}

/**
 * Determine whether white or black text gives better contrast on a hex background.
 */
export function needsWhiteText(hex: string): boolean {
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5;
}
