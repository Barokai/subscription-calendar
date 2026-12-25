"use client";

import { type RefObject, useEffect, useState } from "react";

const FOCUSABLE = "button, a[href], input, select, textarea, summary, [tabindex]";

const getActiveElement = () => (typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null));

/**
 * Keyboard and screen reader support for a dialog: named after its heading, focused when it opens,
 * and the focus returns to where it was when it closes. A modal one keeps the focus inside.
 */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, enabled = true, isModal = true): void {
  // An input with autoFocus has the focus before effects run
  const [openedFrom] = useState(getActiveElement);

  useEffect(() => {
    const dialog = ref.current;
    if (!enabled || !dialog) {
      return;
    }
    const active = getActiveElement();
    const previous = dialog.contains(active) ? openedFrom : active;

    const heading = dialog.querySelector("h2, h3");
    if (heading) {
      heading.id ||= `dialog-${crypto.randomUUID()}`;
      dialog.setAttribute("aria-labelledby", heading.id);
    }
    if (!dialog.contains(active)) {
      // The dialog itself, not its first input: that would open the keyboard on phones
      dialog.tabIndex = -1;
      dialog.focus({ preventScroll: true });
    }

    const keepFocusInside = (event: KeyboardEvent) => {
      if (event.key !== "Tab") {
        return;
      }
      const elements = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (element) => element.tabIndex >= 0 && !element.matches(":disabled") && element.offsetParent !== null
      );
      const current = getActiveElement();
      const edge = event.shiftKey ? elements[0] : elements.at(-1);
      if (elements.length > 0 && (current === edge || (event.shiftKey && current === dialog))) {
        event.preventDefault();
        (event.shiftKey ? elements.at(-1) : elements[0])?.focus();
      }
    };
    if (isModal) {
      dialog.addEventListener("keydown", keepFocusInside);
    }

    return () => {
      dialog.removeEventListener("keydown", keepFocusInside);
      // Not if another dialog has opened meanwhile and has the focus
      const current = getActiveElement();
      if (!current || current === document.body || dialog.contains(current)) {
        previous?.focus({ preventScroll: true });
      }
    };
  }, [ref, enabled, isModal, openedFrom]);
}
