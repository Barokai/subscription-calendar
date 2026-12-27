import dynamic from "next/dynamic";
import type { ComponentType } from "react";

/** A component whose code is loaded when it is first shown. */
export function lazy<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  return dynamic(() =>
    load().catch(() => {
      // A new deployment removes the old files; loading the page again gets the new ones
      window.location.reload();
      return new Promise<never>(() => {});
    })
  );
}
