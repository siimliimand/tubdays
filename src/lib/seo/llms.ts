/** `/llms.txt` (https://llmstxt.org): a short Markdown overview for AI assistants. */
import { canonicalUrl } from "./url";

export interface LlmsLink {
  title: string;
  /** Path on the portal. */
  path: string;
  /** One line. */
  description: string;
}

export interface LlmsTxtInput {
  baseUrl: string;
  siteName: string;
  summary: string;
  towns: readonly LlmsLink[];
  priceGuide?: LlmsLink;
  ranking?: LlmsLink;
  /** Further headings with links; one without links is left out. */
  sections?: readonly { heading: string; links: readonly LlmsLink[] }[];
  /** Once the API exists. */
  apiDocs?: LlmsLink;
}

/** Company and place names come from data, so they mustn't be able to start new Markdown blocks. */
function oneLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function buildLlmsTxt(input: LlmsTxtInput): string {
  const { baseUrl, siteName, summary, towns, priceGuide, ranking, sections = [], apiDocs } = input;
  const link = ({ title, path, description }: LlmsLink) => {
    const label = oneLine(title).replace(/[[\]\\]/g, "\\$&");
    return `- [${label}](${canonicalUrl(path, baseUrl)}): ${oneLine(description)}`;
  };
  const section = (heading: string, links: readonly (LlmsLink | undefined)[]) => {
    const rows = links.filter((item) => item !== undefined).map(link);
    return rows.length > 0 ? [`## ${heading}`, rows.join("\n")] : [];
  };

  return (
    [
      `# ${oneLine(siteName)}`,
      `> ${oneLine(summary)}`,
      ...section("Linnad ja piirkonnad", towns),
      ...section("Hinnad ja järjestamine", [priceGuide, ranking]),
      ...sections.flatMap(({ heading, links }) => section(heading, links)),
      ...section("API", [apiDocs]),
    ].join("\n\n") + "\n"
  );
}
