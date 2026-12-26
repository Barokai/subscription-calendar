import type { StatementRow } from "@/lib/card-statement";
import { toIsoDate } from "@/lib/csv-import";
import { PURPOSE_SEPARATOR } from "@/lib/purchase-categories";

const CARD_PAYMENT = /\b(pos|epayment|kartenzahlung|bankomat|sb-behebung|geldautomat|card payment|atm|cash withdrawal)\b/i;
const TRANSFER = /^(online banking|überweisung|echtzeitüberweisung|transfer)\b/i;

// Austrian banks put everything into one text: "Zahlungsempfänger: X Verwendungszweck: Y IBAN Zahlungsempfänger: Z"
const LABEL =
  /(?:^|\s)((?:IBAN |BIC |Weiterer )?(?:Zahlungsempfänger|Empfänger-Kennung|Empfänger|Auftraggeber|Verwendungszweck|Zahlungsreferenz|Mandat\S*)):\s/g;
const PARTIES = ["Zahlungsempfänger", "Empfänger", "Auftraggeber"];
/** Card number and time of a card payment: "K5 20.08. 16:04" */
const CARD_STAMP = /\bK\d+ (\d{2})\.(\d{2})\. \d{2}[:.]\d{2}/;
const MAX_DAYS_TO_BOOKING = 10;

function readLabels(text: string): Record<string, string> {
  const matches = [...text.matchAll(LABEL)];
  const values: Record<string, string> = {};
  matches.forEach((match, i) => {
    values[match[1]] ??= text.slice(match.index + match[0].length, matches[i + 1]?.index).trim();
  });
  return values;
}

function getShortText(text: string, isCardPayment: boolean): string {
  const labels = readLabels(text);
  const purpose = labels.Verwendungszweck ?? labels.Zahlungsreferenz ?? "";
  if (isCardPayment) {
    // "CRV*" is the card service Curve
    return (purpose || text).replace(/\s+(K\d+ \d{2}\.\d{2}\.|POS \d|ePAYMENT \d).*$/, "").replace(/^CRV\*/, "");
  }
  const party = PARTIES.map((label) => labels[label]).find(Boolean);
  return [party, purpose].filter(Boolean).join(PURPOSE_SEPARATOR) || text;
}

/** The day on which the card was used; banks book it up to some days later. */
function getCardDate(text: string, bookingDate: string): string {
  const stamp = text.match(CARD_STAMP);
  if (!stamp) {
    return bookingDate;
  }
  const [day, month] = [Number(stamp[1]), Number(stamp[2])];
  const [bookingYear, bookingMonth] = bookingDate.split("-").map(Number);
  const date = toIsoDate(new Date(month > bookingMonth ? bookingYear - 1 : bookingYear, month - 1, day));
  const daysApart = (Date.parse(bookingDate) - Date.parse(date)) / 86_400_000;
  return daysApart >= 0 && daysApart <= MAX_DAYS_TO_BOOKING ? date : bookingDate;
}

/** Row of a bank statement with a short text, the real day and the way it was paid. */
export function readBankRow(row: StatementRow): StatementRow {
  const isCardPayment = CARD_PAYMENT.test(row.description);
  return {
    ...row,
    date: isCardPayment ? getCardDate(row.description, row.date) : row.date,
    bookingDate: row.date,
    description: getShortText(row.description, isCardPayment),
    origin: isCardPayment ? "card" : TRANSFER.test(row.description) ? "transfer" : "debit",
  };
}
