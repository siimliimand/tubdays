import Link from "next/link";
import { publishedGuides } from "@/lib/content/guides";
import { t } from "@/lib/i18n";
import { PATHS } from "@/lib/seo/url";

const LINKS = [
  [PATHS.woodTub, "content.nav.woodTub"],
  [PATHS.electricTub, "content.nav.electricTub"],
  [PATHS.mobileSauna, "content.nav.mobileSauna"],
  // The list of guides is linked once there is something on it.
  ...(publishedGuides().length > 0 ? ([[PATHS.guides, "content.guides.heading"]] as const) : []),
  [PATHS.forCompanies, "content.nav.forCompanies"],
  [PATHS.priceGuide, "directory.nav.priceGuide"],
  [PATHS.ranking, "directory.nav.ranking"],
  ["/tingimused", "directory.nav.terms"],
  ["/privaatsus", "directory.nav.privacy"],
] as const;

export function Footer() {
  return (
    <footer className="border-t border-zinc-200 text-sm dark:border-zinc-800">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-6">
        <nav aria-label={t("directory.nav.label")} className="flex flex-wrap gap-x-5 gap-y-2">
          {LINKS.map(([href, key]) => (
            <Link key={href} href={href} className="underline underline-offset-4">
              {t(key)}
            </Link>
          ))}
        </nav>
        <p className="text-zinc-500">{t("directory.footer.about")}</p>
      </div>
    </footer>
  );
}
