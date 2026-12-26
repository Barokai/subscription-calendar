import { describe, expect, it } from "vitest";
import { readBankRow } from "../bank-statement";
import type { CardPurchase } from "../card-purchases";
import { classifyStatementRows, isPreselected } from "../card-statement";
import type { Subscription } from "../subscriptions";

const read = (date: string, description: string, amount = 10) => readBankRow({ date, description, amount });
const shop = (date: string, amount = 10, stamp = "K5 02.03. 10:15") =>
  read(date, `Verwendungszweck: SHOP DANKT 123 LINZ 4020 Zahlungsreferenz: POS 10,00 AT ${stamp} Kartenzahlung mit Kartenfolge-Nr.: 5`, amount);

describe("readBankRow", () => {
  it("shortens card payments and finds the day of the purchase", () => {
    expect(shop("2026-03-04")).toMatchObject({
      date: "2026-03-02", bookingDate: "2026-03-04", description: "SHOP DANKT 123 LINZ 4020", origin: "card",
    });
    expect(read("2026-01-02", "Zahlungsreferenz: SB-BEHEBUNG 0004 K5 31.12. 09.15 Kartenzahlung mit"))
      .toMatchObject({ date: "2025-12-31", description: "SB-BEHEBUNG 0004" });
  });

  it("keeps the booking day if the other one makes no sense", () => {
    expect(shop("2026-03-04", 10, "K5 05.03. 10:15").date).toBe("2026-03-04");
    expect(shop("2026-05-04").date).toBe("2026-05-04");
  });

  it("names recipient and purpose of other payments", () => {
    expect(read("2026-03-04", "Online Banking vom 03.03 um 10:00 Empfänger: Jane Doe Zahlungsreferenz: Bar tab IBAN Empfänger: AT00 BIC Empfänger: X"))
      .toMatchObject({ description: "Jane Doe · Bar tab", origin: "transfer" });
    expect(read("2026-03-04", "Any other text")).toMatchObject({ description: "Any other text", origin: "debit" });
  });
});

describe("bank rows", () => {
  const stored = (purchaseDate: string, description: string, amount = 10) =>
    ({ id: purchaseDate + description, creditCardId: null, purchaseDate, description, amount }) as CardPurchase;
  const kinds = (rows: Parameters<typeof classifyStatementRows>[0], existing: CardPurchase[] = [], subs: Subscription[] = []) =>
    classifyStatementRows(rows, null, existing, subs).map((status) => status.kind);
  const transfer = (to: string, amount = 10) => read("2026-03-04", `Online Banking vom 03.03 um 10:00 Empfänger: ${to}`, amount);
  const debit = (from: string, amount = 10) => read("2026-03-04", `Zahlungsempfänger: ${from} Verwendungszweck: 1`, amount);

  it("preselects purchases and their refunds only", () => {
    const rows = [shop("2026-03-04"), shop("2026-03-05", -10), debit("Klarna Bank AB"), debit("PayPal Europe S.a.r.l."),
      transfer("Jane Doe Zahlungsreferenz: Bar tab"), debit("Some Bank International", 900), debit("Employer", -2000)];
    const statuses = classifyStatementRows(rows, null, [], []);
    expect(statuses.map((s) => s.kind)).toEqual(["new", "refund", "new", "new", "transfer", "debit", "credit"]);
    expect(statuses.map(isPreselected)).toEqual([true, true, true, true, false, false, false]);
  });

  it("preselects refunds of health insurers and of senders imported before", () => {
    const rows = [read("2026-03-04", "Auftraggeber: Some Krankenkasse Verwendungszweck: 1", -40), read("2026-03-04", "Auftraggeber: Jane Doe Verwendungszweck: 1", -40)];
    expect(kinds(rows)).toEqual(["refund", "credit"]);
    expect(kinds(rows, [stored("2026-01-01", "Jane Doe · Dinner", -10)])).toEqual(["refund", "refund"]);
  });

  it("remembers recipients whose payments were imported", () => {
    expect(kinds([transfer("Jane Doe Zahlungsreferenz: Tickets")], [stored("2026-01-01", "Jane Doe · Dinner")])).toEqual(["new"]);
  });

  it("finds earlier imports with another text or the booking day, each once", () => {
    const rows = [shop("2026-03-04"), shop("2026-03-04"), debit("AMAZON EU S.A R.L.")];
    const existing = [stored("2026-03-04", "Shop 9"), stored("2026-03-04", "Amazon.de 1"), stored("2026-03-04", "Other")];
    expect(kinds(rows, existing)).toEqual(["duplicate", "new", "duplicate"]);
    expect(kinds([shop("2026-03-04")], [{ ...stored("2026-03-04", "Shop 9"), creditCardId: "visa" }])).toEqual(["new"]);
  });

  it("does not take shop payments for contracts, and direct debits before transfers", () => {
    const contract = {
      id: "s", name: "Contract", amount: 10, currency: "EUR", frequency: "monthly", paymentMethod: "bank", creditCardId: null,
      dayOfMonth: 4, startDate: "2026-01-01", endDate: null,
    } as Subscription;
    expect(kinds([shop("2026-03-04"), transfer("Jane Doe"), debit("Utility")], [], [contract])).toEqual(["new", "transfer", "recurring"]);
  });
});
