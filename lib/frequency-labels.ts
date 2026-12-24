import type { Locale } from "@/locales/en";

/** Localized name of a payment frequency, or the raw value if it is unknown. */
export function getFrequencyLabel(t: Locale, frequency: string): string {
  const labels: Record<string, string> = {
    once: t.subscriptionForm.frequencyOnce,
    monthly: t.subscriptionForm.frequencyMonthly,
    yearly: t.subscriptionForm.frequencyYearly,
    quarterly: t.subscriptionForm.frequencyQuarterly,
    biannually: t.subscriptionForm.frequencyBiannually,
    weekly: t.subscriptionForm.frequencyWeekly,
  };
  return labels[frequency.toLowerCase()] ?? frequency;
}
