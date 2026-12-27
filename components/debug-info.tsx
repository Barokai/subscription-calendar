"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ACCOUNTS_STORAGE_PREFIX } from "@/lib/accounts";

const HIDDEN_KEY = "debugInfoManuallyHidden";
const MAX_STORAGE_ITEMS = 5;

function isDevelopmentHost(): boolean {
  const { hostname, port } = window.location;
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    port === "3000" ||
    port === "3001" ||
    hostname.includes(".local")
  );
}

/** Shown on development hosts and with ?debug=true, unless it was hidden by hand. */
function shouldAutoShow(): boolean {
  try {
    if (localStorage.getItem(HIDDEN_KEY) === "true") {
      return false;
    }
  } catch {
    // Storage is blocked: there is no saved choice
  }
  return isDevelopmentHost() || new URLSearchParams(window.location.search).get("debug") === "true";
}

function readLocalStorage(): [string, string | null][] {
  try {
    // Never show balances: this panel can end up in a screenshot
    return Object.keys(localStorage)
      .filter((key) => !key.startsWith(ACCOUNTS_STORAGE_PREFIX))
      .map((key) => [key, localStorage.getItem(key)]);
  } catch (error) {
    return [["error", `Unable to access localStorage, ${error}`]];
  }
}

function subscribeToResize(onChange: () => void): () => void {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

const getWindowSize = () => `${window.innerWidth}x${window.innerHeight}`;
const subscribeToNothing = () => () => {};

/** Only rendered in the browser. */
function DebugPanel({ onHide }: { onHide: () => void }) {
  const windowSize = useSyncExternalStore(subscribeToResize, getWindowSize, () => "");
  const queryParams = [...new URLSearchParams(window.location.search)];
  const storageItems = readLocalStorage();

  return (
    <div className="fixed bottom-4 right-4 bg-black bg-opacity-80 text-white p-4 rounded-lg text-xs max-w-xs z-50">
      <div className="flex justify-between items-center mb-2">
        <h4 className="font-bold">Debug Info:</h4>
        <button
          onClick={onHide}
          className="px-2 py-0.5 text-xs bg-gray-700 text-gray-300 rounded hover:bg-gray-600"
          title="Hide/show with Ctrl+I"
        >
          Hide
        </button>
      </div>

      <div>
        <div>Window: {windowSize}</div>
        <div>URL: {window.location.href.split("?")[0]}</div>
        <div>Environment: {isDevelopmentHost() ? "development" : "production"}</div>

        {queryParams.length > 0 && (
          <div className="mt-1">
            <div className="font-semibold">Query Params:</div>
            {queryParams.map(([key, value], index) => (
              <div key={`query-${index}`} className="pl-2">
                {key}: {value}
              </div>
            ))}
          </div>
        )}

        {storageItems.length > 0 && (
          <div className="mt-1">
            <div className="font-semibold">LocalStorage:</div>
            {storageItems.slice(0, MAX_STORAGE_ITEMS).map(([key, value]) => (
              <div key={`ls-${key}`} className="pl-2">
                {key}: {String(value)}
              </div>
            ))}
            {storageItems.length > MAX_STORAGE_ITEMS && (
              <div className="pl-2 text-gray-400">+ {storageItems.length - MAX_STORAGE_ITEMS} more items</div>
            )}
          </div>
        )}

        <div className="mt-2 text-green-400">React is working!</div>
      </div>
    </div>
  );
}

export default function DebugInfo() {
  // null until it is shown or hidden by hand
  const [chosen, setChosen] = useState<boolean | null>(null);
  const autoShow = useSyncExternalStore(subscribeToNothing, shouldAutoShow, () => false);
  const visible = chosen ?? autoShow;

  const choose = (show: boolean) => {
    setChosen(show);
    try {
      localStorage.setItem(HIDDEN_KEY, String(!show));
    } catch (error) {
      console.error("Failed to save debug preference:", error);
    }
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key === "i") {
        event.preventDefault();
        choose(!visible);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [visible]);

  return visible ? <DebugPanel onHide={() => choose(false)} /> : null;
}
