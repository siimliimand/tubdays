import { serializeJsonLd } from "@/lib/seo/serialize";

export function JsonLd({ data }: { data: object }) {
  // Never JSON.stringify here: company data could close the script tag.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
