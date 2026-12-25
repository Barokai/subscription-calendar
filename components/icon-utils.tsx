import React from "react";
import { getEntrySymbol, getSymbolPath } from "@/lib/entry-symbols";
import { getServiceIcon, getServiceColor, getInitials, needsWhiteText } from "@/lib/icons";

/**
 * Renders the icon of an entry: brand icon (simple-icons), else a symbol by name and category, else initials.
 */
export const renderSubscriptionIcon = (
  name: string,
  overrideColor?: string | null,
  className?: string,
  category?: string | null
): React.ReactNode => {
  const hex = getServiceColor(name, overrideColor);
  const brandColor = `#${hex}`;
  const icon = getServiceIcon(name);
  const baseClass = `relative flex items-center justify-center rounded-full overflow-hidden select-none ${className || ""}`;

  if (icon) {
    // Inline the SVG from simple-icons with a white fill on the brand background
    return (
      <div className={baseClass} style={{ backgroundColor: brandColor }}>
        <div
          className="absolute inset-0 flex items-center justify-center p-[22%]"
          dangerouslySetInnerHTML={{
            __html: icon.svg.replace(
              "<svg ",
              `<svg fill="${needsWhiteText(hex) ? "#ffffff" : "#000000"} `
            ),
          }}
        />
      </div>
    );
  }

  const textColor = needsWhiteText(hex) ? "#ffffff" : "#000000";
  const symbol = getEntrySymbol(name, category);
  if (symbol) {
    return (
      <div className={baseClass} style={{ backgroundColor: brandColor }}>
        <svg viewBox="0 0 24 24" fill={textColor} className="w-[60%] h-[60%]" aria-hidden="true">
          <path d={getSymbolPath(symbol)} />
        </svg>
      </div>
    );
  }

  // Fallback: initials avatar
  return (
    <div className={baseClass} style={{ backgroundColor: brandColor }}>
      <span className="text-xs font-bold leading-none" style={{ color: textColor }}>
        {getInitials(name)}
      </span>
    </div>
  );
};
