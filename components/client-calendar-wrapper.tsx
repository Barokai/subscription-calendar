"use client";
import dynamic from "next/dynamic";
import LoadingScreen from "@/components/LoadingScreen";

// Rendered in the browser only: it reads localStorage right away
const ClientCalendarWrapper = dynamic(() => import("@/components/subscription-calendar"), {
  ssr: false,
  loading: () => <LoadingScreen content="calendar" />,
});

export default ClientCalendarWrapper;
