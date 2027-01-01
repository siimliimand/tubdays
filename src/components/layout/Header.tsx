import Link from "next/link";
import { t } from "@/lib/i18n";
import { PATHS } from "@/lib/seo/url";
import { MobileMenu } from "./MobileMenu";

const LINKS = [
  [PATHS.priceGuide, "directory.nav.priceGuide"],
  [PATHS.forCompanies, "content.nav.forCompanies"],
  ["/sisene", "account.login.title"],
] as const;

export function Header() {
  const links = LINKS.map(([href, key]) => (
    <li key={href}>
      {/* Sign-in depends on the visitor, so it is not fetched ahead. */}
      <Link
        href={href}
        prefetch={href === "/sisene" ? false : undefined}
        className="flex min-h-11 items-center text-ink underline-offset-4 hover:underline"
      >
        {t(key)}
      </Link>
    </li>
  ));
  return (
    <header className="relative border-b border-line">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-2 lg:px-8">
        <Link href={PATHS.home} className="flex min-h-11 items-center text-2xl font-bold tracking-tight">
          {t("site.name")}
        </Link>
        <nav aria-label={t("directory.nav.main")}>
          <ul className="hidden gap-7 sm:flex">{links}</ul>
          <MobileMenu label={t("directory.nav.menu")}>
            <ul>{links}</ul>
          </MobileMenu>
        </nav>
      </div>
    </header>
  );
}
