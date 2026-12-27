// User preferences, stored in the browser
import type { BudgetChoices } from '@/lib/budget';

export interface CalendarSettings {
  isDarkMode: boolean;
  demoMode: boolean;
}

const STORAGE_KEYS = {
  DARK_MODE: 'subscriptionCalendarDarkMode',
  DEMO_MODE: 'subscriptionCalendarDemoMode',
  BUDGET_GROUPS: 'subscriptionCalendarBudgetGroups'
};

// Synchronous on purpose: demo mode must be known before the first render,
// otherwise the data hooks contact Supabase first.
export const loadSettings = (): CalendarSettings => {
  if (typeof window === 'undefined') {
    return { isDarkMode: true, demoMode: false };
  }

  const demoParam = new URLSearchParams(window.location.search).get('demo');

  return {
    isDarkMode: localStorage.getItem(STORAGE_KEYS.DARK_MODE) !== 'false',
    demoMode: demoParam === 'true' || localStorage.getItem(STORAGE_KEYS.DEMO_MODE) === 'true'
  };
};

/** Runs while the page is read, before anything is drawn: the loading screen needs the saved theme. */
export const THEME_SCRIPT = `try{var light=localStorage.getItem("${STORAGE_KEYS.DARK_MODE}")==="false"}catch(e){}document.documentElement.classList.add(light?"light":"dark")`;

export const saveSettings = (settings: Partial<CalendarSettings>): void => {
  if (typeof window === 'undefined') {
    return;
  }

  if (settings.isDarkMode !== undefined) {
    localStorage.setItem(STORAGE_KEYS.DARK_MODE, settings.isDarkMode.toString());
  }

  if (settings.demoMode !== undefined) {
    localStorage.setItem(STORAGE_KEYS.DEMO_MODE, settings.demoMode.toString());
  }
};

export const loadBudgetChoices = (): BudgetChoices => {
  if (typeof window === 'undefined') {
    return {};
  }
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.BUDGET_GROUPS) ?? '{}') ?? {};
  } catch {
    return {};
  }
};

export const saveBudgetChoices = (choices: BudgetChoices): void => {
  localStorage.setItem(STORAGE_KEYS.BUDGET_GROUPS, JSON.stringify(choices));
};
