/** What the dashboard shows above its forms. */
import { HINT, ROW, SUBHEADING, TABLE } from "@/components/admin/styles";
import { PAGE_PARTS, type PagePart } from "@/lib/account/completeness";
import type { Stat } from "@/lib/account/stats";
import { message } from "@/lib/directory/format";

export function Completeness({ missing }: { missing: PagePart[] }) {
  return (
    <section className="flex flex-col gap-1">
      <h2 className={SUBHEADING}>{message("account.complete.heading")}</h2>
      <p>
        {message("account.complete.score", { done: PAGE_PARTS.length - missing.length, total: PAGE_PARTS.length })}
      </p>
      {missing.length > 0 && (
        <p className={HINT}>
          {message("account.complete.missing")} {missing.map((part) => message(`account.part.${part}`)).join(", ")}
        </p>
      )}
    </section>
  );
}

export function StatsTable({ stats }: { stats: Stat[] }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className={SUBHEADING}>{message("account.stats.heading")}</h2>
      <table className={TABLE}>
        <thead>
          <tr>
            <th scope="col">{message("admin.reports.event")}</th>
            <th scope="col">{message("admin.reports.days7")}</th>
            <th scope="col">{message("admin.reports.days30")}</th>
            <th scope="col">{message("admin.reports.days90")}</th>
          </tr>
        </thead>
        <tbody>
          {stats.map(({ type, counts }) => (
            <tr key={type} className={ROW}>
              <th scope="row">{message(`admin.referral.${type}`)}</th>
              {counts.map((count, i) => (
                <td key={i}>{count}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
