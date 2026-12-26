import Link from "next/link";
import { t } from "@/lib/i18n";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{t("directory.notFound.heading")}</h1>
      <Link href="/" className="underline">
        {t("directory.notFound.home")}
      </Link>
    </main>
  );
}
