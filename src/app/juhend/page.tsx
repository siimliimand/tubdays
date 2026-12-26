import type { Metadata } from "next";
import Link from "next/link";
import { TextPage } from "@/components/layout/TextPage";
import { publishedGuides } from "@/lib/content/guides";
import { contentMetadata } from "@/lib/content/metadata";
import { GUIDES_PAGE } from "@/lib/content/pages";
import { message } from "@/lib/directory/format";
import { PATHS } from "@/lib/seo/url";

// An empty list is too thin to index.
export const metadata: Metadata = contentMetadata(GUIDES_PAGE, publishedGuides().length > 0);

export default function GuidesPage() {
  const guides = publishedGuides();
  return (
    <TextPage title={message("content.guides.heading")}>
      {guides.length === 0 ? (
        <p>{message("content.guides.empty")}</p>
      ) : (
        <ul>
          {guides.map((guide) => (
            <li key={guide.slug}>
              <Link href={PATHS.guide(guide.slug)}>{guide.title}</Link>
              <p>{guide.description}</p>
            </li>
          ))}
        </ul>
      )}
    </TextPage>
  );
}
