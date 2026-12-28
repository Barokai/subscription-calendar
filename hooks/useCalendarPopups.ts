"use client";

import { type MouseEvent, useEffect, useRef, useState } from "react";
import { clickEntry, type EntryPopup, type EntryRef, hoverEntry, leaveEntry } from "@/lib/entry-popup";
import type { Income } from "@/lib/incomes";
import type { Subscription } from "@/lib/subscriptions";

/** Clicks in here do not count as clicks elsewhere: icons and "show more" handle them on their own. */
const INSIDE = [
  "[data-detail-popup]",
  "[data-subscription-icon]",
  "[data-income-icon]",
  "[data-show-more]",
].join(", ");

const getPosition = (event: MouseEvent) => ({ x: event.clientX, y: event.clientY });

/** What is hovered, selected and expanded in the calendar, and the mouse handlers for it. */
export function useCalendarPopups() {
  const [popup, setPopup] = useState<EntryPopup | null>(null);
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
  const timerRef = useRef<number | undefined>(undefined);

  const closePopup = (): void => {
    window.clearTimeout(timerRef.current);
    setPopup(null);
  };

  const closeAll = (): void => {
    closePopup();
    setExpandedDays(new Set());
  };

  // A click elsewhere closes the details and collapses expanded days.
  const somethingOpen = popup?.isSelected || expandedDays.size > 0;
  useEffect(() => {
    if (!somethingOpen) {
      return;
    }
    const handleClickOutside = (event: globalThis.MouseEvent) => {
      if (!(event.target as Element).closest(INSIDE)) {
        setPopup(null);
        setExpandedDays(new Set());
      }
    };
    // Deferred, so that the click that opened something does not close it again
    const timer = setTimeout(() => document.addEventListener("click", handleClickOutside), 0);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", handleClickOutside);
    };
  }, [somethingOpen]);

  /** A bit later, so that nothing flickers on quick mouse movements */
  const changeSoon = (delay: number, change: (popup: EntryPopup | null) => EntryPopup | null): void => {
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setPopup(change), delay);
  };

  const handleHover = (target: EntryRef, event: MouseEvent): void => {
    const position = getPosition(event);
    changeSoon(100, (current) => hoverEntry(current, target, position));
  };

  const handleLeave = (): void => changeSoon(300, leaveEntry);

  const handleClick = (target: EntryRef, event: MouseEvent): void => {
    window.clearTimeout(timerRef.current);
    setPopup(clickEntry(popup, target, getPosition(event)));
  };

  const toggleDayExpansion = (dayKey: string) => {
    const newExpandedDays = new Set(expandedDays);
    if (newExpandedDays.has(dayKey)) {
      newExpandedDays.delete(dayKey);
    } else {
      newExpandedDays.add(dayKey);
    }
    setExpandedDays(newExpandedDays);
  };

  return {
    popup,
    expandedDays,
    handleSubscriptionHover: (entry: Subscription, event: MouseEvent) => handleHover({ kind: "subscription", entry }, event),
    handleSubscriptionClick: (entry: Subscription, event: MouseEvent) => handleClick({ kind: "subscription", entry }, event),
    handleIncomeHover: (entry: Income, event: MouseEvent) => handleHover({ kind: "income", entry }, event),
    handleIncomeClick: (entry: Income, event: MouseEvent) => handleClick({ kind: "income", entry }, event),
    handleLeave,
    toggleDayExpansion,
    closePopup,
    closeAll,
  };
}

export type CalendarPopups = ReturnType<typeof useCalendarPopups>;
