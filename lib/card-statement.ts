import type { CardPurchase, CardPurchaseInput } from "@/lib/card-purchases";
import { type BankTransaction, detectSlashDateOrder, parseAmount, parseCsv, parseDate, toIsoDate } from "@/lib/csv-import";
import { getPaymentDatesBetween } from "@/lib/frequency-utils";
import { getPayee, guessPurchaseCategory, isSameMerchant, type PurchaseCategory } from "@/lib/purchase-categories";
import type { Subscription } from "@/lib/subscriptions";

/** Lines searched for the header; banks put the card number, period etc. above it. */
const MAX_PREAMBLE = 20;

export interface StatementTable {
  /** Header texts, or the first value of each column if the file has no header */
  columns: string[];
  hasHeader: boolean;
  rows: string[][];
}

export interface StatementColumns {
  date: number;
  description: number;
  amount: number;
}

export interface StatementRow {
  /** Day on which the card was used (YYYY-MM-DD) */
  date: string;
  description: string;
  /** Positive for purchases, negative for refunds and payments to the card */
  amount: number;
  /** Bank statements only: how it was paid, see lib/bank-statement.ts */
  origin?: "card" | "transfer" | "debit";
  /** Bank statements only: the day in the statement, if the card was used earlier */
  bookingDate?: string;
}

/** Text of a statement file; banks export UTF-8 or Windows-1252. */
export function decodeStatement(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

// Stricter than parseDate, which also accepts texts such as "Shop 5"
const isDate = (value: string) =>
  /^(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[./-]\d{1,2}[./-](\d{4}|\d{2})|[A-Z][a-z]{2,8} \d{1,2}, \d{4})(?!\d)/.test(value);
const isAmount = (value: string) => !isDate(value) && !Number.isNaN(parseAmount(value));

const DATE_HEADER = /date|datum|valuta|buchung/i;
const PURCHASE_DATE_HEADER = /beleg|transa[ck]tion|kauf|umsatz|einkauf|purchase/i;
const BOOKING_DATE_HEADER = /buchung|valuta|wert|book|post|abrechnung|settle/i;
const AMOUNT_HEADER = /betrag|amount|summe|umsatz|total|soll|debit|belastung/i;
const OTHER_AMOUNT_HEADER = /fremd|original|foreign|kurs|rate|gebühr|fee|entgelt|saldo|balance|haben|credit|gutschrift/i;
const MERCHANT_HEADER = /händler|haendler|merchant|payee|empfänger|partner/i;
const TEXT_HEADER = /besch|desc|text|verwendung|purpose|details|name/i;
const NO_TEXT_HEADER = /karte|card|inhaber|holder|typ|type|status|währung|currency|kategorie|category/i;

export function readStatementTable(text: string): StatementTable | null {
  // The first lines may hold no delimiter at all, so look at more than the first one
  const sample = text.split(/\r?\n/).filter((line) => line.trim() !== "").slice(0, MAX_PREAMBLE);
  const isCommon = (delimiter: string) =>
    sample.filter((line) => line.replace(/"[^"]*"/g, "").includes(delimiter)).length * 2 >= sample.length;
  const rows = parseCsv(text, ["\t", ";"].find(isCommon) ?? ",");

  const headerIndex = rows
    .slice(0, MAX_PREAMBLE)
    .findIndex(
      (row) =>
        row.some((cell) => DATE_HEADER.test(cell)) &&
        row.some((cell) => AMOUNT_HEADER.test(cell)) &&
        !row.some((cell) => isDate(cell) || isAmount(cell))
    );
  const body = headerIndex === -1 ? rows.filter((row) => row.some(isDate)) : rows.slice(headerIndex + 1);
  const width = Math.max(0, ...body.map((row) => row.length));
  if (width < 3) { return null; }

  const columns = Array.from({ length: width }, (_, col) =>
    (headerIndex === -1 ? body.find((row) => row[col])?.[col] : rows[headerIndex][col]) || `#${col + 1}`
  );
  return { columns, hasHeader: headerIndex !== -1, rows: body };
}

/** Best guess for the columns, from the header texts and the values; -1 if none fits. */
export function guessStatementColumns({ columns, hasHeader, rows }: StatementTable): StatementColumns {
  const values = columns.map((_, col) => rows.map((row) => row[col] ?? "").filter((value) => value !== ""));
  const mostly = (col: number, test: (value: string) => boolean) =>
    values[col].length > 0 && values[col].filter(test).length >= values[col].length * 0.8;
  const best = (candidates: number[], score: (col: number) => number) =>
    candidates.reduce((top, col) => (top === -1 || score(col) > score(top) ? col : top), -1);
  const hint = (col: number, pattern: RegExp) => (hasHeader && pattern.test(columns[col]) ? 1 : 0);

  const all = columns.map((_, col) => col);
  const date = best(
    all.filter((col) => mostly(col, isDate)),
    (col) => 2 * hint(col, PURCHASE_DATE_HEADER) - hint(col, BOOKING_DATE_HEADER)
  );
  const amount = best(
    all.filter((col) => mostly(col, isAmount)),
    (col) =>
      2 * hint(col, AMOUNT_HEADER) -
      4 * hint(col, OTHER_AMOUNT_HEADER) +
      (mostly(col, (value) => /[.,]\d{2}\D*$/.test(value)) ? 2 : 0)
  );
  const averageLength = (col: number) => values[col].reduce((sum, value) => sum + value.length, 0) / values[col].length;
  const description = best(
    all.filter((col) => values[col].length > 0 && !mostly(col, isDate) && !mostly(col, isAmount)),
    (col) =>
      400 * hint(col, MERCHANT_HEADER) +
      200 * hint(col, TEXT_HEADER) -
      800 * hint(col, NO_TEXT_HEADER) +
      Math.min(averageLength(col), 100)
  );
  return { date, description, amount };
}

const DIRECTION = /^(s|soll|h|haben)$/i;

/** Column that says "S" or "H" (debit or credit) next to amounts without a sign; -1 if there is none. */
function findDirectionColumn({ columns, rows }: StatementTable): number {
  return columns.findIndex((_, col) => rows.some((row) => row[col]) && rows.every((row) => !row[col] || DIRECTION.test(row[col])));
}

/** Rows with a date, a text and an amount. The more frequent sign is taken as the purchases. */
export function parseStatementRows(table: StatementTable, columns: StatementColumns): StatementRow[] {
  const slashOrder = detectSlashDateOrder(table.rows.map((row) => row[columns.date] ?? ""));
  const directionCol = findDirectionColumn(table);
  const parsed = table.rows.flatMap((row) => {
    const rawDate = row[columns.date] ?? "";
    const date = isDate(rawDate) ? parseDate(rawDate, slashOrder) : null;
    const raw = parseAmount(row[columns.amount] ?? "");
    const direction = row[directionCol];
    const amount = direction ? Math.abs(raw) * (/^h/i.test(direction) ? -1 : 1) : raw;
    const description = (row[columns.description] ?? "").replace(/\s+/g, " ").trim();
    return date && amount && description ? [{ date: toIsoDate(date), description, amount }] : [];
  });
  if (directionCol !== -1) { return parsed; }
  const negative = parsed.filter((row) => row.amount < 0).length;
  return negative * 2 > parsed.length ? flipSigns(parsed) : parsed;
}

/** Charges in a statement, without credits. Null if it is no statement, or a column was not found. */
export function readCharges(text: string): BankTransaction[] | null {
  const table = readStatementTable(text);
  const columns = table && guessStatementColumns(table);
  if (!table || !columns || Object.values(columns).includes(-1)) { return null; }
  return parseStatementRows(table, columns)
    .filter(({ amount }) => amount > 0)
    .map(({ date, ...row }) => ({ ...row, date: new Date(`${date}T00:00:00`) }));
}

export function flipSigns(rows: StatementRow[]): StatementRow[] {
  return rows.map((row) => ({ ...row, amount: -row.amount }));
}

export type StatementRowStatus =
  | { kind: "new" }
  /** From a shop with purchases, or a health insurer */
  | { kind: "refund" }
  /** Other money received, such as a salary or the payment of the last bill: only the user can tell */
  | { kind: "credit" }
  /** Bank statements: a transfer or direct debit that may be a purchase or not */
  | { kind: "transfer" }
  | { kind: "debit" }
  /** Imported before */
  | { kind: "duplicate" }
  /** Payment of a subscription that the calendar already shows */
  | { kind: "recurring"; subscription: Subscription };

/** Everything else needs a decision of the user, or is in the calendar already */
export const isPreselected = ({ kind }: StatementRowStatus) => kind === "new" || kind === "refund";

/** Categories whose bank payments are often contracts, not purchases */
const CONTRACT_CATEGORIES: PurchaseCategory[] = ["other", "fees", "digital", "family", "kids"];

/** Statements may show a recurring payment a few days before or after its planned day. */
const MAX_DAYS_APART = 5;

function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return toIsoDate(new Date(year, month - 1, day + days));
}

const normalizeName = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Compare a statement with what is already stored, so that nothing is counted twice. No card: bank statement. */
export function classifyStatementRows(
  rows: StatementRow[],
  creditCardId: string | null,
  existing: CardPurchase[],
  subscriptions: Subscription[]
): StatementRowStatus[] {
  const keyOf = (date: string, description: string, amount: number) => `${date}|${amount.toFixed(2)}|${description}`;
  // Counted, because two equal purchases on one day are possible
  const stored = new Map<string, number>();
  for (const purchase of existing.filter((p) => p.creditCardId === creditCardId)) {
    const key = keyOf(purchase.purchaseDate, purchase.description, purchase.amount);
    stored.set(key, (stored.get(key) ?? 0) + 1);
  }

  const statuses = rows.map((row): StatementRowStatus => {
    const key = keyOf(row.date, row.description, row.amount);
    const count = stored.get(key) ?? 0;
    if (count > 0) {
      stored.set(key, count - 1);
      return { kind: "duplicate" };
    }
    return { kind: row.amount < 0 ? "credit" : "new" };
  });

  // The same payment may have been imported from the bank with another text or its booking day
  if (creditCardId === null) {
    const left = existing.filter((p) => {
      const key = keyOf(p.purchaseDate, p.description, p.amount);
      const count = p.creditCardId === null ? stored.get(key) ?? 0 : 0;
      stored.set(key, count - 1);
      return count > 0;
    });
    rows.forEach((row, i) => {
      if (statuses[i].kind === "duplicate") { return; }
      const same = left.findIndex(
        (p) =>
          (p.purchaseDate === row.date || p.purchaseDate === row.bookingDate) &&
          Math.abs(p.amount - row.amount) < 0.005 &&
          isSameMerchant(p.description, row.description)
      );
      if (same !== -1) {
        left.splice(same, 1);
        statuses[i] = { kind: "duplicate" };
      }
    });
  }

  // Each planned payment explains at most one row. Rows with a matching name choose first.
  const cardSubscriptions = subscriptions.filter((sub) => sub.creditCardId === creditCardId);
  const used = new Set<string>();
  const matchRecurring = (matches: (row: StatementRow, sub: Subscription) => boolean) =>
    rows.forEach((row, i) => {
      if (statuses[i].kind !== "new") { return; }
      for (const subscription of cardSubscriptions.filter((sub) => matches(row, sub))) {
        const planned = getPaymentDatesBetween(
          subscription,
          addDays(row.date, -MAX_DAYS_APART),
          addDays(row.date, MAX_DAYS_APART)
        ).find((date) => !used.has(`${subscription.id}|${date}`));
        if (planned) {
          used.add(`${subscription.id}|${planned}`);
          statuses[i] = { kind: "recurring", subscription };
          return;
        }
      }
    });
  matchRecurring(
    (row, sub) =>
      normalizeName(sub.name) !== "" &&
      normalizeName(row.description).includes(normalizeName(sub.name)) &&
      Math.abs(row.amount - sub.amount) <= sub.amount * 0.25
  );
  // Card payments in shops are no contracts, and transfers rarely are: direct debits choose first
  const isSameAmount = (row: StatementRow, sub: Subscription) => Math.abs(row.amount - sub.amount) < 0.005;
  matchRecurring((row, sub) => (row.origin === undefined || row.origin === "debit") && isSameAmount(row, sub));
  matchRecurring((row, sub) => row.origin === "transfer" && isSameAmount(row, sub));

  const known = existing.filter((p) => p.creditCardId === creditCardId && p.amount > 0).map((p) => p.description);
  const isPurchase = (row: StatementRow) =>
    row.origin === undefined || row.origin === "card" || /paypal/i.test(row.description) ||
    !CONTRACT_CATEGORIES.includes(guessPurchaseCategory(getPayee(row.description))) ||
    known.some((description) => isSameMerchant(description, row.description));
  rows.forEach((row, i) => {
    if (statuses[i].kind === "new" && !isPurchase(row)) {
      statuses[i] = { kind: row.origin === "transfer" ? "transfer" : "debit" };
    }
  });

  // Insurers only send money: their refunds are recognized by category or by earlier imports
  const senders = existing.filter((p) => p.creditCardId === creditCardId && p.amount < 0).map((p) => p.description);
  const purchased = [...known, ...senders, ...rows.filter((_, i) => statuses[i].kind === "new").map((row) => row.description)];
  rows.forEach((row, i) => {
    if (
      statuses[i].kind === "credit" &&
      (guessPurchaseCategory(row.description) === "health" ||
        purchased.some((description) => isSameMerchant(description, row.description)))
    ) {
      statuses[i] = { kind: "refund" };
    }
  });
  return statuses;
}

export function toPurchaseInputs(rows: StatementRow[], creditCardId: string | null): CardPurchaseInput[] {
  return rows.map((row) => ({
    creditCardId,
    purchaseDate: row.date,
    description: row.description,
    amount: row.amount,
    currency: "EUR",
  }));
}
