import { describe, expect, it } from "vitest";
import { clickEntry, hoverEntry, leaveEntry, type EntryRef } from "../entry-popup";
import type { Income } from "../incomes";
import type { Subscription } from "../subscriptions";

const netflix: EntryRef = { kind: "subscription", entry: { id: "1", name: "Netflix" } as Subscription };
const spotify: EntryRef = { kind: "subscription", entry: { id: "2", name: "Spotify" } as Subscription };
const salary: EntryRef = { kind: "income", entry: { id: "1", name: "Salary" } as Income };
const HERE = { x: 10, y: 20 };
const THERE = { x: 300, y: 400 };

describe("the popup with the details of an entry", () => {
  it("shows what the mouse is on, until it leaves", () => {
    const hovered = hoverEntry(null, netflix, HERE);
    expect(hovered).toEqual({ ...netflix, position: HERE, isSelected: false });
    expect(hoverEntry(hovered, salary, THERE)).toEqual({ ...salary, position: THERE, isSelected: false });
    expect(leaveEntry(hovered)).toBeNull();
    expect(leaveEntry(null)).toBeNull();
  });

  it.each([["an income", salary], ["another payment", spotify]])("stays with the selected entry while the mouse is on %s", (_, other) => {
    const selected = clickEntry(null, netflix, HERE);
    expect(selected).toEqual({ ...netflix, position: HERE, isSelected: true });
    expect(hoverEntry(selected, other, THERE)).toBe(selected);
    expect(leaveEntry(selected)).toBe(selected);
  });

  it("selects another entry with a click, and closes with a second one", () => {
    const selected = clickEntry(hoverEntry(null, netflix, HERE), netflix, HERE);
    expect(clickEntry(selected, netflix, THERE)).toBeNull();
    // The same id in the other table is another entry
    expect(clickEntry(selected, salary, THERE)).toEqual({ ...salary, position: THERE, isSelected: true });
  });
});
