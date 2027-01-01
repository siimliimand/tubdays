"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** The header's links on a phone. Works without scripts; a new page closes it. */
export function MobileMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details key={usePathname()} className="group sm:hidden">
      <summary
        aria-label={label}
        className="-mr-2.5 flex size-11 cursor-pointer list-none items-center justify-center rounded-lg [&::-webkit-details-marker]:hidden"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 fill-none stroke-current stroke-2 [stroke-linecap:round]">
          <path d="M3 7h18M3 17h18" className="group-open:hidden" />
          <path d="M5 5l14 14M19 5L5 19" className="hidden group-open:block" />
        </svg>
      </summary>
      <div className="absolute inset-x-0 top-full z-20 border-b border-line bg-white px-4 py-2 shadow-lg">{children}</div>
    </details>
  );
}
