/** Where the "stop these emails" links land. Opening it changes nothing; the button does. */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BUTTON, HEADING, HINT } from "@/components/admin/styles";
import { accountDb } from "@/lib/account/db";
import { message } from "@/lib/directory/format";
import { CONTACT_EMAIL } from "@/lib/directory/site";
import { getEnv } from "@/lib/env";
import { t } from "@/lib/i18n";
import { linkKey } from "@/lib/outreach/config";
import { readOffLink, type LinkParams } from "@/lib/outreach/links";
import { offState } from "@/lib/outreach/off";
import { confirmOff } from "./actions";

// The signature is in the address, so no other site may be told it.
export const metadata: Metadata = {
  title: t("outreach.off.title"),
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
// No Suspense above the check, so that an altered link answers 404 and not 200.
export const instant = false;

export default async function OffPage({ searchParams }: { searchParams: Promise<LinkParams> }) {
  const params = await searchParams;
  const target = (await readOffLink(linkKey(getEnv()), params)) ?? notFound();
  const { companyName, done } = (await offState(accountDb(), target)) ?? notFound();
  const optOut = target.kind === "optOut";
  const values = { company: companyName };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-8">
      <h1 className={HEADING}>{t("outreach.off.title")}</h1>
      {done ? (
        <p role="status">{message(optOut ? "outreach.off.optedOut" : "outreach.off.statsStopped", values)}</p>
      ) : (
        <>
          <p>{message(optOut ? "outreach.off.optOut" : "outreach.off.stats", values)}</p>
          {optOut && <p>{t("outreach.off.optOutEffect")}</p>}
          <form action={confirmOff}>
            <input type="hidden" name="firma" value={params.firma as string} />
            {target.kind === "statsOff" && <input type="hidden" name="kasutaja" value={target.userId} />}
            <input type="hidden" name="s" value={params.s as string} />
            <button type="submit" className={BUTTON}>
              {t(optOut ? "outreach.off.confirmOptOut" : "outreach.off.confirmStats")}
            </button>
          </form>
        </>
      )}
      {optOut && (
        <p className={HINT}>
          {t("outreach.off.removal")}{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="underline">
            {CONTACT_EMAIL}
          </a>
        </p>
      )}
    </main>
  );
}
