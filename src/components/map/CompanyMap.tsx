"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cardId } from "@/components/company/card-id";
import { visibleById } from "@/lib/dom";
import { PATHS } from "@/lib/seo/url";
import EstoniaMap from "./Map";
import type { MapProps } from "./types";

/**
 * A map of companies. It loads when it is about to be seen, so that it costs nothing above it. A tap on a
 * marker goes to the company's card on this page, or without one to the company's own page.
 */
export function CompanyMap({ className, ...props }: Omit<MapProps, "selectedId" | "onSelect"> & { className: string }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [selected, setSelected] = useState<string>();

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "200px" });
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  function select(slug: string) {
    const card = visibleById(cardId(slug));
    if (!card) return router.push(PATHS.company(slug));
    setSelected(slug);
    card.scrollIntoView({ block: "center", behavior: "smooth" });
    card.querySelector("a")?.focus({ preventScroll: true });
  }

  return (
    <div ref={box} className={`bg-[#cfe5ef] ${className}`}>
      {near && <EstoniaMap {...props} className="h-full w-full" selectedId={selected} onSelect={select} />}
    </div>
  );
}
