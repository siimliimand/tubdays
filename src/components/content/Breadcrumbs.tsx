import Link from "next/link";
import type { Crumb } from "@/lib/content/jsonld";
import { t } from "@/lib/i18n";
import { PATHS } from "@/lib/seo/url";

/** `trail` as in `breadcrumbLd`: the last item is the current page. */
export function Breadcrumbs({ trail }: { trail: Crumb[] }) {
  return (
    <nav aria-label="breadcrumb" className="text-sm text-zinc-500">
      <Link href={PATHS.home} className="underline">
        {t("directory.nav.home")}
      </Link>
      {trail.map(({ name, path }, index) => (
        <span key={path}>
          {" / "}
          {index === trail.length - 1 ? (
            <span aria-current="page">{name}</span>
          ) : (
            <Link href={path} className="underline">
              {name}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}
