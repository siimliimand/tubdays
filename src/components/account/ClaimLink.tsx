/** How to claim or correct a company page. */
import { eq } from "drizzle-orm";
import Link from "next/link";
import { accountDb } from "@/lib/account/db";
import { company } from "@/lib/db/schema";
import { message } from "@/lib/directory/format";
import { CONTACT_EMAIL } from "@/lib/directory/site";

export async function ClaimLink({ slug }: { slug: string }) {
  // Read directly: the directory's cached companies don't say whether a page is claimed.
  const [found] = await accountDb().select({ status: company.status }).from(company).where(eq(company.slug, slug));
  const claimed = found?.status === "claimed";
  return (
    <aside className="rounded-lg border border-zinc-200 p-4 text-sm dark:border-zinc-800">
      <h2 className="font-semibold">{message("directory.company.claimHeading")}</h2>
      <p>
        <Link
          href={claimed ? "/sisene" : `/noua/${encodeURIComponent(slug)}`}
          prefetch={false}
          rel="nofollow"
          className="underline"
        >
          {message(claimed ? "account.link.manage" : "account.link.claim")}
        </Link>
      </p>
      {/* Removal and privacy requests must not require an account. */}
      <p>
        {message("account.link.other")}{" "}
        <Link href={`mailto:${CONTACT_EMAIL}`} className="underline">
          {CONTACT_EMAIL}
        </Link>
        .
      </p>
    </aside>
  );
}
