import Link from "next/link";
import { JsonLd } from "@/components/layout/JsonLd";
import { TextPage } from "@/components/layout/TextPage";
import type { Guide, GuideBlock } from "@/lib/content/guides";
import { breadcrumbLd } from "@/lib/content/jsonld";
import { PRODUCT_PAGE_KEYS } from "@/lib/content/products";
import { message } from "@/lib/directory/format";
import { SITE } from "@/lib/directory/site";
import { PATHS } from "@/lib/seo/url";
import { Breadcrumbs } from "./Breadcrumbs";

export function GuidePage({ guide }: { guide: Guide }) {
  const trail = [
    { name: message("content.guides.heading"), path: PATHS.guides },
    { name: guide.title, path: PATHS.guide(guide.slug) },
  ];

  return (
    <TextPage title={guide.title} draft={!guide.published} above={<Breadcrumbs trail={trail} />}>
      <JsonLd data={{ "@context": "https://schema.org", ...breadcrumbLd(trail, SITE.baseUrl) }} />
      {guide.body.map((block, index) => (
        <Block key={index} block={block} />
      ))}
      <h2>{message("content.guides.next")}</h2>
      <ul>
        {PRODUCT_PAGE_KEYS.map((page) => (
          <li key={page}>
            <Link href={PATHS[page]}>{message(`content.nav.${page}`)}</Link>
          </li>
        ))}
        <li>
          <Link href={PATHS.search}>{message("content.product.search")}</Link>
        </li>
      </ul>
    </TextPage>
  );
}

function Block({ block }: { block: GuideBlock }) {
  if ("heading" in block) return <h2>{block.heading}</h2>;
  if ("text" in block) return <p>{block.text}</p>;
  if ("list" in block) {
    return (
      <ul>
        {block.list.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  }
  return (
    <p className="rounded-lg border border-dashed border-amber-500 p-3 text-sm">
      {message("content.guides.gap", { what: block.gap })}
    </p>
  );
}
