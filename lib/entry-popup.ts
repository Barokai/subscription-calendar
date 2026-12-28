import type { Income } from "@/lib/incomes";
import type { Subscription } from "@/lib/subscriptions";

export type EntryRef = { kind: "subscription"; entry: Subscription } | { kind: "income"; entry: Income };

/** The one popup with the details of an entry: of the entry below the mouse, or of the selected one */
export type EntryPopup = EntryRef & { position: { x: number; y: number }; isSelected: boolean };

export function hoverEntry(popup: EntryPopup | null, target: EntryRef, position: EntryPopup["position"]): EntryPopup {
  return popup?.isSelected ? popup : { ...target, position, isSelected: false };
}

export function leaveEntry(popup: EntryPopup | null): EntryPopup | null {
  return popup?.isSelected ? popup : null;
}

/** Selects an entry, or closes the popup if it was selected. */
export function clickEntry(
  popup: EntryPopup | null,
  target: EntryRef,
  position: EntryPopup["position"]
): EntryPopup | null {
  const wasSelected = popup?.isSelected && popup.kind === target.kind && popup.entry.id === target.entry.id;
  return wasSelected ? null : { ...target, position, isSelected: true };
}
