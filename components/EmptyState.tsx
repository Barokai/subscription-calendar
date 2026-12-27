"use client";

import React from "react";

interface EmptyStateProps {
  title: string;
  text: string;
  actions?: { label: string; onClick: () => void }[];
}

/** Says what appears here once there is data, and offers the next step. */
export default function EmptyState({ title, text, actions = [] }: EmptyStateProps) {
  return (
    <section className="rounded-lg border border-dashed border-gray-300 dark:border-gray-600 px-4 py-6 text-center">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mx-auto mt-1 max-w-prose text-sm text-gray-600 dark:text-gray-400">{text}</p>
      {actions.length > 0 && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {actions.map(({ label, onClick }) => (
            <button
              key={label}
              type="button"
              onClick={onClick}
              className="px-3 py-2 rounded-md border text-sm font-medium transition-colors border-gray-300 text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
