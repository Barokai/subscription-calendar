"use client";

import { type MouseEvent, useEffect, useRef, useState } from "react";
import type { Income } from "@/lib/incomes";
import type { Subscription } from "@/lib/subscriptions";

/** Clicks in here do not count as clicks elsewhere: icons and "show more" handle them on their own. */
const INSIDE = [
  "[data-subscription-detail]",
  "[data-income-detail]",
  "[data-subscription-icon]",
  "[data-income-icon]",
  "[data-show-more]",
].join(", ");

/** What is hovered, selected and expanded in the calendar, and the mouse handlers for it. */
export function useCalendarPopups() {
  const [hoverPosition, setHoverPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hoveredSubscription, setHoveredSubscription] = useState<Subscription | null>(null);
  const [selectedSubscription, setSelectedSubscription] = useState<Subscription | null>(null);
  const [hoveredIncome, setHoveredIncome] = useState<Income | null>(null);
  const [selectedIncome, setSelectedIncome] = useState<Income | null>(null);
  const [incomeHoverPosition, setIncomeHoverPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const incomeHoverTimeoutRef = useRef<number | null>(null);
  const hoverTimeoutRef = useRef<number | null>(null);
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());

  // A click elsewhere closes the details and collapses expanded days.
  const somethingOpen = selectedSubscription !== null || selectedIncome !== null || expandedDays.size > 0;
  useEffect(() => {
    if (!somethingOpen) {
      return;
    }
    const handleClickOutside = (event: globalThis.MouseEvent) => {
      if ((event.target as Element).closest(INSIDE)) {
        return;
      }
      setSelectedSubscription(null);
      setSelectedIncome(null);
      setExpandedDays(new Set());
    };
    // Deferred, so that the click that opened something does not close it again
    const timer = setTimeout(() => document.addEventListener("click", handleClickOutside), 0);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", handleClickOutside);
    };
  }, [somethingOpen]);

  const handleSubscriptionHover = (
    subscription: Subscription,
    event: MouseEvent
  ): void => {
    // Only handle hover if nothing is selected
    if (selectedSubscription) {
      return;
    }

    // Clear any existing timeout
    if (hoverTimeoutRef.current !== null) {
      window.clearTimeout(hoverTimeoutRef.current);
    }

    // Set a small timeout to prevent flickering on quick mouse movements
    hoverTimeoutRef.current = window.setTimeout(() => {
      setHoveredSubscription(subscription);
      setHoverPosition({ x: event.clientX, y: event.clientY });
    }, 100);
  };

  const handleSubscriptionClick = (
    subscription: Subscription,
    event: MouseEvent
  ): void => {
    // Clear any hover timeout
    if (hoverTimeoutRef.current !== null) {
      window.clearTimeout(hoverTimeoutRef.current);
      setHoveredSubscription(null);
    }

    // Toggle selection
    const isDeselecting = subscription === selectedSubscription;
    setSelectedSubscription(isDeselecting ? null : subscription);
    setSelectedIncome(null);

    if (isDeselecting) {
      return; // If deselecting, no need to update position
    }

    // Get viewport dimensions
    const viewportWidth = window.innerWidth;
    const isMobile = viewportWidth < 640; // sm breakpoint in Tailwind

    // Calculate position - centered on mobile
    const x = isMobile
      ? viewportWidth / 2 // Center on screen for mobile
      : event.clientX; // Use click position for desktop

    // Position above the clicked element by default
    const y = event.clientY;

    setHoverPosition({ x, y });
  };

  const handleSubscriptionLeave = (): void => {
    // Don't clear hover if an item is selected
    if (selectedSubscription) {
      return;
    }

    if (hoverTimeoutRef.current !== null) {
      window.clearTimeout(hoverTimeoutRef.current);
    }
    hoverTimeoutRef.current = window.setTimeout(() => {
      setHoveredSubscription(null);
    }, 300);
  };

  const handleIncomeHover = (income: Income, event: MouseEvent): void => {
    if (selectedIncome) {return;}
    if (incomeHoverTimeoutRef.current !== null) {window.clearTimeout(incomeHoverTimeoutRef.current);}
    incomeHoverTimeoutRef.current = window.setTimeout(() => {
      setHoveredIncome(income);
      setIncomeHoverPosition({ x: event.clientX, y: event.clientY });
    }, 100);
  };

  const handleIncomeLeave = (): void => {
    if (selectedIncome) {return;}
    if (incomeHoverTimeoutRef.current !== null) {window.clearTimeout(incomeHoverTimeoutRef.current);}
    incomeHoverTimeoutRef.current = window.setTimeout(() => setHoveredIncome(null), 300);
  };

  const handleIncomeClick = (income: Income, event: MouseEvent): void => {
    if (incomeHoverTimeoutRef.current !== null) {window.clearTimeout(incomeHoverTimeoutRef.current);}
    setHoveredIncome(null);
    const isDeselecting = selectedIncome?.id === income.id;
    setSelectedIncome(isDeselecting ? null : income);
    setSelectedSubscription(null);
    if (!isDeselecting) {
      const vw = window.innerWidth;
      const x = vw < 640 ? vw / 2 : event.clientX;
      setIncomeHoverPosition({ x, y: event.clientY });
    }
  };

  /** Dragging an icon must not open its details. */
  const cancelSubscriptionHover = (): void => {
    if (hoverTimeoutRef.current !== null) {
      window.clearTimeout(hoverTimeoutRef.current);
    }
    setHoveredSubscription(null);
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

  const closeSubscriptions = (): void => {
    setSelectedSubscription(null);
    setHoveredSubscription(null);
    setExpandedDays(new Set());
  };

  return {
    hoverPosition,
    hoveredSubscription,
    selectedSubscription,
    setSelectedSubscription,
    hoveredIncome,
    selectedIncome,
    setSelectedIncome,
    incomeHoverPosition,
    expandedDays,
    handleSubscriptionHover,
    handleSubscriptionLeave,
    handleSubscriptionClick,
    handleIncomeHover,
    handleIncomeLeave,
    handleIncomeClick,
    cancelSubscriptionHover,
    toggleDayExpansion,
    closeSubscriptions,
  };
}

export type CalendarPopups = ReturnType<typeof useCalendarPopups>;
