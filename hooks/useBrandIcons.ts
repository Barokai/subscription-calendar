"use client";

import { useSyncExternalStore } from "react";
import { getIconsVersion, subscribeToIcons } from "@/lib/icons";

/** Render the component and its children again when brand icons have arrived. */
export function useBrandIcons(): void {
  useSyncExternalStore(subscribeToIcons, getIconsVersion, getIconsVersion);
}
