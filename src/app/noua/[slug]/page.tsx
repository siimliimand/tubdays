import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, type FieldSpec } from "@/components/account/ActionForm";
import { HEADING, HINT, SUBHEADING } from "@/components/admin/styles";
import { Turnstile } from "@/components/turnstile";
import { claimTarget, pendingCode } from "@/lib/account/claim";
import { accountDb } from "@/lib/account/db";
import { CLAIM_COOKIE } from "@/lib/account/session";
import { maskEmail } from "@/lib/account/tokens";
import { message } from "@/lib/directory/format";
import { CONTACT_EMAIL } from "@/lib/directory/site";
import { t } from "@/lib/i18n";
import { PATHS } from "@/lib/seo";
import { confirmClaimCode, sendClaimCode, sendManualClaim } from "./actions";

export const metadata: Metadata = { title: t("account.claim.title") };
// No Suspense above the lookup, so that an unknown company answers 404 and not 200.
export const instant = false;

export default async function ClaimPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const browserToken = (await cookies()).get(CLAIM_COOKIE)?.value;
  const db = accountDb();
  const target = (await claimTarget(db, slug)) ?? notFound();

  const heading = (
    <header>
      <h1 className={HEADING}>{t("account.claim.title")}</h1>
      <p>
        <Link href={PATHS.company(target.slug)} prefetch={false} className="underline">
          {target.name}
        </Link>
      </p>
    </header>
  );

  if (target.status === "claimed") {
    return (
      <>
        {heading}
        <p>{t("account.claim.claimed")}</p>
        <p>
          <Link href="/sisene" prefetch={false} className="underline">
            {t("account.login.title")}
          </Link>
        </p>
        <p className={HINT}>
          {t("account.claim.claimedContact")}{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="underline">
            {CONTACT_EMAIL}
          </a>
        </p>
      </>
    );
  }

  const hidden: FieldSpec = { name: "slug", type: "hidden", value: target.slug, label: "" };
  const code = target.email && browserToken ? await pendingCode(db, target.id, browserToken, new Date()) : null;
  const request = target.email && (
    <>
      <p>{message("account.claim.codeIntro", { email: maskEmail(target.email) })}</p>
      <ActionForm
        action={sendClaimCode}
        fields={[
          hidden,
          {
            name: "terms",
            type: "checkbox",
            label: (
              <>
                {t("account.claim.acceptTerms")}{" "}
                <Link href="/firmade-tingimused" target="_blank" prefetch={false} className="underline">
                  {t("account.claim.terms")}
                </Link>
              </>
            ),
          },
        ]}
        submit={t(code ? "account.claim.resend" : "account.claim.sendCode")}
        robotCheck={<Turnstile />}
      />
    </>
  );
  const manual = (
    <>
      <p>{t("account.claim.manualIntro")}</p>
      <ActionForm
        action={sendManualClaim}
        fields={[
          hidden,
          { name: "name", label: t("account.claim.name"), autoComplete: "name", maxLength: 100 },
          { name: "phone", type: "tel", label: t("account.claim.phone"), autoComplete: "tel", maxLength: 30 },
          { name: "email", type: "email", label: t("account.claim.email"), autoComplete: "email" },
          { name: "message", type: "textarea", label: t("account.claim.message"), maxLength: 1000 },
        ]}
        submit={t("account.claim.send")}
        robotCheck={<Turnstile />}
      />
    </>
  );

  return (
    <>
      {heading}
      {code && (
        <section className="flex flex-col gap-3">
          <p role="status">{message("account.claim.codeSent", { email: maskEmail(code.email!) })}</p>
          <ActionForm
            action={confirmClaimCode}
            fields={[
              hidden,
              {
                name: "code",
                label: t("account.claim.code"),
                autoComplete: "one-time-code",
                inputMode: "numeric",
                maxLength: 7,
              },
            ]}
            submit={t("account.claim.confirmCode")}
          />
        </section>
      )}
      {request &&
        (code ? (
          <details>
            <summary className="cursor-pointer">{t("account.claim.resend")}</summary>
            <div className="flex flex-col gap-3 pt-3">{request}</div>
          </details>
        ) : (
          <section className="flex flex-col gap-3">{request}</section>
        ))}
      {request ? (
        <details>
          <summary className="cursor-pointer">{t("account.claim.manualHeading")}</summary>
          <div className="flex flex-col gap-3 pt-3">{manual}</div>
        </details>
      ) : (
        <section className="flex flex-col gap-3">
          <h2 className={SUBHEADING}>{t("account.claim.manualOnly")}</h2>
          {manual}
        </section>
      )}
    </>
  );
}
