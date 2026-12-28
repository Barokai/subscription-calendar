import { describe, expect, it } from "vitest";
import type { CardPurchase } from "@/lib/card-purchases";
import type { Subscription } from "@/lib/subscriptions";
import {
  classifyStatementRows,
  decodeStatement,
  guessStatementColumns,
  parseStatementRows,
  readCharges,
  readStatementTable,
} from "../card-statement";

function parse(text: string) {
  const table = readStatementTable(text)!;
  return parseStatementRows(table, guessStatementColumns(table));
}

describe("reading statements", () => {
  it("prefers purchase date, merchant and account currency", () => {
    const text = [
      "Buchungsdatum;Belegdatum;Kartenname;Händler;Originalbetrag;Kurs;Betrag in EUR",
      "03.02.2026;31.01.2026;Visa Classic;BILLA DANKT;-12,50;1,00;-12,50",
      "04.02.2026;02.02.2026;Visa Classic;AMAZON US;-20,00;1,10;-18,18",
      "05.02.2026;05.02.2026;Visa Classic;ZAHLUNG ERHALTEN;300,00;1,00;300,00",
    ].join("\n");
    expect(parse(text)).toEqual([
      { date: "2026-01-31", description: "BILLA DANKT", amount: 12.5 },
      { date: "2026-02-02", description: "AMAZON US", amount: 18.18 },
      { date: "2026-02-05", description: "ZAHLUNG ERHALTEN", amount: -300 },
    ]);
  });

  it("skips lines above the header, although they hold no delimiter", () => {
    const text = "Kreditkartenabrechnung\nZeitraum Jänner, 2026\n\nDatum;Beschreibung;Betrag\n05.01.2026;Hofer;1.234,50\n06.01.2026;Spar;5,00\n";
    expect(parse(text)).toEqual([
      { date: "2026-01-05", description: "Hofer", amount: 1234.5 },
      { date: "2026-01-06", description: "Spar", amount: 5 },
    ]);
  });

  it("reads files without a header", () => {
    const text = "AT123;Restaurant Post;05.01.2026;07.01.2026;-40,00;EUR\nAT123;Tankstelle 12;06.01.2026;07.01.2026;-61,10;EUR";
    const table = readStatementTable(text)!;
    expect(table.columns[1]).toBe("Restaurant Post");
    expect(parse(text).map((r) => [r.date, r.description, r.amount])).toEqual([
      ["2026-01-05", "Restaurant Post", 40],
      ["2026-01-06", "Tankstelle 12", 61.1],
    ]);
  });

  it("finds the text of bank statements without a header, whatever the first row says", () => {
    const table = readStatementTable(
      '23.12.2026;"Verwendungszweck: SHOP Kartenzahlung";23.12.2026;-5,20;EUR;24.12.2026 01:02\n' +
      '22.12.2026;"Zahlungsempfänger: AMAZON EU";22.12.2026;-15,00;EUR;22.12.2026 01:02'
    )!;
    expect(guessStatementColumns(table)).toEqual({ date: 0, description: 1, amount: 3 });
  });

  it("reads comma-separated English files and leaves out rows without an amount", () => {
    const text = 'Transaction Date,Post Date,Description,Category,Type,Amount\n01/30/2026,02/01/2026,"Shop, Inc.",Food,Sale,-1.50\n01/31/2026,02/01/2026,Pending,Food,Sale,';
    expect(parse(text)).toEqual([{ date: "2026-01-30", description: "Shop, Inc.", amount: 1.5 }]);
  });

  it("rejects files that are no table", () => {
    expect(readStatementTable("hello\nworld")).toBeNull();
    expect(readStatementTable("")).toBeNull();
  });

  it("reads UTF-8 and Windows-1252", () => {
    expect(decodeStatement(new TextEncoder().encode("Händler").buffer as ArrayBuffer)).toBe("Händler");
    expect(decodeStatement(new Uint8Array([0x48, 0xe4, 0x6e]).buffer)).toBe("Hän");
  });
});

describe("readCharges", () => {
  const charges = (text: string) =>
    readCharges(text)?.map(({ date, description, amount }) => [date.toLocaleDateString("sv"), description, amount]);
  const amountOf = (raw: string) => charges(`Date;Description;Amount\n2024-01-15;X;${raw}`)?.[0]?.[2];

  it.each([
    ["Datum;Beschreibung;Betrag"], ["Datum;Händler;Betrag"], ["Datum;Partner;Betrag in EUR"],
    ["Datum;Text;Betrag (EUR)"], ["Date;Description;Umsatz"], ["Date;Description;Debit"], ["Date;Description;Amount EUR"],
  ])("finds the columns of %s", (header) => {
    expect(charges(`${header}\n01.03.2024;Netflix;-12,99\n02.03.2024;Miete;850,00-\n25.03.2024;Gehalt;3.000,00`)).toEqual([
      ["2024-03-01", "Netflix", 12.99], ["2024-03-02", "Miete", 850],
    ]);
  });

  it("does not take the booking text for the date", () => {
    expect(charges("Buchungstext;Buchungsdatum;Betrag\nNetflix;01.03.2024;-12,99")).toEqual([["2024-03-01", "Netflix", 12.99]]);
  });

  it.each([["S", "H"], ["Soll", "Haben"]])("reads the direction from a column with %s and %s", (debit, credit) => {
    expect(charges(
      `Datum;Text;Betrag;Soll/Haben\n01.03.2024;Netflix;12,99;${debit}\n25.03.2024;Gehalt;3.000,00;${credit}`
    )).toEqual([["2024-03-01", "Netflix", 12.99]]);
  });

  it("reads debits from a column of their own", () => {
    expect(charges("Datum;Text;Soll;Haben\n01.03.2024;Netflix;12,99;\n25.03.2024;Gehalt;;3.000,00")).toEqual([
      ["2024-03-01", "Netflix", 12.99],
    ]);
  });

  it.each([
    ["12,99 EUR", 12.99], ["EUR 12,99", 12.99], ["1.290", 1290], ["1,290", 1290], ["1.234.567,80", 1234567.8],
    ["1,234.56", 1234.56], ["1'290.50", 1290.5], ["1,5", 1.5], ["0.125", 0.125], ["+7", 7], ["1.290,88 €", 1290.88],
  ])("reads the amount %s", (raw, expected) => {
    expect(amountOf(raw)).toBe(expected);
  });

  it.each(["-", "abc", "2nd rate", "0", ""])("skips the row with the amount %s", (raw) => {
    expect(charges(`Date;Description;Amount\n2024-01-15;X;${raw}\n${"2024-01-16;Y;5\n".repeat(5)}`)).toHaveLength(5);
  });

  it("reads dates day first, unless other rows prove the opposite", () => {
    const datesOf = (...dates: string[]) =>
      charges(`Date;Description;Amount\n${dates.map((date) => `"${date}";X;1`).join("\n")}`)?.map(([date]) => date);
    expect(datesOf("05.03.2024", "5.3.24")).toEqual(["2024-03-05", "2024-03-05"]);
    expect(datesOf("03/05/2024")).toEqual(["2024-05-03"]);
    expect(datesOf("03/05/2024", "03/25/2024")).toEqual(["2024-03-05", "2024-03-25"]);
    expect(datesOf("31.02.2024", "2024-13-01")).toEqual([]);
    expect(datesOf("Jan 15, 2024")).toEqual(["2024-01-15"]);
  });

  it("returns null if a column is missing", () => {
    expect(readCharges("Description;Amount\nNetflix;5")).toBeNull();
    expect(readCharges("Date;Description;Notes\n2024-01-15;Netflix;none")).toBeNull();
    expect(readCharges("Foo;Bar;Baz\na;b;c")).toBeNull();
  });
});

describe("classifyStatementRows", () => {
  const NOW = "2026-01-01T00:00:00Z";
  const row = (date: string, description: string, amount: number) => ({ date, description, amount });
  const stored = (creditCardId: string): CardPurchase => ({
    id: "p", userId: "u", creditCardId, purchaseDate: "2026-01-05", description: "Cafe", amount: 3,
    currency: "EUR", category: null, createdAt: NOW, updatedAt: NOW,
  });
  const netflix: Subscription = {
    id: "n", userId: "u", name: "Netflix", amount: 10, currency: "EUR", frequency: "monthly",
    paymentMethod: "credit_card", creditCardId: "visa", dayOfMonth: 1, color: null, category: null,
    startDate: "2026-01-01", endDate: null, createdAt: NOW, updatedAt: NOW,
  };
  const kinds = (rows: ReturnType<typeof row>[], existing: CardPurchase[] = [], subs: Subscription[] = []) =>
    classifyStatementRows(rows, "visa", existing, subs).map((s) => s.kind);

  it("finds only as many duplicates as are stored for this card", () => {
    const twice = [row("2026-01-05", "Cafe", 3), row("2026-01-05", "Cafe", 3)];
    expect(kinds(twice, [stored("visa")])).toEqual(["duplicate", "new"]);
    expect(kinds(twice, [stored("other")])).toEqual(["new", "new"]);
  });

  it("recognizes a recurring payment once per planned date, also across months", () => {
    expect(
      kinds(
        [
          row("2026-01-30", "NETFLIX.COM", 11),
          row("2026-01-31", "NETFLIX.COM", 11),
          row("2026-02-15", "NETFLIX.COM", 10),
          row("2026-03-02", "NFLX", 10),
          row("2026-04-01", "NETFLIX Gift card", 50),
        ],
        [],
        [netflix]
      )
    ).toEqual(["recurring", "new", "new", "recurring", "new"]);
  });

  it("prefers the row with the matching name over one with the same amount", () => {
    expect(kinds([row("2026-02-01", "Bakery", 10), row("2026-02-01", "Netflix", 10)], [], [netflix])).toEqual(["new", "recurring"]);
  });

  it("ignores subscriptions of other cards and marks credits", () => {
    expect(kinds([row("2026-02-01", "Netflix", 10)], [], [{ ...netflix, creditCardId: "other" }])).toEqual(["new"]);
    expect(kinds([row("2026-02-01", "Netflix", -10)], [], [netflix])).toEqual(["credit"]);
  });
});
