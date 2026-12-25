"use client";

import { useEffect, useState } from "react";
import type { ExchangeRates } from "@/lib/exchange-rates";

/** Loads the exchange rates once they are needed. `failed` is reset by reloading the page. */
export function useExchangeRates(needed: boolean, demoMode: boolean) {
  const [rates, setRates] = useState<ExchangeRates | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!needed || rates || failed) {
      return;
    }
    let cancelled = false;
    // The proxy lets requests without a login through in demo mode only
    fetch(`/exchange-rates${demoMode ? "?demo=true" : ""}`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((loaded: ExchangeRates) => !cancelled && setRates(loaded))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [needed, demoMode, rates, failed]);

  return { rates, failed };
}
