// User preferences, stored in the browser

export interface CalendarSettings {
  isDarkMode: boolean;
  demoMode: boolean;
}

const STORAGE_KEYS = {
  DARK_MODE: 'subscriptionCalendarDarkMode',
  DEMO_MODE: 'subscriptionCalendarDemoMode'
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
