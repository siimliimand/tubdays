/** Where the emailed link lands. Opening it changes nothing; the button logs in. */
import type { Metadata } from "next";
import { BUTTON, HEADING } from "@/components/admin/styles";
import { t } from "@/lib/i18n";
import { confirmLogin } from "../actions";

// The token is in the address, so no other site may be told it.
export const metadata: Metadata = { title: t("account.login.confirmTitle"), referrer: "no-referrer" };
export const instant = false;

export default async function ConfirmLoginPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <>
      <h1 className={HEADING}>{t("account.login.confirmTitle")}</h1>
      <form action={confirmLogin}>
        <input type="hidden" name="token" value={token ?? ""} />
        <button type="submit" className={BUTTON}>
          {t("account.login.confirm")}
        </button>
      </form>
    </>
  );
}
