import Link from "next/link";
import { t } from "@/lib/i18n";
import { PATHS } from "@/lib/seo/url";

export function Header() {
  return (
    <header className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href={PATHS.home} className="font-semibold">
          {t("site.name")}
        </Link>
        <Link href={PATHS.priceGuide} className="text-sm underline-offset-4 hover:underline">
          {t("directory.nav.priceGuide")}
        </Link>
      </div>
    </header>
  );
}
