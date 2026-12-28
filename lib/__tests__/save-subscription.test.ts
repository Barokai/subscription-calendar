import { describe, expect, it } from "vitest";
import { applyInput, type Subscription, type SubscriptionInput } from "../subscriptions";
import { planSave } from "../subscription-versioning";

const stored = (fields: Partial<Subscription> = {}): Subscription => ({
  id: "old", userId: "u", name: "Spotify", amount: 10, currency: "EUR", frequency: "monthly", paymentMethod: "bank",
  creditCardId: null, dayOfMonth: 5, color: "ff0000", category: "Music", startDate: "2026-01-01", endDate: null,
  createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", ...fields,
});
const input = (fields: Partial<SubscriptionInput> = {}): SubscriptionInput => ({
  name: "spotify", amount: 12, currency: "EUR", frequency: "monthly", dayOfMonth: 5, startDate: "2026-06-01", ...fields,
});

describe("planSave", () => {
  it("creates an entry that is not stored yet", () => {
    expect(planSave([], input())).toEqual({ action: "create" });
    expect(planSave([stored({ name: "Netflix" })], input())).toEqual({ action: "create" });
  });

  it("creates one-time expenses even if there is one with the same name and day", () => {
    expect(planSave([stored({ startDate: "2026-06-01" })], input({ frequency: "once" }))).toEqual({ action: "create" });
  });

  it("updates the entry with the same start, and keeps its category and color if there are no new ones", () => {
    const current = stored({ startDate: "2026-06-01" });
    expect(planSave([current], input())).toEqual({
      action: "update", current, input: { ...input(), category: "Music", color: "ff0000" },
    });
    expect(planSave([current], input({ category: "Music", color: "00ff00" }))).toMatchObject({ input: { color: "00ff00" } });
  });

  it("ends the previous version the day before the new one starts", () => {
    const current = stored({ endDate: "2026-12-31" });
    expect(planSave([current], input())).toEqual({ action: "replace", current, endDate: "2026-05-31" });
  });

  it.each([
    ["ends on the day the new one starts", { endDate: "2026-06-01" }, "replace"],
    ["has started only the day before", { startDate: "2026-05-31" }, "replace"],
    ["has ended the day before", { endDate: "2026-05-31" }, "create"],
    ["starts later", { startDate: "2026-06-02" }, "create"],
  ])("compares the days with a version that %s", (_, fields, action) => {
    expect(planSave([stored(fields)], input()).action).toBe(action);
  });
});

describe("planSave with several versions", () => {
  it("ends the one that runs when the new one starts, not a later one", () => {
    const running = stored({ endDate: "2026-08-31" });
    const later = stored({ id: "later", startDate: "2026-09-01" });
    expect(planSave([running, later], input())).toEqual({ action: "replace", current: running, endDate: "2026-05-31" });
  });
});

describe("applyInput", () => {
  const card = stored({ paymentMethod: "credit_card", creditCardId: "visa" });

  it("changes only what is given, and can clear a value", () => {
    expect(applyInput(stored(), { amount: 12, color: undefined, category: null, endDate: null })).toMatchObject({
      name: "Spotify", amount: 12, color: "ff0000", category: null, endDate: null, startDate: "2026-01-01",
    });
  });

  it.each([
    ["keeps the card", {}, "credit_card", "visa"],
    ["keeps the card if only the method is given", { paymentMethod: "credit_card" }, "credit_card", "visa"],
    ["changes the card", { paymentMethod: "credit_card", creditCardId: "master" }, "credit_card", "master"],
    ["forgets the card when paid from the bank", { paymentMethod: "bank" }, "bank", null],
  ] as const)("%s", (_, fields, paymentMethod, creditCardId) => {
    expect(applyInput(card, fields)).toMatchObject({ paymentMethod, creditCardId });
  });

  it("refuses a card payment without a card, and a card for a bank payment", () => {
    expect(() => applyInput(stored(), { paymentMethod: "credit_card" })).toThrow("cardRequired");
    expect(() => applyInput(card, { creditCardId: null })).toThrow("cardRequired");
    expect(() => applyInput(stored(), { creditCardId: "visa" })).toThrow("cardNotAllowed");
  });
});
