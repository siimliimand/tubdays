import type { Metadata } from "next";
import { StandaloneBooking } from "@/components/widget/StandaloneBooking";
import { getDirectoryCompany } from "@/lib/directory";

// No Suspense above the lookup, so that an unknown company answers 404 and not 200.
export const instant = false;

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const company = await getDirectoryCompany((await params).slug);
  return company ? { title: company.name } : {};
}

export default async function BookingLinkPage({ params }: Props) {
  return <StandaloneBooking slug={(await params).slug} channel="link" />;
}
