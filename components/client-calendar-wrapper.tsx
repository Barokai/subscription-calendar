"use client";
import dynamic from "next/dynamic";

// Rendered in the browser only: it reads localStorage right away
const ClientCalendarWrapper = dynamic(() => import("@/components/subscription-calendar"), {
  ssr: false,
  loading: () => (
    <div className="flex justify-center items-center h-64">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
    </div>
  ),
});

export default ClientCalendarWrapper;
