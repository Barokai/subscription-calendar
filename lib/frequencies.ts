export type Frequency = "once" | "weekly" | "monthly" | "quarterly" | "biannually" | "yearly";

interface Interval {
  paymentsPerYear: number;
  /** Payments are this many days apart, counted from the start date */
  days?: number;
  /** Payments are this many months apart, on the billing day */
  months?: number;
}

/** Everything the app knows about the intervals; the database accepts the same ones (supabase/schema.sql). */
export const INTERVALS: Record<Frequency, Interval> = {
  once: { paymentsPerYear: 0 },
  weekly: { paymentsPerYear: 52, days: 7 },
  monthly: { paymentsPerYear: 12, months: 1 },
  quarterly: { paymentsPerYear: 4, months: 3 },
  biannually: { paymentsPerYear: 2, months: 6 },
  yearly: { paymentsPerYear: 1, months: 12 },
};

export const FREQUENCIES = Object.keys(INTERVALS) as Frequency[];

/** To choose from in the forms, the most common ones first */
export const RECURRING_FREQUENCIES: Frequency[] = ["monthly", "yearly", "quarterly", "biannually", "weekly"];

export const isFrequency = (value: string): value is Frequency => (FREQUENCIES as string[]).includes(value);
