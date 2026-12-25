"use client";

import { type MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import type { Income } from "@/lib/incomes";
import type { Subscription } from "@/lib/subscriptions";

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

    // Add event listener for click outside
    setTimeout(() => {
      document.addEventListener("click", handleClickOutside);
    }, 0);
  };

  // Function to handle clicks outside the subscription/income detail
  const handleClickOutside = useCallback(
    (event: globalThis.MouseEvent) => {
      const target = event.target as HTMLElement;
      const isSubscriptionIcon = target.closest("[data-subscription-icon]");
      const isSubscriptionDetail = target.closest("[data-subscription-detail]");
      const isIncomeDetail = target.closest("[data-income-detail]");
      const isIncomeIcon = target.closest("[data-income-icon]");
      const isShowMoreButton = target.closest("[data-show-more]");

      if (!isSubscriptionIcon && !isSubscriptionDetail && selectedSubscription) {
        setSelectedSubscription(null);
      }
      if (!isIncomeIcon && !isIncomeDetail && selectedIncome) {
        setSelectedIncome(null);
      }
      if (!selectedSubscription && !selectedIncome) {
        document.removeEventListener("click", handleClickOutside);
      }

      if (!isShowMoreButton && !isSubscriptionIcon && expandedDays.size > 0) {
        setExpandedDays(new Set());
      }
    },
    [selectedSubscription, selectedIncome, expandedDays]
  );

  // Make sure to clean up event listener when component unmounts
  useEffect(() => {
    return () => {
      document.removeEventListener("click", handleClickOutside);
    };
  }, [handleClickOutside]);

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
    if (!isDeselecting) {
      const vw = window.innerWidth;
      const x = vw < 640 ? vw / 2 : event.clientX;
      setIncomeHoverPosition({ x, y: event.clientY });
      setTimeout(() => document.addEventListener("click", handleClickOutside), 0);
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
