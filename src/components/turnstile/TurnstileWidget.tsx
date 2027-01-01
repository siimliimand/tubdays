"use client";

import { useEffect, useRef } from "react";

interface TurnstileApi {
  render(element: HTMLElement, options: { sitekey: string; size: "flexible"; theme: "light" }): string | undefined;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<TurnstileApi> | undefined;

/** Loaded once, and only on pages with a form. A failed load is tried again the next time. */
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    const fail = () => {
      loading = undefined;
      script.remove();
      reject(new Error("Turnstile did not load"));
    };
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : fail());
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loading;
}

export function TurnstileWidget({ siteKey }: { siteKey: string }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let widgetId: string | undefined;
    let unmounted = false;
    loadTurnstile().then(
      (turnstile) => {
        if (unmounted) return;
        // No `language`: Turnstile has no Estonian, so it follows the browser.
        widgetId = turnstile.render(container.current!, { sitekey: siteKey, size: "flexible", theme: "light" });
      },
      // Without a token the server refuses the form and says so.
      (error: unknown) => console.warn(error),
    );
    return () => {
      unmounted = true;
      if (widgetId) window.turnstile?.remove(widgetId);
    };
  }, [siteKey]);

  return <div ref={container} className="min-h-16" />;
}
