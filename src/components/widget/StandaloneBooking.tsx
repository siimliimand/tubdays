/**
 * A company's own booking page, for its link and its widget. Nothing on it may lead to another
 * company: no header, search or footer (see `PortalChrome`).
 */
import { notFound } from "next/navigation";
import { BookingFlow } from "@/components/booking/BookingFlow";
import { ContactActions, TrackView } from "@/components/contact";
import { isBookingOpen } from "@/lib/booking/open";
import { createDb } from "@/lib/db/client";
import { getDirectoryCompany } from "@/lib/directory";
import { message } from "@/lib/directory/format";
import { getBinding } from "@/lib/env";
import { t } from "@/lib/i18n";
import { photoUrl } from "@/lib/photos/files";
import { listPublicPhotos } from "@/lib/photos/store";
import { PATHS } from "@/lib/seo/url";

interface Props {
  slug: string;
  channel: "link" | "widget";
}

export async function StandaloneBooking({ slug, channel }: Props) {
  const company = (await getDirectoryCompany(slug)) ?? notFound();
  const [open, photos] = await Promise.all([
    isBookingOpen(company.slug),
    listPublicPhotos(createDb(getBinding("DB")), company.slug),
  ]);
  const framed = channel === "widget";
  const path = `/${framed ? "vidin" : "broneeri"}/${encodeURIComponent(company.slug)}`;
  // A framed page must not navigate its frame: the pages behind these links refuse to be framed.
  const target = framed ? "_blank" : undefined;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6">
      <h1 className="text-2xl font-semibold tracking-tight">{company.name}</h1>
      {photos[0] && (
        // eslint-disable-next-line @next/next/no-img-element -- resized on upload
        <img
          src={photoUrl(photos[0].id, "page")}
          alt={message("photo.alt", { name: company.name, number: 1 })}
          className="aspect-[4/3] w-full rounded object-cover"
        />
      )}

      {open ? (
        <BookingFlow slug={company.slug} channel={channel} />
      ) : (
        <section className="flex flex-col gap-3">
          <p>{t("widget.off")}</p>
          <ContactActions slug={company.slug} from={path} contacts={company.contacts} newTab={framed} />
        </section>
      )}
      <TrackView slug={company.slug} from={path} />

      <footer className="flex flex-wrap gap-x-4 gap-y-1 border-t border-zinc-200 pt-3 text-xs text-zinc-500 dark:border-zinc-800">
        <a href={PATHS.home} target={target} className="underline">
          {t("widget.poweredBy")}
        </a>
        <a href="/tingimused" target={target} className="underline">
          {t("directory.nav.terms")}
        </a>
        <a href="/privaatsus" target={target} className="underline">
          {t("directory.nav.privacy")}
        </a>
      </footer>
    </main>
  );
}
