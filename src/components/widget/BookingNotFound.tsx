import { t } from "@/lib/i18n";

/** Unlike the portal's own, it links nowhere. */
export function BookingNotFound() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="text-xl font-semibold">{t("directory.notFound.heading")}</h1>
    </main>
  );
}
