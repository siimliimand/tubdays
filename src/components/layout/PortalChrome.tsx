"use client";

import { usePathname } from "next/navigation";

/** Pages that belong to one company or one booking: no way from them to the rest of the portal. */
const BARE = ["/broneeri/", "/vidin/", "/broneering/"];

interface Props {
  children: React.ReactNode;
  /** Path prefixes to leave the children out on. */
  hiddenOn?: string[];
}

/** Wraps what the root layout adds to every page: the header, the footer and the analytics beacon. */
export function PortalChrome({ children, hiddenOn = BARE }: Props) {
  const pathname = usePathname();
  return hiddenOn.some((prefix) => pathname.startsWith(prefix)) ? null : children;
}
