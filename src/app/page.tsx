import { t } from "@/lib/i18n";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-32 text-center">
      <p className="text-sm font-medium uppercase tracking-widest text-zinc-500">{t("home.comingSoon")}</p>
      <h1 className="text-4xl font-semibold tracking-tight">{t("home.heading")}</h1>
      <p className="max-w-md text-lg leading-8 text-zinc-600 dark:text-zinc-400">{t("home.intro")}</p>
    </main>
  );
}
