"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import { useDialogFocus } from "@/hooks/useDialogFocus";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useI18n } from "@/lib/i18n";
import { getPopupPosition } from "@/lib/popup-position";
import ModalBackdrop from "./modal-backdrop";

interface DetailPopupProps {
  /** Where the mouse was */
  position: { x: number; y: number };
  isDarkMode: boolean;
  borderColor: string;
  /** Missing while hovering: such a popup has no buttons and closes by itself. */
  onClose?: () => void;
  /** Shown below the content, such as a failed delete */
  error?: string | null;
  children: React.ReactNode;
}

/** Details of an entry: next to the mouse, or as a sheet at the bottom of a phone. Always completely visible. */
export default function DetailPopup({ position, isDarkMode, borderColor, onClose, error, children }: DetailPopupProps) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState<{ left: number; top: number } | null>(null);
  const [isPhone] = useState(() => window.innerWidth < 640);
  const { x, y } = position;

  useDialogFocus(ref, !!onClose && !isPhone && !!placed, false);
  useEscapeKey(onClose ?? (() => {}), !!onClose);

  useLayoutEffect(() => {
    if (ref.current) {
      const { offsetWidth: width, offsetHeight: height } = ref.current;
      setPlaced(getPopupPosition({ x, y }, { width, height }, { width: window.innerWidth, height: window.innerHeight }));
    }
  }, [x, y, children, error]);

  const content = (
    <>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className={`absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center text-gray-600 dark:text-gray-400 transition-colors ${
            isDarkMode ? "hover:bg-gray-700 hover:text-gray-200" : "hover:bg-gray-200 hover:text-gray-900"
          }`}
          aria-label={t.overlay.closeButton}
        >
          ✕
        </button>
      )}
      {children}
      {error && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
    </>
  );
  const colors = isDarkMode ? "bg-gray-800 text-white" : "bg-white text-gray-800";

  if (isPhone) {
    // Phones have no hovering; browsers imitate it when tapping.
    return onClose ? (
      <ModalBackdrop onClose={onClose}>
        <div
          data-detail-popup="true"
          className={`relative p-5 pr-12 ${colors}`}
          style={{ borderTop: `4px solid ${borderColor}` }}
        >
          {content}
        </div>
      </ModalBackdrop>
    ) : null;
  }

  return (
    <div
      ref={ref}
      role={onClose ? "dialog" : "tooltip"}
      data-detail-popup="true"
      className={`fixed z-50 shadow-xl rounded-lg p-4 max-w-xs w-full ${onClose ? "pr-10" : ""} ${colors}`}
      style={{ ...(placed ?? { left: 0, top: 0, visibility: "hidden" }), border: `2px solid ${borderColor}` }}
    >
      {content}
    </div>
  );
}
