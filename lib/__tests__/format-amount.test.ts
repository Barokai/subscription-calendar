import { describe, expect, it } from "vitest";
import { formatAmount } from "../format-amount";

/** Some locales put a non-breaking space between the sign and the number */
const plain = (text: string) => text.replace(/\s/g, " ");

describe("formatAmount", () => {
  it("shows euros unless there is another currency", () => {
    expect(plain(formatAmount(1234.5, "de-DE"))).toBe("1.234,50 €");
    expect(plain(formatAmount(1234.5, "en-US", "CHF"))).toBe("CHF 1,234.50");
  });

  it("understands the signs found in imported files", () => {
    expect(formatAmount(5, "en-US", "€")).toBe("€5.00");
    expect(formatAmount(5, "en-US", " usd ")).toBe("$5.00");
  });

  it("rounds to whole amounts on request", () => {
    expect(formatAmount(1234.5, "en-US", "EUR", { maximumFractionDigits: 0 })).toBe("€1,235");
  });
});
