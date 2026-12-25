import { describe, expect, it } from "vitest";
import {
  convertToEuro,
  getCurrencyOptions,
  getForeignCurrencies,
  normalizeCurrency,
  parseEcbRates,
  sumInEuro,
} from "../exchange-rates";

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<Cube><Cube time='2026-12-24'>
  <Cube currency='USD' rate='1.25'/>
  <Cube currency='JPY' rate='160.5'/>
</Cube></Cube>`;
const rates = parseEcbRates(XML);

describe("parseEcbRates", () => {
  it("reads the day and the rates", () => {
    expect(rates).toEqual({ date: "2026-12-24", rates: { USD: 1.25, JPY: 160.5 } });
  });

  it("returns null for anything else", () => {
    expect(parseEcbRates("<html>Service unavailable</html>")).toBeNull();
    expect(parseEcbRates("<Cube time='2026-12-24'></Cube>")).toBeNull();
  });
});

describe("conversion to euros", () => {
  const entries = [
    { id: 1, amount: 10, currency: "€" },
    { id: 2, amount: 10, currency: "USD" },
    { id: 3, amount: 10, currency: "XYZ" },
  ];

  it("converts copies and leaves out what has no rate", () => {
    expect(convertToEuro(entries, rates)).toEqual([
      { id: 1, amount: 10, currency: "EUR" },
      { id: 2, amount: 8, currency: "EUR" },
    ]);
    expect(entries[1]).toEqual({ id: 2, amount: 10, currency: "USD" });
    expect(sumInEuro(entries, rates)).toBe(18);
  });

  it("counts only euros while there are no rates", () => {
    expect(sumInEuro(entries, null)).toBe(10);
  });

  it("lists the other currencies once", () => {
    expect(getForeignCurrencies([...entries, ...entries])).toEqual(["USD", "XYZ"]);
  });
});

describe("currency codes", () => {
  it("accepts symbols and lower case", () => {
    expect(["€", "", " usd ", "$", "£", "CHF"].map(normalizeCurrency)).toEqual(["EUR", "EUR", "USD", "USD", "GBP", "CHF"]);
  });

  it("offers a currency that is already in use", () => {
    expect(getCurrencyOptions("EUR")).not.toContain("PLN");
    expect(getCurrencyOptions("PLN")).toContain("PLN");
  });
});
