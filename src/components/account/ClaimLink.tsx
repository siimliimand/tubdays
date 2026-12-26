/** How to claim or correct a company page. Until claiming is built, by email. */
import Link from "next/link";
import { message } from "@/lib/directory/format";
import { CONTACT_EMAIL } from "@/lib/directory/site";

export function ClaimLink(_props: { slug: string }) {
  return (
    <aside className="rounded-lg border border-zinc-200 p-4 text-sm dark:border-zinc-800">
      <h2 className="font-semibold">{message("directory.company.claimHeading")}</h2>
      <p>
        {message("directory.company.claim")}{" "}
        <Link href={`mailto:${CONTACT_EMAIL}`} className="underline">
          {CONTACT_EMAIL}
        </Link>
        .
      </p>
    </aside>
  );
}
