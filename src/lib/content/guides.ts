/** The guides in `src/content/guides/` and the rule for which of them are public. */
import { GUIDES } from "@/content/guides";

export type GuideBlock =
  | { heading: string }
  | { text: string }
  | { list: string[] }
  /** A fact we have no source for. The owner fills it in; a published guide has none. */
  | { gap: string };

export interface Guide {
  slug: string;
  title: string;
  /** Also the page's meta description, so at most 160 characters. */
  description: string;
  /** Set by the owner after reviewing. Until then the page is a `noindex` draft, listed nowhere. */
  published: boolean;
  /** `YYYY-MM-DD` of the last change to the text. */
  updated: string;
  body: GuideBlock[];
}

export function publishedGuides(guides: readonly Guide[] = GUIDES): Guide[] {
  return guides.filter((guide) => guide.published);
}

/** Drafts are found too: they can be reviewed at their address. */
export function findGuide(slug: string, guides: readonly Guide[] = GUIDES): Guide | undefined {
  return guides.find((guide) => guide.slug === slug);
}
