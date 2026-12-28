import type { Metadata } from "next";
import { FrameHeight } from "@/components/widget/FrameHeight";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <FrameHeight>{children}</FrameHeight>;
}
