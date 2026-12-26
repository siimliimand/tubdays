import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { HEADING, HINT } from "@/components/admin/styles";
import { InvitationForm } from "@/components/outreach/InvitationForm";
import { accountDb } from "@/lib/account/db";
import { appOrigin } from "@/lib/account/mail";
import { requireAdmin } from "@/lib/admin/auth";
import { todayInTallinn } from "@/lib/admin/dates";
import { message } from "@/lib/directory/format";
import { CONTACT_EMAIL } from "@/lib/directory/site";
import { getEnv } from "@/lib/env";
import { t } from "@/lib/i18n";
import { linkKey, outreachSender } from "@/lib/outreach/config";
import { needsTypeConfirmation, refusalFor } from "@/lib/outreach/eligibility";
import { defaultPersonal, invitationFooter, invitationSubject, MAX_PERSONAL } from "@/lib/outreach/emails";
import { findTarget, invitationRef } from "@/lib/outreach/send";
import { sendInvitationAction } from "../actions";

export const metadata: Metadata = { title: t("admin.nav.outreach") };

type Params = Promise<{ id: string }>;

export default function InvitationPage({ params }: { params: Params }) {
  return (
    <Suspense>
      <Invitation params={params} />
    </Suspense>
  );
}

async function Invitation({ params }: { params: Params }) {
  await requireAdmin();
  const target = (await findTarget(accountDb(), (await params).id)) ?? notFound();
  const refusal = refusalFor(target, todayInTallinn());

  return (
    <>
      <Link href="/admin/outreach" prefetch={false} className="text-sm underline">
        {t("outreach.admin.back")}
      </Link>
      <h1 className={HEADING}>{message("outreach.admin.title", { company: target.name })}</h1>
      {refusal ? <p role="status">{t(`outreach.refusal.${refusal}`)}</p> : <Preview target={target} />}
    </>
  );
}

async function Preview({ target }: { target: NonNullable<Awaited<ReturnType<typeof findTarget>>> }) {
  const env = getEnv();
  const key = linkKey(env);
  const from = outreachSender(env);
  if (!key || !from) return <p role="status">{t("outreach.error.notConfigured")}</p>;
  const ref = await invitationRef(target, appOrigin(env.ENVIRONMENT, (await headers()).get("host")), key);

  return (
    <>
      {env.ENVIRONMENT !== "production" && <p className={HINT}>{t("outreach.admin.test")}</p>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className={HINT}>{t("outreach.admin.from")}</dt>
        <dd>{from}</dd>
        <dt className={HINT}>{t("outreach.admin.to")}</dt>
        <dd>{target.email}</dd>
        <dt className={HINT}>{t("outreach.admin.replyTo")}</dt>
        <dd>{CONTACT_EMAIL}</dd>
        <dt className={HINT}>{t("outreach.admin.subject")}</dt>
        <dd>{invitationSubject(target.name)}</dd>
      </dl>
      <InvitationForm
        action={sendInvitationAction}
        companyId={target.id}
        greeting={t("outreach.email.greeting")}
        personal={defaultPersonal(target.name)}
        footer={invitationFooter(ref)}
        confirmType={needsTypeConfirmation(target.type)}
        maxLength={MAX_PERSONAL}
      />
    </>
  );
}
