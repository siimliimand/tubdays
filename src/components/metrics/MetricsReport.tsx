import { HINT, ROW, SUBHEADING, TABLE } from "@/components/admin/styles";
import { message } from "@/lib/directory/format";
import { t } from "@/lib/i18n";
import { SEARCH_DIMENSIONS } from "@/lib/metrics/body";
import { clickRate, COMPANY_DIMENSIONS, type Clicks, type Report, type Week } from "@/lib/metrics/report";

const AVAILABILITY = ["free", "booked", "unknown"] as const;

function ClicksCell({ value }: { value: Clicks }) {
  const { percent, indicative } = clickRate(value);
  return (
    <td className="tabular-nums">
      {value.clicks} / {value.shown} · {percent.toLocaleString("et-EE", { maximumFractionDigits: 1 })}%
      {indicative && <span className="text-zinc-500"> ({t("metrics.indicative")})</span>}
    </td>
  );
}

/** One row per week, newest first, and below it the sums of all of them. */
export function MetricsReport({ report: { weeks, total } }: { report: Report }) {
  const summed: [string, Pick<Week, "searches" | "availability">][] = [
    ...weeks.map((week): [string, Week] => [week.start, week]),
    [t("metrics.total"), total],
  ];

  return (
    <>
      <p className={HINT}>{t("metrics.note")}</p>

      <section className="flex flex-col gap-3 overflow-x-auto">
        <h2 className={SUBHEADING}>{t("metrics.searches.heading")}</h2>
        <table className={TABLE}>
          <thead>
            <tr>
              <th>{t("metrics.week")}</th>
              {SEARCH_DIMENSIONS.map((dimension) => (
                <th key={dimension}>{t(`metrics.searches.${dimension}`)}</th>
              ))}
              <th>{t("metrics.searches.all")}</th>
            </tr>
          </thead>
          <tbody>
            {summed.map(([label, { searches }]) => (
              <tr key={label} className={ROW}>
                <td>{label}</td>
                {SEARCH_DIMENSIONS.map((dimension) => (
                  <td key={dimension} className="tabular-nums">
                    {searches[dimension]}
                  </td>
                ))}
                <td className="tabular-nums">{SEARCH_DIMENSIONS.reduce((sum, d) => sum + searches[d], 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="flex flex-col gap-3 overflow-x-auto">
        <h2 className={SUBHEADING}>{t("metrics.clicks.heading")}</h2>
        <p className={HINT}>{t("metrics.clicks.hint")}</p>
        <table className={TABLE}>
          <thead>
            <tr>
              <th>{t("metrics.week")}</th>
              {AVAILABILITY.map((availability) => (
                <th key={availability}>{t(`metrics.clicks.${availability}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {summed.map(([label, { availability }]) => (
              <tr key={label} className={ROW}>
                <td>{label}</td>
                {AVAILABILITY.map((kind) => (
                  <ClicksCell key={kind} value={availability[kind]} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="flex flex-col gap-3 overflow-x-auto">
        <h2 className={SUBHEADING}>{t("metrics.companies.heading")}</h2>
        <p className={HINT}>{message("metrics.companies.hint", { none: "–" })}</p>
        <table className={TABLE}>
          <thead>
            <tr>
              <th>{t("metrics.week")}</th>
              {COMPANY_DIMENSIONS.map((dimension) => (
                <th key={dimension}>{t(`metrics.companies.${dimension}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map(({ start, companies }) => (
              <tr key={start} className={ROW}>
                <td>{start}</td>
                {COMPANY_DIMENSIONS.map((dimension) => (
                  <td key={dimension} className="tabular-nums">
                    {companies?.[dimension] ?? "–"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
