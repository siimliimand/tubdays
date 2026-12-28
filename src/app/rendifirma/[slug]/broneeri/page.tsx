/** The portal's booking page of one company. */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BookingFlow } from "@/components/booking/BookingFlow";
import { isBookingOpen } from "@/lib/booking/open";
import { getDirectoryCompany } from "@/lib/directory";
import { message } from "@/lib/directory/format";
import { t } from "@/lib/i18n";
import { PATHS } from "@/lib/seo/url";

// No Suspense above the lookup, so that an unknown company answers 404 and not 200.
export const instant = false;
export const metadata: Metadata = { title: t("booking.heading"), robots: { index: false } };

export default async function BookingPage({ params }: { params: Promise<{ slug: string }> }) {
  const company = (await getDirectoryCompany((await params).slug)) ?? notFound();
  if (!(await isBookingOpen(company.slug))) redirect(PATHS.company(company.slug));

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <Link href={PATHS.company(company.slug)} prefetch={false} className="text-sm underline">
          {message("booking.back", { company: company.name })}
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight">{company.name}</h1>
      </header>
      <BookingFlow slug={company.slug} channel="portal" />
    </main>
  );
}
