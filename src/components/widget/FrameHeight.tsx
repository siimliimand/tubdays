"use client";

import { useEffect, useRef } from "react";

/** Tells the page that frames this one how tall the content is. `public/widget/v1.js` listens. */
export function FrameHeight({ children }: { children: React.ReactNode }) {
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.parent === window) return;
    const element = content.current!;
    const observer = new ResizeObserver(() => {
      const height = Math.ceil(element.getBoundingClientRect().height);
      // Any origin: the embedding site is not known, and a height is not a secret.
      window.parent.postMessage({ type: "tunn-widget:height", height }, "*");
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // A flex column, so that no child's margin falls outside the measured box.
  return (
    <div ref={content} className="flex flex-col">
      {children}
    </div>
  );
}
