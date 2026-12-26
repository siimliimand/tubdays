import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuidePage } from "@/components/content/GuidePage";
import { findGuide, type Guide } from "@/lib/content/guides";
import { contentMetadata } from "@/lib/content/metadata";
import { PATHS } from "@/lib/seo/url";

// No Suspense above the lookup, so that an unknown guide answers 404 and not 200.
export const instant = false;

interface Props {
  params: Promise<{ slug: string }>;
}

async function load({ params }: Props): Promise<Guide> {
  return findGuide((await params).slug) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const guide = await load(props);
  return contentMetadata(
    { path: PATHS.guide(guide.slug), title: guide.title, description: guide.description },
    guide.published,
  );
}

export default async function GuideRoute(props: Props) {
  return <GuidePage guide={await load(props)} />;
}
