import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/AdminNav";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// No access check here: it would not protect actions, so each page and action calls requireAdmin().
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8">
      <AdminNav />
      {children}
    </main>
  );
}
