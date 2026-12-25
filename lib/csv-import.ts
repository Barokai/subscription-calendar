/**
 * Client-side CSV import utilities.
 *
 * Supports two formats:
 *   1. Bank/CC statement — rows of transactions (date, description, amount, …)
 *   2. Pivot/sheet format — rows are subscriptions, columns are months (migration from Google Sheets)
 */

// ---------------------------------------------------------------------------
// Generic CSV parsing
// ---------------------------------------------------------------------------

/** Pick the delimiter from the header line, ignoring anything inside quotes. */
function detectDelimiter(raw: string): string {
  const header = raw.split(/\r?\n/).find((line) => line.trim() !== "") ?? "";
  const unquoted = header.replace(/"[^"]*"/g, "");
  // Tab takes priority (common in spreadsheet exports)
  return unquoted.includes("\t") ? "\t" : unquoted.includes(";") ? ";" : ",";
}

export function parseCsv(raw: string, fileDelimiter?: string): string[][] {
  const text = raw.replace(/^\uFEFF/, "");
  const delimiter = fileDelimiter ?? detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  const endCell = () => {
    row.push(cell.trim().replace(/^'|'$/g, ""));
    cell = "";
  };
  const endRow = () => {
    endCell();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inQuotes) {
      if (char !== '"') {
        cell += char;
      } else if (text[i + 1] === '"') {
        cell += '"'; // "" is an escaped quote
        i++;
      } else {
        inQuotes = false;
      }
    } else if (char === '"' && cell.trim() === "") {
      cell = "";
      inQuotes = true;
    } else if (char === delimiter) {
      endCell();
    } else if (char === "\n") {
      endRow();
    } else {
      cell += char;
    }
  }
  endRow();

  return rows.filter((r) => r.some((c) => c !== ""));
}

// ---------------------------------------------------------------------------
// Bank statement format
// ---------------------------------------------------------------------------

export interface BankTransaction {
  date: Date;
  description: string;
  amount: number; // always positive (outgoing charge)
  rawRow: string[];
}

export interface ColumnMapping {
  dateCol: number;
  descCol: number;
  amountCol: number;
  /** When credit/debit are split into two columns */
  debitCol?: number;
}

/** Heuristic: score a header row to find date / description / amount columns */
export function detectColumns(headers: string[]): ColumnMapping | null {
  const h = headers.map((s) => s.toLowerCase());

  const dateCol = h.findIndex((s) =>
    /date|datum|buchung|valuta|when/.test(s)
  );
  const descCol = h.findIndex((s) =>
    /desc|besch|merchant|name|text|purpose|verwendung|payee|empf/.test(s)
  );
  // "Betrag (EUR)", "Betrag in EUR", "Amount EUR"
  const withoutCurrency = h.map((s) => s.replace(/\s*[([]?\s*(in\s+)?(eur|usd|gbp|chf|€|\$|£)\s*[)\]]?$/, ""));
  const amountCol = withoutCurrency.findIndex((s) =>
    /^amount$|^betrag$|^summe$|^total$|^value$|^debit$|^soll$/.test(s)
  );
  const debitCol = h.findIndex((s) =>
    /debit|ausgabe|belastung|soll/.test(s)
  );

  if (dateCol === -1 || descCol === -1) { return null; }
  if (amountCol === -1 && debitCol === -1) { return null; }

  return {
    dateCol,
    descCol,
    amountCol: amountCol !== -1 ? amountCol : -1,
    debitCol: debitCol !== -1 ? debitCol : undefined,
  };
}

export function parseAmount(raw: string): number {
  // Strip currency symbols/codes, whitespace and Swiss thousands separators
  let s = raw
    .replace(/[€$£¥\s'’]/g, "")
    .replace(/^(EUR|USD|GBP|CHF|JPY|CAD|AUD)|(EUR|USD|GBP|CHF|JPY|CAD|AUD)$/gi, "")
    .replace(/[\u2212\u2013]/g, "-");
  if (/^[^-]*\d-$/.test(s)) { s = "-" + s.slice(0, -1); } // trailing minus: "12,99-"
  if (!/^[+-]?[\d.,]*\d[.,]?$/.test(s)) { return NaN; }

  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  let decimal: string | null = null;
  if (lastComma !== -1 && lastDot !== -1) {
    decimal = lastComma > lastDot ? "," : ".";
  } else if (lastComma !== -1 || lastDot !== -1) {
    const separator = lastComma !== -1 ? "," : ".";
    // Money has at most two decimals, so "1.290" and "1.234.567" are thousands
    const isThousands = /^[+-]?[1-9]\d{0,2}([.,]\d{3})+$/.test(s);
    decimal = isThousands ? null : separator;
  }

  const normalized = [...s]
    .map((c) => (c === decimal ? "." : c === "," || c === "." ? "" : c))
    .join("");
  return Number(normalized);
}

type DateOrder = "dmy" | "mdy";

function buildDate(year: number, month: number, day: number): Date | null {
  const date = new Date(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

const SLASH_DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/;

/** "03/05/2024" is ambiguous: use the other rows of the file to decide, day first if they don't tell. */
export function detectSlashDateOrder(rawDates: string[]): DateOrder {
  const matches = rawDates.map((d) => d.trim().match(SLASH_DATE)).filter((m) => m !== null);
  const monthFirst = matches.some((m) => Number(m[2]) > 12) && !matches.some((m) => Number(m[1]) > 12);
  return monthFirst ? "mdy" : "dmy";
}

/** Parse to local midnight, so getDate() matches the calendar day in the file. */
export function parseDate(raw: string, slashOrder: DateOrder): Date | null {
  const s = raw.trim();

  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/);
  if (iso) { return buildDate(Number(iso[1]), Number(iso[2]), Number(iso[3])); }

  // Must come before the Date constructor, which reads "05.03.2024" as May 3
  const numeric = s.match(/^(\d{1,2})[.-](\d{1,2})[.-](\d{4}|\d{2})\b/) ?? s.match(SLASH_DATE);
  if (numeric) {
    const [, first, second, y] = numeric;
    const year = y.length === 2 ? 2000 + Number(y) : Number(y);
    const monthFirst = s.includes("/") && slashOrder === "mdy";
    return monthFirst
      ? buildDate(year, Number(first), Number(second))
      : buildDate(year, Number(second), Number(first));
  }

  const other = new Date(s); // "Jan 15, 2024"
  return isNaN(other.getTime()) ? null : other;
}

export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function parseBankStatement(
  rows: string[][],
  mapping: ColumnMapping
): BankTransaction[] {
  const result: BankTransaction[] = [];
  const slashOrder = detectSlashDateOrder(rows.map((row) => row[mapping.dateCol] ?? ""));

  // Account statements book charges as negative amounts, card statements usually as positive ones.
  // The more frequent sign is taken as the charges, the other one is skipped as credits.
  const signs = rows.map((row) => Math.sign(parseAmount(row[mapping.amountCol] ?? "")));
  const chargesAreNegative =
    signs.filter((s) => s === -1).length > signs.filter((s) => s === 1).length;

  for (const row of rows) {
    const rawDate = row[mapping.dateCol] ?? "";
    const desc = row[mapping.descCol] ?? "";
    const rawAmount =
      mapping.debitCol !== undefined
        ? row[mapping.debitCol] ?? ""
        : row[mapping.amountCol] ?? "";

    if (!rawDate || !desc || !rawAmount) { continue; }

    const date = parseDate(rawDate, slashOrder);
    if (!date) { continue; }

    const parsed = parseAmount(rawAmount);
    // A debit column holds only charges, with or without a minus sign
    const amount =
      mapping.debitCol !== undefined ? Math.abs(parsed) : chargesAreNegative ? -parsed : parsed;
    if (isNaN(amount) || amount <= 0) { continue; } // skip credits / zero

    result.push({ date, description: desc, amount, rawRow: row });
  }
  return result;
}

// ---------------------------------------------------------------------------
// Recurring charge detection
// ---------------------------------------------------------------------------

export interface RecurringCandidate {
  name: string;
  /** Normalised merchant key used for grouping */
  key: string;
  occurrences: BankTransaction[];
  averageAmount: number;
  /** Best-guess billing frequency */
  frequency: "monthly" | "yearly" | "quarterly" | "biannually" | "weekly";
  /** Day of month most commonly charged */
  dayOfMonth: number;
  /** Earliest transaction date (ISO YYYY-MM-DD) */
  firstSeen: string;
}

function normalizeMerchant(desc: string): string {
  return desc
    .toLowerCase()
    .replace(/[0-9]{4,}/g, "") // strip long numbers (order IDs, etc.)
    .replace(/[^a-zäöüß ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 3) // keep first 3 words
    .join(" ");
}

/** Most common day; on a tie the most recently charged one. An average would turn 31 and 1 into 16. */
function mostCommonDay(dates: Date[]): number {
  const counts = new Map<number, number>();
  for (const date of dates) {
    counts.set(date.getDate(), (counts.get(date.getDate()) ?? 0) + 1);
  }
  const newestFirst = [...dates].sort((a, b) => b.getTime() - a.getTime()).map((d) => d.getDate());
  return newestFirst.reduce((best, day) => (counts.get(day)! > counts.get(best)! ? day : best));
}

function guessFrequency(
  dates: Date[]
): RecurringCandidate["frequency"] {
  if (dates.length < 2) { return "monthly"; }
  const sorted = [...dates].sort((a, b) => a.getTime() - b.getTime());
  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    gaps.push(
      (sorted[i].getTime() - sorted[i - 1].getTime()) / (1000 * 60 * 60 * 24)
    );
  }
  const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  if (avg < 10) { return "weekly"; }
  if (avg < 45) { return "monthly"; }
  if (avg < 100) { return "quarterly"; }
  if (avg < 200) { return "biannually"; }
  return "yearly";
}

export function detectRecurring(
  transactions: BankTransaction[],
  minOccurrences = 2
): RecurringCandidate[] {
  const groups = new Map<string, BankTransaction[]>();

  for (const tx of transactions) {
    const key = normalizeMerchant(tx.description);
    if (!groups.has(key)) { groups.set(key, []); }
    groups.get(key)!.push(tx);
  }

  const candidates: RecurringCandidate[] = [];

  for (const [key, txs] of groups) {
    if (txs.length < minOccurrences) { continue; }

    // Check amounts are similar (within 20% of median)
    const amounts = txs.map((t) => t.amount).sort((a, b) => a - b);
    const median = amounts[Math.floor(amounts.length / 2)];
    const consistent = amounts.every(
      (a) => Math.abs(a - median) / median < 0.2
    );
    if (!consistent) { continue; }

    const dates = txs.map((t) => t.date);
    const frequency = guessFrequency(dates);
    const dayOfMonth = mostCommonDay(dates);

    candidates.push({
      name: txs[0].description,
      key,
      occurrences: txs,
      averageAmount: Math.round((amounts.reduce((a, b) => a + b, 0) / amounts.length) * 100) / 100,
      frequency,
      dayOfMonth,
      firstSeen: toIsoDate(dates.reduce((a, b) => (a < b ? a : b))),
    });
  }

  return candidates.sort((a, b) => b.occurrences.length - a.occurrences.length);
}

// ---------------------------------------------------------------------------
// Pivot / Google Sheets migration format
//
// Supports two shapes:
//   A) Simple English format:
//      Name | Category | Interval | Jan 2024 | Feb 2024 | ...
//
//   B) Real-world German pivot with group headers:
//      Gruppe | Beschreibung | Häufigkeit | Jänner | Februar | ... | Dezember | | Summe
//      Gemeinde                                        ← group header row (only col 0 set)
//      1.389,08 € | Kanal/Wasser | Quartal | 145,62 € | ...   ← first item in group
//                 | Strom        | Monatlich| 150,00 € | ...   ← subsequent items
// ---------------------------------------------------------------------------

/** German (incl. Austrian) month names → 0-based month index */
const GERMAN_MONTHS: Record<string, number> = {
  // Austrian/Southern German
  jänner: 0,
  // Standard German
  januar: 0, jan: 0,
  februar: 1, feb: 1,
  märz: 2, maerz: 2, mär: 2, mar: 2,
  april: 3, apr: 3,
  mai: 4,
  juni: 5, jun: 5,
  juli: 6, jul: 6,
  august: 7, aug: 7,
  september: 8, sep: 8, sept: 8,
  oktober: 9, okt: 9,
  november: 10, nov: 10,
  dezember: 11, dez: 11,
  // English fallbacks
  january: 0, february: 1, march: 2, may: 4, june: 5, july: 6,
  october: 9, december: 11,
};

export interface PivotRow {
  name: string;
  category: string;
  frequency: string;
  rawFrequency: string;
  hasExplicitFrequency: boolean;
  averageAmount: number;
  currency: string;
  startDate: string; // ISO YYYY-MM-DD
  /** Only known without an interval; with one, see getPriceVersions() */
  endDate: string | null;
  /** Last month of the sheet in which anything was paid (YYYY-MM-DD, first of the month) */
  lastDataMonth: string;
  /** From a day column, null if the file has none or the cell is empty */
  dayOfMonth: number | null;
  /** Text of a card / payment method column, "" if there is none */
  paymentMethodText: string;
  monthOccurrences: { date: string; amount: number; monthIndex: number }[];
  hasPriceVariance: boolean;
  minAmount: number;
  maxAmount: number;
}

/**
 * Parse a column header as a month reference.
 * Supports: "Jan 2024", "Jänner", "01/2024", "2024-01".
 * When no year is present, `fallbackYear` is used (defaults to current year).
 */
/** Whether a month column has no year ("Jänner"), so that the user has to choose one. */
export function hasMonthWithoutYear(headers: string[]): boolean {
  return headers.some((header) => header.trim().toLowerCase() in GERMAN_MONTHS);
}

function parseDayOfMonth(raw: string): number | null {
  const match = raw.trim().match(/^(\d{1,2})\.?$/);
  const day = match ? Number(match[1]) : 0;
  return day >= 1 && day <= 31 ? day : null;
}

function parseMonthHeader(header: string, fallbackYear = new Date().getFullYear()): Date | null {
  const h = header.trim().toLowerCase();

  // "Jan 2024" / "Jänner 2024"
  const withYear = h.match(/^([a-zäöü]{2,9})\s+(\d{4})$/);
  if (withYear) {
    const m = GERMAN_MONTHS[withYear[1]];
    if (m !== undefined) { return new Date(Date.UTC(parseInt(withYear[2]), m, 1)); }
    // English month name via Date constructor
    const d = new Date(`${withYear[1]} 1, ${withYear[2]}`);
    if (!isNaN(d.getTime())) { return new Date(Date.UTC(d.getFullYear(), d.getMonth(), 1)); }
  }

  // "01/2024"
  const numeric = h.match(/^(\d{1,2})\/(\d{4})$/);
  if (numeric) { return new Date(Date.UTC(parseInt(numeric[2]), parseInt(numeric[1]) - 1, 1)); }

  // "2024-01"
  const iso = h.match(/^(\d{4})-(\d{2})$/);
  if (iso) { return new Date(Date.UTC(parseInt(iso[1]), parseInt(iso[2]) - 1, 1)); }

  // German/Austrian month name without year (e.g. "Jänner", "März")
  const m = GERMAN_MONTHS[h];
  if (m !== undefined) { return new Date(Date.UTC(fallbackYear, m, 1)); }

  return null;
}

/** Map German/English frequency text (or numeric shorthand) to app frequency strings */
function mapFrequency(raw: string): string {
  const s = raw.toLowerCase().trim();
  // "6-monatlich", "alle 3 Monate"; other numbers have no interval in the app
  const everyMonths = s.match(/(\d+)\s*-?\s*(?:monat|month)/);
  if (everyMonths) {
    return ({ 1: "monthly", 3: "quarterly", 6: "biannually", 12: "yearly" } as Record<string, string>)[everyMonths[1]] ?? "";
  }
  if (/monatl|monthly/.test(s)) { return "monthly"; }
  // "Quartal", "Qartal" (typo — missing 'u'), "quartalsweise", "quarterly"
  if (/q.?artal|quarter|viertelj/.test(s)) { return "quarterly"; }
  // Before yearly: "halbjährlich" and "biannually" contain the yearly keywords
  if (/halbj|biann|semi/.test(s)) { return "biannually"; }
  if (/j.hrl|annual|yearly/.test(s)) { return "yearly"; }
  // Pivot cells hold the amount of a whole month, so weekly rows are charged once a month
  if (/w.chent|weekly/.test(s)) { return "monthly"; }
  // Numeric: 1=monthly, 3=quarterly, 6=biannually, 12=yearly
  if (s === "1") { return "monthly"; }
  if (s === "3") { return "quarterly"; }
  if (s === "6") { return "biannually"; }
  if (s === "12") { return "yearly"; }
  return "";
}

/** Infer billing frequency from the average gap between the paid months, given in order */
function inferFrequency(paidMonths: Date[]): string {
  if (paidMonths.length === 1) { return "yearly"; }
  const first = paidMonths[0];
  const last = paidMonths[paidMonths.length - 1];
  const months =
    (last.getUTCFullYear() - first.getUTCFullYear()) * 12 + last.getUTCMonth() - first.getUTCMonth();
  const gap = months / (paidMonths.length - 1);
  if (gap < 2) { return "monthly"; }
  if (gap < 4.5) { return "quarterly"; }
  if (gap < 9) { return "biannually"; }
  return "yearly";
}

export function parsePivotCsv(rows: string[][], fallbackYear = new Date().getFullYear()): PivotRow[] {
  if (rows.length < 2) { return []; }

  const headers = rows[0];
  const h = headers.map((s) => s.toLowerCase().trim());

  // ── Locate well-known columns ─────────────────────────────────────────────
  // German: Gruppe | Beschreibung | Häufigkeit
  // English: (group) | name/service | interval/frequency
  const groupCol = h.findIndex((s) => /^gruppe$|^group$|^cat/.test(s));
  const nameCol = h.findIndex((s) =>
    /^name$|^service$|^subscription|^beschreibung$|^bezeichnung$/.test(s)
  );
  const freqCol = h.findIndex((s) =>
    /^h.ufigkeit$|^interval$|^frequency$|^freq$|^billing(?! day)/.test(s)
  );
  const dayCol = h.findIndex((s) =>
    /^tag$|^tag des monats$|^abbuchungstag$|^day$|^day of month$|^billing day$/.test(s)
  );
  const paymentCol = h.findIndex((s) =>
    /^karte$|^kreditkarte$|^zahlungsart$|^card$|^credit card$|^payment method$/.test(s)
  );

  // ── Locate month columns (skip "Summe" / total columns) ───────────────────
  const SKIP_HEADERS = /^summe$|^total$|^gesamt$|^sum$/;
  const monthCols: { index: number; date: Date }[] = [];
  for (let i = 0; i < headers.length; i++) {
    const raw = headers[i].trim();
    if (SKIP_HEADERS.test(raw.toLowerCase())) { continue; }
    const d = parseMonthHeader(raw, fallbackYear);
    if (d) { monthCols.push({ index: i, date: d }); }
  }

  // We need at least a name column OR month columns to proceed
  if (monthCols.length === 0) { return []; }

  // Effective name column: if no header found, try column 1 (common in German pivot)
  const effectiveNameCol = nameCol !== -1 ? nameCol : (groupCol !== -1 ? groupCol + 1 : 1);

  // With an interval, trailing months without any amount count as not filled in yet, not as skipped.
  const filledMonths = monthCols
    .filter(({ index }) => rows.slice(1).some((row) => (row[effectiveNameCol]?.trim() ?? "") !== "" && parseAmount(row[index]?.trim() ?? "") > 0))
    .map(({ date }) => date.getTime());
  const lastDataMonth = new Date(Math.max(...filledMonths));

  const results: PivotRow[] = [];
  let currentCategory = "";

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];

    const rawGroup = groupCol !== -1 ? (row[groupCol]?.trim() ?? "") : "";
    const rawName = row[effectiveNameCol]?.trim() ?? "";
    const rawFreq = freqCol !== -1 ? (row[freqCol]?.trim() ?? "") : "";

    // ── Group header row: only the group column has text, name is empty ───
    if (rawName === "" && rawGroup !== "" && !parseAmount(rawGroup)) {
      currentCategory = rawGroup;
      continue;
    }

    // ── Skip rows with no subscription name ───────────────────────────────
    if (rawName === "") { continue; }

    // ── Group subtotal row: group col has a currency amount, ignore it ────
    // (name is filled — this IS a data row; just discard the group-total cell)

    // Use the group column value as category only if it's a plain text name,
    // not a currency amount (those are group subtotals placed in the Gruppe cell)
    const categoryFromRow =
      rawGroup && !parseAmount(rawGroup) ? rawGroup : currentCategory;
    const category = categoryFromRow || "";

    // ── Parse monthly amounts ─────────────────────────────────────────────
    const monthAmounts: { date: Date; amount: number; monthIndex: number }[] = [];
    for (let mi = 0; mi < monthCols.length; mi++) {
      const mc = monthCols[mi];
      const raw = row[mc.index]?.trim() ?? "";
      const amount = parseAmount(raw);
      if (!isNaN(amount) && amount > 0) {
        monthAmounts.push({ date: mc.date, amount, monthIndex: mi });
      }
    }

    if (monthAmounts.length === 0) { continue; }

    // ── Frequency ─────────────────────────────────────────────────────────
    // Track whether the user explicitly provided a frequency in the CSV.
    const hasExplicitFrequency = rawFreq.trim() !== "" && mapFrequency(rawFreq.trim()) !== "";
    let frequency = hasExplicitFrequency ? mapFrequency(rawFreq.trim()) : "";
    if (!frequency) {
      frequency = inferFrequency(
        monthAmounts.map((m) => m.date).sort((a, b) => a.getTime() - b.getTime())
      );
    }

    // ── Average / start / end ─────────────────────────────────────────────
    const amounts = monthAmounts.map((m) => m.amount);
    const avgAmount =
      Math.round((amounts.reduce((a, b) => a + b, 0) / amounts.length) * 100) / 100;

    const sortedMonths = [...monthAmounts].sort(
      (a, b) => a.date.getTime() - b.date.getTime()
    );
    const firstMonth = sortedMonths[0].date;
    const lastMonth = sortedMonths[sortedMonths.length - 1].date;
    // Only infer end date from payment pattern when no explicit frequency was given.
    // A yearly expense that appears once in the data window should not be marked as ended.
    const isEnded = !hasExplicitFrequency && lastMonth.getTime() < monthCols[monthCols.length - 1].date.getTime();

    // ── Detect currency ────────────────────────────────────────────────────
    const currencyMatch = row
      .slice(Math.min(...monthCols.map((mc) => mc.index)))
      .join("")
      .match(/[€$£¥]/);
    const currency = currencyMatch
      ? ({ "€": "EUR", $: "USD", "£": "GBP", "¥": "JPY" }[currencyMatch[0]] ?? "EUR")
      : "EUR";

    // ── Price variance ────────────────────────────────────────────────────
    const minAmount = Math.min(...amounts);
    const maxAmount = Math.max(...amounts);
    const hasPriceVariance = minAmount !== maxAmount;

    results.push({
      name: rawName,
      category,
      frequency,
      rawFrequency: rawFreq.trim(),
      hasExplicitFrequency,
      averageAmount: avgAmount,
      currency,
      startDate: firstMonth.toISOString().slice(0, 10),
      endDate: isEnded ? lastMonth.toISOString().slice(0, 10) : null,
      lastDataMonth: lastDataMonth.toISOString().slice(0, 10),
      dayOfMonth: dayCol !== -1 ? parseDayOfMonth(row[dayCol] ?? "") : null,
      paymentMethodText: paymentCol !== -1 ? (row[paymentCol]?.trim() ?? "") : "",
      monthOccurrences: sortedMonths.map((m) => ({
        date: m.date.toISOString().slice(0, 10),
        amount: m.amount,
        monthIndex: m.monthIndex,
      })),
      hasPriceVariance,
      minAmount,
      maxAmount,
    });
  }

  return results;
}

// ---------------------------------------------------------------------------
// Format detection
// ---------------------------------------------------------------------------

export type CsvFormat = "bank" | "pivot" | "unknown";

export function detectFormat(rows: string[][]): CsvFormat {
  if (rows.length < 2) { return "unknown"; }
  const headers = rows[0].map((h) => h.toLowerCase().trim());

  // Pivot: has a column that looks like a month name
  const hasMonthCol = rows[0].some((h) => parseMonthHeader(h.trim()) !== null);
  if (hasMonthCol) { return "pivot"; }

  // Bank: has date + description + amount columns
  const mapping = detectColumns(headers);
  if (mapping) { return "bank"; }

  return "unknown";
}
