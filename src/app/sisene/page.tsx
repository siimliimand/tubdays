import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ActionForm } from "@/components/account/ActionForm";
import { HEADING } from "@/components/admin/styles";
import { Turnstile } from "@/components/turnstile";
import { currentUser } from "@/lib/account/session";
import { t } from "@/lib/i18n";
import { requestLogin } from "./actions";

export const metadata: Metadata = { title: t("account.login.title") };
export const instant = false;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ link?: string }> }) {
  // Never prerendered: a build doesn't have the site key.
  await connection();
  const { link } = await searchParams;
  const user = await currentUser();

  return (
    <>
      <h1 className={HEADING}>{t("account.login.title")}</h1>
      {user && (
        <p>
          <Link href="/minu" prefetch={false} className="underline">
            {t("account.home.title")}
          </Link>
        </p>
      )}
      {link === "expired" && (
        <p role="alert" className="text-sm text-red-600">
          {t("account.error.link")}
        </p>
      )}
      <p>{t("account.login.intro")}</p>
      <ActionForm
        action={requestLogin}
        fields={[{ name: "email", type: "email", label: t("account.login.email"), autoComplete: "email" }]}
        submit={t("account.login.send")}
        robotCheck={<Turnstile />}
      />
    </>
  );
}
