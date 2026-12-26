import type { Metadata } from "next";
import Link from "next/link";
import { BUTTON, HEADING, HINT, ROW } from "@/components/admin/styles";
import { accountDb } from "@/lib/account/db";
import { requireUser } from "@/lib/account/session";
import { linkedCompanies } from "@/lib/account/users";
import { t } from "@/lib/i18n";
import { logout } from "./actions";

export const metadata: Metadata = { title: t("account.home.title") };
export const instant = false;

export default async function MyCompaniesPage() {
  const user = await requireUser();
  const companies = await linkedCompanies(accountDb(), user.id);

  return (
    <>
      <header>
        <h1 className={HEADING}>{t("account.home.title")}</h1>
        <p className={HINT}>{user.email}</p>
      </header>
      {companies.length === 0 ? (
        <p>{t("account.home.empty")}</p>
      ) : (
        <ul>
          {companies.map((company) => (
            <li key={company.slug} className={ROW}>
              <Link href={`/minu/${encodeURIComponent(company.slug)}`} prefetch={false} className="block py-3 underline">
                {company.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <form action={logout}>
        <button type="submit" className={BUTTON}>
          {t("account.logout")}
        </button>
      </form>
    </>
  );
}
